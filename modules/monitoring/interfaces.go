package monitoring

import (
	stats "github.com/shirou/gopsutil/v4/net"
	"net"
	"sync"
	"time"
)

type Adapter struct {
	Source, DeviceID, Port, LLDP, CDP string
	SpeedMbps                         uint32
	Name, MAC                         string
	Addresses                         []string
	Up, Measured                      bool
	Rx, Tx                            float64
	At                                int64
}
type sample struct {
	rx, tx uint64
	at     time.Time
}
type Archive interface {
	Record([]Adapter) error
	History() ([][]Adapter, error)
}

func WithArchive(a Archive) *Monitor { return &Monitor{archive: a} }
func (m *Monitor) History() ([][]Adapter, error) {
	if m.archive == nil {
		return [][]Adapter{}, nil
	}
	return m.archive.History()
}
func (m *Monitor) Recording(enable bool) { m.mu.Lock(); defer m.mu.Unlock(); m.record = enable }

type Monitor struct {
	archive Archive
	record  bool
	mu      sync.Mutex
	last    map[string]sample
}

func New() *Monitor { return &Monitor{} }
func rate(a, b sample) (float64, float64, bool) {
	t := b.at.Sub(a.at).Seconds()
	if t <= 0 || t > 6 || b.rx < a.rx || b.tx < a.tx {
		return 0, 0, false
	}
	return float64(b.rx-a.rx) * 8 / t, float64(b.tx-a.tx) * 8 / t, true
}
func (m *Monitor) Interfaces() ([]Adapter, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	list, e := net.Interfaces()
	if e != nil {
		return nil, e
	}
	counters, err := stats.IOCounters(true)
	now := time.Now()
	current := map[string]sample{}
	if err == nil {
		for _, c := range counters {
			current[c.Name] = sample{c.BytesRecv, c.BytesSent, now}
		}
	}
	result := []Adapter{}
	next := map[string]sample{}
	for _, i := range list {
		a := Adapter{Name: i.Name, MAC: i.HardwareAddr.String(), Up: i.Flags&net.FlagUp != 0, At: now.UnixMilli(), Addresses: []string{}}
		addrs, _ := i.Addrs()
		for _, ip := range addrs {
			a.Addresses = append(a.Addresses, ip.String())
		}
		if s, ok := current[i.Name]; ok && a.Up {
			k := a.Name + "|" + a.MAC
			next[k] = s
			if old, ok := m.last[k]; ok {
				a.Rx, a.Tx, a.Measured = rate(old, s)
			}
		}
		result = append(result, a)
	}
	m.last = next
	if m.record && m.archive != nil {
		if e = m.archive.Record(result); e != nil {
			return nil, e
		}
	}
	return result, nil
}
