// Package advisor only transmits aggregate counts to a loopback inference endpoint.
package advisor

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"time"
)

type Advisor struct {
	endpoint string
	client   *http.Client
	busy     chan struct{}
}

func New() *Advisor {
	return &Advisor{endpoint: "http://127.0.0.1:11434/api/generate", client: &http.Client{Timeout: 60 * time.Second, Transport: &http.Transport{Proxy: nil}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}, busy: make(chan struct{}, 1)}
}

var modelName = regexp.MustCompile("^[A-Za-z0-9_.-]{1,64}(:[A-Za-z0-9_.-]{1,64})?$")

func (a *Advisor) Review(model string, devices, cables, tickets, missing int) (string, error) {
	if !modelName.MatchString(model) || devices < 0 || devices > 5000 || cables < 0 || cables > 10000 || tickets < 0 || tickets > 2000 || missing < 0 || missing > devices {
		return "", errors.New("Invalid model or summary")
	}
	select {
	case a.busy <- struct{}{}:
		defer func() { <-a.busy }()
	default:
		return "", errors.New("Review already running")
	}
	prompt := fmt.Sprintf("Give short maintenance recommendations and troubleshooting checks for a documented inventory of %d devices, %d physical cable records, %d unresolved tickets and %d devices with no recorded IP. Separate assumptions from recommendations. These counts do not establish connectivity or faults. Never claim to have performed actions.", devices, cables, tickets, missing)
	body, _ := json.Marshal(map[string]any{"model": model, "prompt": prompt, "stream": false, "options": map[string]int{"num_predict": 400}})
	resp, e := a.client.Post(a.endpoint, "application/json", bytes.NewReader(body))
	if e != nil {
		return "", errors.New("Local model service unavailable or timed out")
	}
	defer resp.Body.Close()
	var result struct {
		Response string
		Done     bool
	}
	if resp.StatusCode != 200 || json.NewDecoder(io.LimitReader(resp.Body, 65536)).Decode(&result) != nil || !result.Done || result.Response == "" {
		return "", errors.New("Check the local model name and service response")
	}
	return result.Response, nil
}
