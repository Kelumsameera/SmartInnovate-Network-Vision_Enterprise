package domain

import (
	"errors"
	"math"
	"net/netip"
	"regexp"
	"strings"
)

type Point struct{ X, Y float64 }
type Device struct {
	LocalAdapter                                  string
	ID, Name, Kind, IP, Serial, MAC, Status, Rack string
	U, Height                                     int
	CostCents                                     int64
	Point
}
type Cable struct {
	ID, From, To, PortA, PortB, Medium string
	Metres                             float64
	CostCents                          int64
}
type Wall struct{ A, B Point }
type Plan struct {
	Revision   int64
	Site       string
	Devices    []Device
	Cables     []Cable
	Walls      []Wall
	Scale      float64
	Background string
}

var key = regexp.MustCompile("^[a-zA-Z0-9_-]{1,64}$")

func valid(p Point) bool { return p.X >= 0 && p.Y >= 0 && p.X <= 1000 && p.Y <= 650 }
func (p Plan) Validate() error {
	if strings.TrimSpace(p.Site) == "" || len(p.Site) > 120 || p.Scale <= 0 || p.Scale > 1000 || math.IsNaN(p.Scale) || len(p.Devices) > 5000 || len(p.Cables) > 10000 || len(p.Walls) > 10000 {
		return errors.New("Invalid site, scale or plan capacity")
	}
	ids := map[string]bool{}
	ips := map[netip.Addr]bool{}
	slots := map[string]uint64{}
	bindings := map[string]bool{}
	for _, d := range p.Devices {
		if d.LocalAdapter != "" {
			if d.Status != "Existing" || bindings[d.LocalAdapter] || len(d.LocalAdapter) > 512 {
				return errors.New("Bind each local adapter to only one existing device")
			}
			bindings[d.LocalAdapter] = true
		}
		if !key.MatchString(d.ID) || ids[d.ID] || strings.TrimSpace(d.Name) == "" || strings.TrimSpace(d.Kind) == "" || len(d.Name) > 120 || len(d.Kind) > 100 || !valid(d.Point) || d.CostCents < 0 || d.CostCents > 100000000000 || (d.Status != "Existing" && d.Status != "Proposed") {
			return errors.New("Invalid or duplicate device")
		}
		ids[d.ID] = true
		if d.IP != "" {
			ip, e := netip.ParseAddr(d.IP)
			ip = ip.Unmap()
			if e != nil || ip.Zone() != "" || ips[ip] {
				return errors.New("Invalid or duplicate IP address")
			}
			ips[ip] = true
		}
		if d.Rack != "" {
			if d.U < 1 || d.U > 42 || d.Height < 1 || d.Height > 43-d.U {
				return errors.New("Outside 42U rack")
			}
			mask := (uint64(1)<<d.Height - 1) << (d.U - 1)
			if slots[d.Rack]&mask != 0 {
				return errors.New("Rack units already occupied")
			}
			slots[d.Rack] |= mask
		}
	}
	ports := map[[2]string]bool{}
	cables := map[string]bool{}
	for _, c := range p.Cables {
		if !key.MatchString(c.ID) || cables[c.ID] || !ids[c.From] || !ids[c.To] || c.From == c.To || c.Metres < 0 || c.Metres > 1000000 || c.CostCents < 0 || c.CostCents > 100000000000 {
			return errors.New("Invalid cable or endpoint")
		}
		cables[c.ID] = true
		for _, k := range [][2]string{{c.From, c.PortA}, {c.To, c.PortB}} {
			k[1] = strings.ToLower(strings.TrimSpace(k[1]))
			if k[1] == "" {
				continue
			}
			if ports[k] {
				return errors.New("Port already in use")
			}
			ports[k] = true
		}
	}
	for _, w := range p.Walls {
		if !valid(w.A) || !valid(w.B) || w.A == w.B {
			return errors.New("Invalid wall")
		}
	}
	return nil
}
