package monitoring

import (
	"testing"
	"time"
)

func TestRates(t *testing.T) {
	a := sample{100, 10, time.Now()}
	b := sample{200, 30, a.at.Add(2 * time.Second)}
	r, w, ok := rate(a, b)
	if !ok || r != 400 || w != 80 {
		t.Fatal(r, w)
	}
	for _, x := range []sample{a, {1, 30, b.at}, {200, 30, a.at.Add(7 * time.Second)}} {
		if _, _, ok := rate(a, x); ok {
			t.Fatal("invalid rate")
		}
	}
}
func TestLocal(t *testing.T) {
	m := New()
	_, e := m.Interfaces()
	if e != nil {
		t.Fatal(e)
	}
	time.Sleep(time.Millisecond * 150)
	a, e := m.Interfaces()
	if e != nil {
		t.Fatal(e)
	}
	for _, i := range a {
		if i.Measured {
			return
		}
	}
	t.Skip("No measured interface")
}
