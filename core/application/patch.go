package application

import (
	"bytes"
	"encoding/json"
	"errors"
)

func (w *Workspace) Patch(id, rev int64, raw string) (int64, error) {
	var fields map[string]json.RawMessage
	if len(raw) > 8<<20 || json.Unmarshal([]byte(raw), &fields) != nil || len(fields) == 0 {
		return 0, errors.New("Invalid edit")
	}
	p, e := w.OpenSite(id)
	if e != nil {
		return 0, e
	}
	if p.Revision != rev {
		return 0, errors.New("Stale workspace revision")
	}
	for k, v := range fields {
		switch k {
		case "Floors", "Devices", "Cables", "Walls", "Marks", "Scale", "Subnets", "Tickets", "Background":
		default:
			return 0, errors.New("Unknown or protected property")
		}
		if bytes.Equal(v, []byte("null")) {
			return 0, errors.New("Missing value")
		}
	}
	if fields["Floors"] != nil {
		p.Floors = nil
	}
	if fields["Devices"] != nil {
		p.Devices = nil
	}
	if fields["Cables"] != nil {
		p.Cables = nil
	}
	if fields["Walls"] != nil {
		p.Walls = nil
	}
	if fields["Marks"] != nil {
		p.Marks = nil
	}
	if fields["Subnets"] != nil {
		p.Subnets = nil
	}
	if fields["Tickets"] != nil {
		p.Tickets = nil
	}
	clean, e := json.Marshal(fields)
	if e != nil {
		return 0, e
	}
	if e = json.Unmarshal(clean, &p); e != nil {
		return 0, e
	}
	if e = p.Validate(); e != nil {
		return 0, e
	}
	if fields["Background"] != nil {
		if e = validateImage(p.Background); e != nil {
			return 0, e
		}
	}
	return w.store.Patch(id, rev, fields)
}
