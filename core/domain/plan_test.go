package domain

import (
	"encoding/json"
	"strings"
	"testing"
)

func designerPlan() Plan {
	return Plan{
		Site:  "Test site",
		Scale: 0.1,
		Devices: []Device{
			{ID: "gw", Name: "dialog", Kind: "Router", Status: "Existing", IP: "192.168.1.1", Height: 1, Point: Point{200, 100}},
			{ID: "p1", Name: "Server", Kind: "Server", Status: "Proposed", Height: 1, Point: Point{500, 300}, Angle: 90, Size: 1.5, Locked: true},
		},
		Cables: []Cable{{ID: "c1", From: "p1", To: "gw", Medium: "Fiber", Label: "Uplink 1"}},
	}
}

func TestDesignerFieldsValidate(t *testing.T) {
	if err := designerPlan().Validate(); err != nil {
		t.Fatalf("valid designer plan rejected: %v", err)
	}
	cases := map[string]func(*Plan){
		"negative angle": func(p *Plan) { p.Devices[1].Angle = -1 },
		"angle 360":      func(p *Plan) { p.Devices[1].Angle = 360 },
		"size too small": func(p *Plan) { p.Devices[1].Size = 0.25 },
		"size too large": func(p *Plan) { p.Devices[1].Size = 4.5 },
		"long label":     func(p *Plan) { p.Cables[0].Label = strings.Repeat("x", 61) },
		"outside plan":   func(p *Plan) { p.Devices[1].X = 1001 },
	}
	for name, change := range cases {
		p := designerPlan()
		change(&p)
		if p.Validate() == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}

// Plans saved before the designer fields existed must load and validate unchanged.
func TestPlansWithoutDesignerFieldsStillLoad(t *testing.T) {
	old := `{"Site":"Old site","Scale":0.1,"Revision":7,
	  "Devices":[{"ID":"a","Name":"Core","Kind":"Switch","Status":"Existing","IP":"10.0.0.1","Height":1,"X":10,"Y":20},
	             {"ID":"b","Name":"Edge","Kind":"Router","Status":"Existing","Height":1,"X":40,"Y":20}],
	  "Cables":[{"ID":"c","From":"a","To":"b","Medium":"Cat6"}]}`
	var p Plan
	if err := json.Unmarshal([]byte(old), &p); err != nil {
		t.Fatal(err)
	}
	if err := p.Validate(); err != nil {
		t.Fatalf("old plan rejected: %v", err)
	}
	d := p.Devices[0]
	if d.Angle != 0 || d.Size != 0 || d.Locked || p.Cables[0].Label != "" {
		t.Fatalf("defaults changed: %+v %+v", d, p.Cables[0])
	}
}

// The designer fields survive the JSON round trip used for storage and the API.
func TestDesignerFieldsRoundTrip(t *testing.T) {
	b, err := json.Marshal(designerPlan())
	if err != nil {
		t.Fatal(err)
	}
	var back Plan
	if err := json.Unmarshal(b, &back); err != nil {
		t.Fatal(err)
	}
	d, c := back.Devices[1], back.Cables[0]
	if d.Angle != 90 || d.Size != 1.5 || !d.Locked || c.Label != "Uplink 1" || c.Medium != "Fiber" {
		t.Fatalf("lost designer fields: %+v %+v", d, c)
	}
}

// A cable may not outlive a deleted device: the server rejects dangling endpoints.
func TestCableToMissingDeviceRejected(t *testing.T) {
	p := designerPlan()
	p.Devices = p.Devices[:1]
	if p.Validate() == nil {
		t.Fatal("cable to a removed device accepted")
	}
}
