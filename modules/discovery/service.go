package discovery

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"sort"
	"strings"
	"sync"
	"time"
)

type Entry struct{ IP, MAC, State, Vendor, Host string }
type Source interface {
	Read(context.Context, string) ([]Entry, error)
}
type Service struct {
	mu     sync.Mutex
	src    Source
	cancel context.CancelFunc
	last   time.Time
	swept  time.Time
}

func New(src Source) *Service { return &Service{src: src} }
func (s *Service) Cancel() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.cancel != nil {
		s.cancel()
	}
}
func (s *Service) Observe(adapter, cidr string, approved bool) ([]Entry, error) {
	prefix, e := netip.ParsePrefix(cidr)
	if !approved || adapter == "" || e != nil || prefix != prefix.Masked() || prefix.Bits() == 0 || prefix.Addr().Is4In6() {
		return nil, errors.New("Choose an adapter and explicitly approve a valid network prefix")
	}
	s.mu.Lock()
	if s.cancel != nil || time.Since(s.last) < 5*time.Second {
		s.mu.Unlock()
		return nil, errors.New("One observation at a time, five seconds apart")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
	s.cancel = cancel
	s.last = time.Now()
	s.mu.Unlock()
	defer func() { cancel(); s.mu.Lock(); s.cancel = nil; s.mu.Unlock() }()
	rows, e := s.src.Read(ctx, adapter)
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if e != nil {
		return nil, e
	}
	out := clean(rows, prefix)
	if len(out) > 1024 {
		return nil, errors.New("Choose a smaller scope (1024 observations maximum)")
	}
	names := hostnames(ctx)
	for i := range out {
		out[i].Vendor = Vendor(out[i].MAC)
		out[i].Host = names[out[i].IP]
	}
	sort.Slice(out, func(i, j int) bool { return out[i].IP < out[j].IP })
	return out, nil
}

// clean keeps unique unicast IPv4/IPv6 neighbours inside prefix with a real MAC.
func clean(rows []Entry, prefix netip.Prefix) []Entry {
	out := []Entry{}
	seen := map[string]bool{}
	for _, r := range rows {
		ip, e := netip.ParseAddr(r.IP)
		if e != nil || !prefix.Contains(ip) || ip.IsLoopback() || ip.IsUnspecified() || ip.IsMulticast() {
			continue
		}
		mac, e := net.ParseMAC(r.MAC)
		if e != nil || len(mac) != 6 || mac[0]&1 != 0 || mac.String() == "00:00:00:00:00:00" {
			continue
		}
		key := ip.String() + "|" + mac.String()
		if seen[key] {
			continue
		}
		seen[key] = true
		out = append(out, Entry{IP: ip.String(), MAC: strings.ToLower(mac.String()), State: r.State})
		if len(out) > 4096 {
			break
		}
	}
	return out
}
