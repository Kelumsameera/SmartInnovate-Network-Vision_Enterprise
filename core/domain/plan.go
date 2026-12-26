package domain

import (
	"errors"
	"math"
	"net/netip"
	"regexp"
	"strings"
)

type Point struct{ X, Y float64 }
type Coverage struct {
	Range            float64
	Angle, Direction int
}
type Device struct {
	FloorID                                       string
	Coverage                                      *Coverage
	LocalAdapter                                  string
	ID, Name, Kind, IP, Serial, MAC, Status, Rack string
	U, Height                                     int
	CostCents                                     int64
	// Floor plan presentation. Zero values are the defaults, so plans saved
	// before these fields existed load unchanged: no rotation, normal size, unlocked.
	Angle  int
	Size   float64
	Locked bool
	Point
}
type Cable struct {
	Route                              []Point
	ID, From, To, PortA, PortB, Medium string
	Metres                             float64
	CostCents                          int64
	// SpeedA and SpeedB are the documented port speeds in Mbps. Zero means undocumented.
	SpeedA, SpeedB int64
	// Label is an optional free-text tag drawn beside the cable on the floor plan.
	Label string
}
type Wall struct{ A, B Point }

// Mark is a door or text label drawn on a floor plan.
type Mark struct {
	ID, Kind, Text string
	Angle          int
	Width, Size    float64
	Flip           bool
	Point
}
type Floor struct {
	ID, Building, Name string
	Walls              []Wall
	Marks              []Mark
	Scale              float64
}
type Plan struct {
	Floors     []Floor
	Subnets    []Subnet
	SiteID     int64
	Tickets    []Ticket
	Revision   int64
	Site       string
	Devices    []Device
	Cables     []Cable
	Walls      []Wall
	Marks      []Mark
	Scale      float64
	Background string
}

// MaxPortMbps bounds documented port speeds at 1.6 Tbps.
const MaxPortMbps = 1600000

var key = regexp.MustCompile("^[a-zA-Z0-9_-]{1,64}$")

func valid(p Point) bool { return p.X >= 0 && p.Y >= 0 && p.X <= 1000 && p.Y <= 650 }
func (p Plan) Validate() error {
	if strings.TrimSpace(p.Site) == "" || len(p.Site) > 120 || p.Scale <= 0 || p.Scale > 1000 || math.IsNaN(p.Scale) || len(p.Devices) > 5000 || len(p.Cables) > 10000 || len(p.Walls) > 10000 {
		return errors.New("Invalid site, scale or plan capacity")
	}
	if len(p.Floors) > 128 {
		return errors.New("Too many floors")
	}
	floors := map[string]bool{"": true}
	names := map[[2]string]bool{{"main building", "ground"}: true}
	walls := len(p.Walls)
	for _, f := range p.Floors {
		name := [2]string{strings.ToLower(strings.TrimSpace(f.Building)), strings.ToLower(strings.TrimSpace(f.Name))}
		walls += len(f.Walls)
		if !key.MatchString(f.ID) || floors[f.ID] || names[name] || name[0] == "" || name[1] == "" || len(f.Name) > 180 || len(f.Building) > 180 || walls > 10000 || f.Walls == nil {
			return errors.New("Invalid or duplicate floor")
		}
		if err := (Plan{Site: p.Site, Walls: f.Walls, Marks: f.Marks, Scale: f.Scale}).Validate(); err != nil {
			return err
		}
		floors[f.ID] = true
		names[name] = true
	}
	ids := map[string]bool{}
	ips := map[netip.Addr]bool{}
	slots := map[string]uint64{}
	bindings := map[string]bool{}
	for _, d := range p.Devices {
		if !floors[d.FloorID] {
			return errors.New("Unknown device floor")
		}
		if c := d.Coverage; c != nil && (c.Range < .1 || c.Range > 5000 || c.Direction < 0 || c.Direction > 359 || c.Angle < 1 || c.Angle > 180) {
			return errors.New("Invalid coverage geometry")
		}
		if d.LocalAdapter != "" {
			if d.Status != "Existing" || bindings[d.LocalAdapter] || len(d.LocalAdapter) > 512 {
				return errors.New("Bind each local adapter to only one existing device")
			}
			bindings[d.LocalAdapter] = true
		}
		if !key.MatchString(d.ID) || ids[d.ID] || strings.TrimSpace(d.Name) == "" || strings.TrimSpace(d.Kind) == "" || len(d.Name) > 120 || len(d.Kind) > 100 || !valid(d.Point) || d.CostCents < 0 || d.CostCents > 100000000000 || (d.Status != "Existing" && d.Status != "Proposed") {
			return errors.New("Invalid or duplicate device")
		}
		if d.Angle < 0 || d.Angle > 359 || math.IsNaN(d.Size) || (d.Size != 0 && (d.Size < 0.5 || d.Size > 4)) {
			return errors.New("Invalid device rotation or size")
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
		if len(c.Route) > 256 {
			return errors.New("Too many cable bends")
		}
		for _, pt := range c.Route {
			if !valid(pt) {
				return errors.New("Cable bend outside plan")
			}
		}
		if !key.MatchString(c.ID) || cables[c.ID] || !ids[c.From] || !ids[c.To] || c.From == c.To || c.Metres < 0 || c.Metres > 1000000 || c.CostCents < 0 || c.CostCents > 100000000000 {
			return errors.New("Invalid cable or endpoint")
		}
		if c.SpeedA < 0 || c.SpeedB < 0 || c.SpeedA > MaxPortMbps || c.SpeedB > MaxPortMbps {
			return errors.New("Port speed must be 0 to 1600000 Mbps")
		}
		if len(c.Label) > 60 {
			return errors.New("Cable label is limited to 60 characters")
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
	if len(p.Marks) > 2000 {
		return errors.New("Too many doors and labels")
	}
	marks := map[string]bool{}
	for _, m := range p.Marks {
		ok := key.MatchString(m.ID) && !marks[m.ID] && valid(m.Point) && m.Angle >= 0 && m.Angle < 360
		switch m.Kind {
		case "Door":
			ok = ok && m.Width >= 2 && m.Width <= 400 && m.Text == ""
		case "Label":
			ok = ok && strings.TrimSpace(m.Text) != "" && len(m.Text) <= 120 && m.Size >= 6 && m.Size <= 96
		default:
			ok = false
		}
		if !ok {
			return errors.New("Invalid door or label")
		}
		marks[m.ID] = true
	}
	if len(p.Subnets) > 0 {
		if _, e := Pools(p); e != nil {
			return e
		}
	}
	return validateTickets(p.Tickets)
}
