package domain

import "testing"

func TestConstraints(t *testing.T) {
	a := Device{ID: "a", Name: "A", Kind: "Server", IP: "192.0.2.1", Rack: "R", U: 1, Height: 2, Status: "Existing"}
	b := a
	b.ID = "b"
	b.U = 3
	b.IP = "192.0.2.2"
	p := Plan{Site: "HQ", Scale: 1, Devices: []Device{a, b}, Cables: []Cable{{ID: "c", From: "a", To: "b", PortA: "P1"}}}
	if e := p.Validate(); e != nil {
		t.Fatal(e)
	}
	for _, change := range []func(*Device){func(d *Device) { d.ID = "a" }, func(d *Device) { d.IP = "::ffff:192.0.2.1" }, func(d *Device) { d.U = 2 }, func(d *Device) { d.U = 42 }, func(d *Device) { d.X = -1 }} {
		p.Devices[1] = b
		change(&p.Devices[1])
		if p.Validate() == nil {
			t.Fatal("accepted invalid device")
		}
	}
	p.Devices[1] = b
	p.Devices[0].LocalAdapter = "local"
	p.Devices[1].LocalAdapter = "local"
	if p.Validate() == nil {
		t.Fatal("duplicate adapter")
	}
	p.Devices[1].LocalAdapter = ""
	p.Devices[0].Status = "Proposed"
	if p.Validate() == nil {
		t.Fatal("proposed equipment cannot have a measurement source")
	}
	p.Devices[0] = a
	p.Cables = append(p.Cables, Cable{ID: "d", From: "b", To: "a", PortB: " p1 "})
	if p.Validate() == nil {
		t.Fatal("port collision")
	}
	p.Cables[1].To = "missing"
	if p.Validate() == nil {
		t.Fatal("missing endpoint")
	}
}
