package managed

import (
	"context"
	"errors"
	"smartinnovate/vision/modules/monitoring"
	"sync"
	"time"
)

// Group polls only explicitly mapped rows. A failed port is absent, never a zero.
type Group struct{ ports []*Collector }

func NewGroup(configs []Config, reader func(Config) Reader) (*Group, error) {
	if len(configs) == 0 || len(configs) > 16 {
		return nil, errors.New("expected 1 to 16 approved port profiles")
	}
	type row struct {
		address string
		index   uint32
	}
	rows := map[row]bool{}
	names := map[string]bool{}
	group := &Group{}
	for _, c := range configs {
		k := row{c.Address, c.Index}
		name := c.DeviceID + " / " + c.Port
		if rows[k] || names[name] {
			return nil, errors.New("duplicate row or port")
		}
		rows[k] = true
		names[name] = true
		collector, e := New(c, reader(c))
		if e != nil {
			return nil, e
		}
		group.ports = append(group.ports, collector)
	}
	return group, nil
}
func (g *Group) Poll(ctx context.Context) ([]monitoring.Adapter, error) {
	slots := make([][]monitoring.Adapter, len(g.ports))
	var wg sync.WaitGroup
	for i, c := range g.ports {
		wg.Go(func() { slots[i], _ = c.Poll(ctx) })
	}
	wg.Wait()
	at := time.Now().UnixMilli()
	var out []monitoring.Adapter
	for _, rows := range slots {
		for _, a := range rows {
			if at-a.At > 2000 {
				continue
			}
			a.At = at // server frame timestamp, rates retain per-port elapsed time
			out = append(out, a)
		}
	}
	if len(out) == 0 {
		return nil, errors.New("no current port samples")
	}
	return out, nil
}
