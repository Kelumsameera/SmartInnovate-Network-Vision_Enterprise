// Package server exposes an allowlisted workspace API. No desktop methods are reflected.
package server

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"smartinnovate/vision/core/application"
	"smartinnovate/vision/core/domain"
	"smartinnovate/vision/modules/monitoring"
	"strings"
	"time"
)

type Account struct {
	Org, Role, Digest string
	Site              int64
	TOTPEnv           string
}
type Tenant struct {
	Workspace *application.Workspace
	Readings  Store
}
type Store interface {
	Ingest(int64, []monitoring.Adapter) error
	Frames(int64, int) ([][]monitoring.Adapter, error)
}
type API struct {
	auth     factors
	hub      *streamHub
	accounts map[[32]byte]Account
	tenants  map[string]Tenant
	slots    chan struct{}
}

func New(accounts []Account, tenants map[string]Tenant) (*API, error) {
	a := &API{factors{}, newHub(), map[[32]byte]Account{}, tenants, make(chan struct{}, 12)}
	for _, u := range accounts {
		b, e := hex.DecodeString(u.Digest)
		if e != nil || len(b) != 32 || tenants[u.Org].Workspace == nil || !(u.Role == "admin" && u.Site == 0 || u.Site > 0 && (u.Role == "editor" || u.Role == "viewer" || u.Role == "agent")) {
			return nil, errors.New("invalid account configuration")
		}
		key := [32]byte(b)
		if _, ok := a.accounts[key]; ok {
			return nil, errors.New("duplicate credential")
		}
		if e := a.auth.enroll(key, u); e != nil {
			return nil, e
		}
		a.accounts[key] = u
	}
	if len(accounts) == 0 {
		return nil, errors.New("no accounts configured")
	}
	return a, nil
}

var orgID = regexp.MustCompile("^[a-z][a-z0-9_-]{0,47}$")

func ValidOrg(s string) bool { return orgID.MatchString(s) }

type request struct {
	ID, Revision int64
	Name, Patch  string
	Frame        []monitoring.Adapter
}

func (a *API) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.URL.Path == "/api/stream" {
		a.stream(w, r)
		return
	}
	if r.Method != "POST" {
		w.WriteHeader(405)
		return
	}
	auth := r.Header.Get("Authorization")
	token, ok := strings.CutPrefix(auth, "Bearer ")
	if ok && len(token) >= 32 && r.URL.Path == "/api/session" {
		a.exchange(w, r, token)
		return
	}
	user, found := a.authorize(token)
	if !ok || len(token) < 32 || !found {
		w.WriteHeader(401)
		return
	}
	if r.URL.Path == "/api/logout" && user.TOTPEnv != "" {
		a.auth.mu.Lock()
		delete(a.auth.grants, sha256.Sum256([]byte(token)))
		a.auth.mu.Unlock()
		w.Write([]byte("true"))
		return
	}
	select {
	case a.slots <- struct{}{}:
		defer func() { <-a.slots }()
	default:
		w.WriteHeader(429)
		return
	}
	var q request
	limit := int64(10 << 20)
	if user.Role == "agent" {
		limit = 65536
	}
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, limit))
	d.DisallowUnknownFields()
	if d.Decode(&q) != nil {
		w.WriteHeader(400)
		return
	}
	tenant := a.tenants[user.Org]
	ws := tenant.Workspace
	path := r.URL.Path
	if user.Role == "agent" && path != "/api/ingest" || user.Site != 0 && q.ID != 0 && q.ID != user.Site {
		w.WriteHeader(403)
		return
	}
	if user.Site > 0 {
		q.ID = user.Site
	}
	var out any
	var e error
	switch path {
	case "/api/load":
		if q.ID == 0 {
			q.ID = 1
		}
		out, e = ws.OpenSite(q.ID)
	case "/api/pools":
		out, e = ws.Pools(q.ID)
	case "/api/sites":
		if user.Site == 0 {
			out, e = ws.Sites()
		} else {
			var p domain.Plan
			p, e = ws.OpenSite(q.ID)
			out = []domain.Site{{ID: q.ID, Name: p.Site}}
		}
	case "/api/create":
		if user.Role != "admin" {
			w.WriteHeader(403)
			return
		}
		out, e = ws.CreateSite(q.Name)
	case "/api/edit":
		if user.Role == "viewer" {
			w.WriteHeader(403)
			return
		}
		out, e = ws.Patch(q.ID, q.Revision, q.Patch)
	case "/api/ingest":
		if user.Role != "agent" {
			w.WriteHeader(403)
			return
		}
		if !validFrame(q.Frame, time.Now().UnixMilli()) {
			w.WriteHeader(400)
			return
		}
		e = tenant.Readings.Ingest(q.ID, q.Frame)
		if e == nil {
			a.hub.publish(scope{user.Org, q.ID}, q.Frame)
		}
		out = true
	case "/api/history":
		out, e = tenant.Readings.Frames(q.ID, 300)
	case "/api/latest":
		var rows [][]monitoring.Adapter
		rows, e = tenant.Readings.Frames(q.ID, 1)
		out = []monitoring.Adapter{}
		if len(rows) > 0 {
			out = rows[0]
		}
	default:
		w.WriteHeader(404)
		return
	}
	if e != nil {
		w.WriteHeader(409)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(out)
}
func validFrame(frame []monitoring.Adapter, now int64) bool {
	if len(frame) == 0 || len(frame) > 128 {
		return false
	}
	seen := map[string]bool{}
	for _, x := range frame {
		if x.Name == "" || seen[x.Name] || x.At != frame[0].At || x.At < now-30000 || x.At > now+2000 || x.Rx < 0 || x.Tx < 0 || x.Addresses == nil {
			return false
		}
		switch x.Source {
		case "":
			if x.DeviceID != "" || x.Port != "" || x.LLDP != "" || x.CDP != "" || x.SpeedMbps != 0 {
				return false
			}
		case "SNMPv3":
			if x.MAC != "" || x.DeviceID == "" || len(x.DeviceID) > 64 || x.Port == "" || len(x.Port) > 128 || len(x.LLDP) > 255 || len(x.CDP) > 255 || x.Name != x.DeviceID+" / "+x.Port || (!x.Up && x.Measured) || (!x.Measured && (x.Tx != 0 || x.Rx != 0)) {
				return false
			}
		default:
			return false
		}
		seen[x.Name] = true
	}
	return true
}
