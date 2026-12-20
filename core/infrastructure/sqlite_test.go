package infrastructure

import (
	"path/filepath"
	"smartinnovate/vision/core/application"
	"smartinnovate/vision/core/domain"
	"testing"
)

func TestWorkspace(t *testing.T) {
	path := filepath.Join(t.TempDir(), "test.db")
	db, e := Open(path)
	if e != nil {
		t.Fatal(e)
	}
	w := application.New(db)
	p, e := w.Load()
	if e != nil {
		t.Fatal(e)
	}
	d := domain.Device{ID: "a", Kind: "Switch", Name: "A", Status: "Existing", IP: "192.0.2.2", Rack: "A", U: 1, Height: 2}
	p.Devices = append(p.Devices, d)
	if n, e := w.Save(p); e != nil || n != 1 {
		t.Fatal(n, e)
	}
	if _, e = w.Save(p); e == nil {
		t.Fatal("lost update")
	}
	db.Close()
	db, e = Open(path)
	if e != nil {
		t.Fatal(e)
	}
	defer db.Close()
	w = application.New(db)
	p, e = w.Load()
	if e != nil || p.Revision != 1 || p.Devices[0] != d {
		t.Fatal("persistence")
	}
	p.Background = "data:text/html;base64,YQ=="
	if _, e = w.Save(p); e == nil {
		t.Fatal("unsafe image")
	}
}
