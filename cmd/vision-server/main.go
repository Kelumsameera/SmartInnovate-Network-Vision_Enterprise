package main

import (
	"crypto/tls"
	"database/sql"
	"encoding/json"
	"flag"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"smartinnovate/vision/apps/web"
	"smartinnovate/vision/core/application"
	"smartinnovate/vision/core/infrastructure"
	"smartinnovate/vision/server"
	"time"
)

func main() {
	config := flag.String("config", "", "Private account JSON file")
	root := flag.String("data", "", "Private data directory outside static assets")
	addr := flag.String("listen", "127.0.0.1:8443", "TLS listen address")
	cert := flag.String("cert", "", "Certificate chain")
	key := flag.String("key", "", "TLS key")
	flag.Parse()
	if *root == "" || *config == "" || *cert == "" || *key == "" {
		log.Fatal("Provide -data -config -cert -key")
	}
	b, e := os.ReadFile(*config)
	if e != nil {
		log.Fatal(e)
	}
	var accounts []server.Account
	if json.Unmarshal(b, &accounts) != nil {
		log.Fatal("invalid configuration")
	}
	if e = os.MkdirAll(*root, 0700); e != nil {
		log.Fatal(e)
	}
	var pg *sql.DB
	if dsn := os.Getenv("VISION_POSTGRES_URL"); dsn != "" {
		u, err := url.Parse(dsn)
		if err != nil || u.Scheme != "postgres" || u.Hostname() == "" || u.Query().Get("sslmode") != "verify-full" || len(u.Query()) != 1 || len(u.Query()["sslmode"]) != 1 {
			log.Fatal("Expected postgres URL with sslmode=verify-full")
		}
		pg, e = infrastructure.OpenTelemetry(dsn)
		if e != nil {
			log.Fatal("Cannot initialize PostgreSQL telemetry")
		}
		defer pg.Close()
	}
	tenants := map[string]server.Tenant{}
	for _, u := range accounts {
		if !server.ValidOrg(u.Org) {
			log.Fatal("invalid organization")
		}
		if _, ok := tenants[u.Org]; ok {
			continue
		}
		db, e := infrastructure.Open(filepath.Join(*root, "tenant-"+u.Org+".db"))
		if e != nil {
			log.Fatal(e)
		}
		defer db.Close()
		var readings server.Store = db
		if pg != nil {
			readings = db.Postgres(pg, u.Org)
		} else if e = db.EnableAgentStorage(); e != nil {
			log.Fatal(e)
		}
		tenants[u.Org] = server.Tenant{Workspace: application.New(db), Readings: readings}
	}
	api, e := server.New(accounts, tenants)
	if e != nil {
		log.Fatal(e)
	}
	mux := http.NewServeMux()
	mux.Handle("/api/", api)
	mux.Handle("/", http.FileServer(http.FS(web.Assets())))
	h := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		mux.ServeHTTP(w, r)
	})
	s := http.Server{Addr: *addr, Handler: h, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 20 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second, TLSConfig: &tls.Config{MinVersion: tls.VersionTLS12}}
	log.Fatal(s.ListenAndServeTLS(*cert, *key))
}
