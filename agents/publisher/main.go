// Publishes only the current host's adapter counters to an explicitly configured HTTPS server.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"flag"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"smartinnovate/vision/modules/managed"
	"smartinnovate/vision/modules/monitoring"
	"time"
)

type publisher struct {
	client          *http.Client
	endpoint, token string
}

func (p publisher) send(ctx context.Context, a []monitoring.Adapter) error {
	b, e := json.Marshal(struct{ Frame []monitoring.Adapter }{a})
	if e != nil {
		return e
	}
	req, e := http.NewRequestWithContext(ctx, "POST", p.endpoint, bytes.NewReader(b))
	if e != nil {
		return e
	}
	req.Header.Set("Authorization", "Bearer "+p.token)
	req.Header.Set("Content-Type", "application/json")
	res, e := p.client.Do(req)
	if e != nil {
		return e
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return errors.New("server declined reading")
	}
	return nil
}
func main() {
	origin := flag.String("server", "", "Approved HTTPS origin")
	portFile := flag.String("managed-port", "", "Approved port profile or array instead of local host counters")
	buffer := flag.String("buffer", "", "Private SQLite retry file for short interruptions")
	flag.Parse()
	u, e := url.Parse(*origin)
	token := os.Getenv("VISION_AGENT_TOKEN")
	if e != nil || u.Scheme != "https" || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Path != "" && u.Path != "/" || len(token) < 32 {
		log.Fatal("Set -server to a trusted HTTPS origin and supply VISION_AGENT_TOKEN")
	}
	c := &http.Client{Timeout: 8 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	p := publisher{c, "https://" + u.Host + "/api/ingest", token}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	m := monitoring.New()
	sample := func(ctx context.Context) ([]monitoring.Adapter, error) { return m.Interfaces() }
	if *portFile != "" {
		data, e := os.ReadFile(*portFile)
		var profiles []managed.Config
		if e != nil {
			log.Fatal("Cannot read port profile")
		}
		if json.Unmarshal(data, &profiles) != nil {
			var cfg managed.Config
			if json.Unmarshal(data, &cfg) != nil {
				log.Fatal("Invalid managed port profile")
			}
			profiles = []managed.Config{cfg}
		}
		collector, e := managed.NewGroup(profiles, func(cfg managed.Config) managed.Reader {
			return managed.Client{Address: cfg.Address, User: os.Getenv("VISION_SNMP_USER"), Auth: os.Getenv("VISION_SNMP_AUTH"), Privacy: os.Getenv("VISION_SNMP_PRIVACY")}
		})
		if e != nil {
			log.Fatal(e)
		}
		sample = collector.Poll
	}
	var q *queue
	if *buffer != "" {
		q, e = openQueue(*buffer, p)
		if e != nil {
			log.Fatal("Cannot open private telemetry buffer")
		}
		defer q.db.Close()
	}
	delay := 2 * time.Second
	for ctx.Err() == nil {
		a, e := sample(ctx)
		if e == nil {
			if q != nil {
				if e = q.push(a); e == nil {
					e = q.flush(ctx, p.send)
				}
			} else {
				e = p.send(ctx, a)
			}
		}
		if e != nil {
			log.Print("Sample or delivery failed. Retrying.")
			delay = min(delay*2, time.Minute)
			if q != nil {
				delay = 4 * time.Second
			}
		} else {
			delay = 2 * time.Second
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(delay):
		}
	}
}
