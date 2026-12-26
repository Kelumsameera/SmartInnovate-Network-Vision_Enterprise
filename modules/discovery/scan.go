package discovery

import (
	"context"
	"encoding/json"
	"errors"
	"net"
	"net/netip"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Ports is the fixed, documented set of TCP ports an approved scan checks.
var Ports = []int{21, 22, 23, 53, 80, 135, 139, 443, 445, 502, 554, 1883, 3389, 5900, 8080, 8443, 9100}

type Host struct {
	IP, MAC, Vendor, Host, State string
	Ports                        []int
	Alive                        bool
}

// Audit is where every approved active scan is recorded. Empty disables the record.
var Audit = func() string {
	dir, e := os.UserCacheDir()
	if e != nil {
		return ""
	}
	return filepath.Join(dir, "SmartInnovate", "NetworkVision", "scan-audit.log")
}

// local reports whether prefix lies inside a network directly attached to the adapter.
func local(adapter string, prefix netip.Prefix) error {
	nic, e := net.InterfaceByName(adapter)
	if e != nil || nic.Flags&net.FlagUp == 0 || nic.Flags&net.FlagLoopback != 0 {
		return errors.New("Adapter unavailable")
	}
	addrs, _ := nic.Addrs()
	for _, a := range addrs {
		n, ok := a.(*net.IPNet)
		if !ok {
			continue
		}
		ones, _ := n.Mask.Size()
		ip, ok := netip.AddrFromSlice(n.IP)
		if !ok {
			continue
		}
		own := netip.PrefixFrom(ip.Unmap(), ones).Masked()
		if own.Addr().Is4() && own.Bits() <= prefix.Bits() && own.Contains(prefix.Addr()) {
			return nil
		}
	}
	return errors.New("Scope must be inside a network attached to this adapter")
}

func record(adapter, cidr string, hosts int, err error) {
	path := Audit()
	if path == "" {
		return
	}
	f, e := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)
	if e != nil {
		return
	}
	defer f.Close()
	status := "completed"
	if err != nil {
		status = err.Error()
	}
	b, _ := json.Marshal(map[string]any{"at": time.Now().UTC().Format(time.RFC3339), "adapter": adapter, "scope": cidr, "ports": Ports, "hosts": hosts, "status": status})
	f.Write(append(b, '\n'))
}

// Scan actively checks an approved IPv4 scope on a directly attached network.
// It opens TCP connections to the fixed port list, then reads the neighbour
// cache the connection attempts populated. It is never started automatically.
func (s *Service) Scan(adapter, cidr string, approved bool) (out []Host, err error) {
	prefix, e := netip.ParsePrefix(cidr)
	if !approved || adapter == "" || e != nil || prefix != prefix.Masked() || !prefix.Addr().Is4() {
		return nil, errors.New("Choose an adapter and explicitly approve a valid IPv4 prefix")
	}
	if prefix.Bits() < 22 {
		return nil, errors.New("Choose a /22 or smaller scope (1024 addresses maximum)")
	}
	if e = local(adapter, prefix); e != nil {
		return nil, e
	}
	s.mu.Lock()
	if s.cancel != nil || time.Since(s.swept) < 30*time.Second {
		s.mu.Unlock()
		return nil, errors.New("One scan at a time, thirty seconds apart")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Minute)
	s.cancel = cancel
	s.swept = time.Now()
	s.mu.Unlock()
	defer func() {
		cancel()
		s.mu.Lock()
		s.cancel = nil
		s.mu.Unlock()
		record(adapter, cidr, len(out), err)
	}()

	targets := []netip.Addr{}
	for ip := prefix.Addr(); prefix.Contains(ip); ip = ip.Next() {
		if prefix.Bits() < 31 && (ip == prefix.Addr() || !prefix.Contains(ip.Next())) {
			continue // network and broadcast
		}
		targets = append(targets, ip)
	}
	type probe struct {
		ip   netip.Addr
		port int
	}
	jobs := make(chan probe)
	var mu sync.Mutex
	found := map[netip.Addr]*Host{}
	var wg sync.WaitGroup
	dialer := net.Dialer{Timeout: 400 * time.Millisecond}
	for w := 0; w < 48; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := range jobs {
				c, e := dialer.DialContext(ctx, "tcp4", net.JoinHostPort(j.ip.String(), strconv.Itoa(j.port)))
				open := e == nil
				if open {
					c.Close()
				}
				// A refused connection still proves the host answered.
				if open || (e != nil && strings.Contains(strings.ToLower(e.Error()), "refused")) {
					mu.Lock()
					h := found[j.ip]
					if h == nil {
						h = &Host{IP: j.ip.String(), Alive: true}
						found[j.ip] = h
					}
					if open {
						h.Ports = append(h.Ports, j.port)
					}
					mu.Unlock()
				}
			}
		}()
	}
feed:
	for _, ip := range targets {
		for _, p := range Ports {
			select {
			case jobs <- probe{ip, p}:
			case <-ctx.Done():
				break feed
			}
		}
	}
	close(jobs)
	wg.Wait()
	if ctx.Err() == context.Canceled {
		return nil, errors.New("Scan cancelled")
	}

	// Hosts that dropped every probe can still appear in the neighbour cache.
	rctx, rcancel := context.WithTimeout(context.Background(), 12*time.Second)
	defer rcancel()
	if rows, e := s.src.Read(rctx, adapter); e == nil {
		for _, r := range clean(rows, prefix) {
			ip, _ := netip.ParseAddr(r.IP)
			h := found[ip]
			if h == nil {
				if r.State == "Unreachable" || r.State == "Incomplete" {
					continue
				}
				h = &Host{IP: r.IP}
				found[ip] = h
			}
			h.MAC, h.State = r.MAC, r.State
		}
	}
	names := hostnames(rctx)
	for ip, h := range found {
		sort.Ints(h.Ports)
		h.Vendor = Vendor(h.MAC)
		h.Host = names[h.IP]
		if h.Host == "" {
			lctx, lcancel := context.WithTimeout(rctx, 300*time.Millisecond)
			if n, e := net.DefaultResolver.LookupAddr(lctx, ip.String()); e == nil && len(n) > 0 {
				h.Host = strings.TrimSuffix(n[0], ".")
			}
			lcancel()
		}
		out = append(out, *h)
	}
	sort.Slice(out, func(i, j int) bool {
		a, _ := netip.ParseAddr(out[i].IP)
		b, _ := netip.ParseAddr(out[j].IP)
		return a.Less(b)
	})
	return out, nil
}
