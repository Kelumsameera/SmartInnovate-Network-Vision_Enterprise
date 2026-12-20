package server

import (
	"github.com/gorilla/websocket"
	"net/http"
	"smartinnovate/vision/modules/monitoring"
	"sync"
	"time"
)

type scope struct {
	org  string
	site int64
}
type streamHub struct {
	mu        sync.Mutex
	listeners map[chan []monitoring.Adapter]scope
	slots     chan struct{}
}

func newHub() *streamHub {
	return &streamHub{listeners: make(map[chan []monitoring.Adapter]scope), slots: make(chan struct{}, 128)}
}
func (h *streamHub) publish(key scope, frame []monitoring.Adapter) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for ch, k := range h.listeners {
		if k == key {
			// Replace an unsent snapshot instead of queuing old counters for slow clients.
			select {
			case <-ch:
			default:
			}
			ch <- frame
		}
	}
}
func (a *API) stream(w http.ResponseWriter, r *http.Request) {
	h := a.hub
	if r.TLS == nil || r.Header.Get("Origin") != "https://"+r.Host {
		w.WriteHeader(403)
		return
	}
	select {
	case h.slots <- struct{}{}:
		defer func() { <-h.slots }()
	default:
		w.WriteHeader(429)
		return
	}
	up := websocket.Upgrader{HandshakeTimeout: 5 * time.Second}
	c, e := up.Upgrade(w, r, nil)
	if e != nil {
		return
	}
	defer c.Close()
	c.SetReadLimit(2048)
	c.SetReadDeadline(time.Now().Add(5 * time.Second))
	var q struct {
		Token string
		ID    int64
	}
	if c.ReadJSON(&q) != nil {
		return
	}
	u, ok := a.authorize(q.Token)
	if !ok || len(q.Token) < 32 || u.Role == "agent" || q.ID <= 0 || u.Site != 0 && q.ID != u.Site {
		return
	}
	key := scope{u.Org, q.ID}
	ch := make(chan []monitoring.Adapter, 1)
	h.mu.Lock()
	h.listeners[ch] = key
	h.mu.Unlock()
	defer func() { h.mu.Lock(); delete(h.listeners, ch); h.mu.Unlock() }()
	last := int64(0)
	write := func(frame []monitoring.Adapter) error {
		if len(frame) > 0 {
			if frame[0].At <= last {
				return nil
			}
			last = frame[0].At
		}
		c.SetWriteDeadline(time.Now().Add(5 * time.Second))
		return c.WriteJSON(frame)
	}
	history, e := a.tenants[u.Org].Readings.Frames(q.ID, 1)
	if e != nil {
		return
	}
	initial := []monitoring.Adapter{}
	if len(history) > 0 {
		initial = history[0]
	}
	if write(initial) != nil {
		return
	}
	done := make(chan struct{})
	c.SetReadDeadline(time.Now().Add(45 * time.Second))
	c.SetPongHandler(func(string) error { return c.SetReadDeadline(time.Now().Add(45 * time.Second)) })
	go func() { defer close(done); _, _, _ = c.ReadMessage() }()
	ticker := time.NewTicker(15 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-done:
			return
		case frame := <-ch:
			if _, ok := a.authorize(q.Token); !ok {
				return
			}
			if write(frame) != nil {
				return
			}
		case <-ticker.C:
			if _, ok := a.authorize(q.Token); !ok {
				return
			}
			if c.WriteControl(websocket.PingMessage, nil, time.Now().Add(3*time.Second)) != nil {
				return
			}
		}
	}
}
