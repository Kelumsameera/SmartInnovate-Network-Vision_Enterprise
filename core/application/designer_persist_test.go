package application_test

import (
	"path/filepath"
	"testing"

	"smartinnovate/vision/core/application"
	"smartinnovate/vision/core/infrastructure"
)

// Floor plan designer edits save through Patch into a fresh temporary database and
// read back intact. No real workspace is touched.
func TestDesignerPatchPersists(t *testing.T) {
	db, err := infrastructure.Open(filepath.Join(t.TempDir(), "workspace.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	w := application.New(db)
	p, err := w.OpenSite(1)
	if err != nil {
		t.Fatal(err)
	}
	patch := `{"Devices":[
	  {"ID":"gw","Name":"dialog","Kind":"Router","Status":"Existing","IP":"192.168.1.1","Height":1,"X":200,"Y":100},
	  {"ID":"p1","Name":"Server","Kind":"Server","Status":"Proposed","Height":1,"X":500,"Y":300,"Angle":90,"Size":1.5,"Locked":true}],
	 "Cables":[{"ID":"c1","From":"p1","To":"gw","Medium":"Fiber","Label":"Uplink 1"}]}`
	rev, err := w.Patch(1, p.Revision, patch)
	if err != nil {
		t.Fatalf("patch rejected: %v", err)
	}
	back, err := w.OpenSite(1)
	if err != nil {
		t.Fatal(err)
	}
	if back.Revision != rev || len(back.Devices) != 2 || len(back.Cables) != 1 {
		t.Fatalf("unexpected plan: rev %d, %d devices, %d cables", back.Revision, len(back.Devices), len(back.Cables))
	}
	d, c := back.Devices[1], back.Cables[0]
	if d.Angle != 90 || d.Size != 1.5 || !d.Locked || d.Status != "Proposed" || c.Label != "Uplink 1" || c.Medium != "Fiber" {
		t.Fatalf("designer fields lost: %+v %+v", d, c)
	}
	// A stale revision is refused, so two editors cannot silently overwrite each other.
	if _, err := w.Patch(1, p.Revision, patch); err == nil {
		t.Fatal("stale revision accepted")
	}
	// An invalid designer value is refused and nothing changes.
	if _, err := w.Patch(1, rev, `{"Devices":[{"ID":"x","Name":"X","Kind":"Server","Status":"Proposed","Height":1,"X":1,"Y":1,"Size":9}]}`); err == nil {
		t.Fatal("invalid size accepted")
	}
	if after, _ := w.OpenSite(1); after.Revision != rev || len(after.Devices) != 2 {
		t.Fatal("rejected patch changed the plan")
	}
}
