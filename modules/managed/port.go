// Package managed reads a single administratively provisioned IF-MIB port.
package managed

import (
	"context"
	"errors"
	"fmt"
	"github.com/gosnmp/gosnmp"
	"net/netip"
	"smartinnovate/vision/modules/monitoring"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Approved                bool
	Address, DeviceID, Port string
	Index                   uint32
	LLDPRow                 [3]uint32
	CDPRow                  uint32
}
type Reader interface {
	Get(context.Context, []string) (map[string]any, error)
}
type Collector struct {
	cfg  Config
	src  Reader
	prev *reading
	now  func() time.Time
}
type reading struct {
	rx, tx  uint64
	changed uint32
	at      time.Time
}

func New(c Config, r Reader) (*Collector, error) {
	ip, e := netip.ParseAddr(c.Address)
	if ip.Zone() != "" || ip.String() != c.Address || ip.Is4In6() || !c.Approved || e != nil || !ip.IsPrivate() || c.Index == 0 || strings.TrimSpace(c.DeviceID) == "" || strings.TrimSpace(c.Port) == "" || len(c.Port) > 128 || len(c.DeviceID) > 64 || r == nil {
		return nil, errors.New("expected an explicitly approved private address, device ID and port mapping")
	}
	return &Collector{cfg: c, src: r, now: time.Now}, nil
}
func (c *Collector) Poll(ctx context.Context) ([]monitoring.Adapter, error) {
	cfg := c.cfg
	i := strconv.FormatUint(uint64(cfg.Index), 10)
	const x = ".1.3.6.1.2.1.31.1.1.1."
	keys := []string{x + "6." + i, x + "10." + i, ".1.3.6.1.2.1.2.2.1.8." + i, x + "19." + i, x + "15." + i}
	l := cfg.LLDPRow
	if l[1] != 0 && l[2] != 0 {
		keys = append(keys, fmt.Sprintf(".1.0.8802.1.1.2.1.4.1.1.9.%d.%d.%d", l[0], l[1], l[2]))
	}
	if cfg.CDPRow != 0 {
		keys = append(keys, fmt.Sprintf(".1.3.6.1.4.1.9.9.23.1.2.1.1.6.%d.%d", cfg.Index, cfg.CDPRow))
	}
	row, e := c.src.Get(ctx, keys)
	if e != nil {
		c.prev = nil
		return nil, e
	}
	rx, a := row[keys[0]].(uint64)
	tx, b := row[keys[1]].(uint64)
	status, d := row[keys[2]].(int)
	changed, f := row[keys[3]].(uint32)
	if !a || !b || !d || !f || status != 1 && status != 2 {
		c.prev = nil
		return nil, errors.New("port reading unavailable")
	}
	now := c.now()
	out := monitoring.Adapter{Name: cfg.DeviceID + " / " + cfg.Port, DeviceID: cfg.DeviceID, Port: cfg.Port, Source: "SNMPv3", Addresses: []string{}, Up: status == 1, At: now.UnixMilli()}
	out.SpeedMbps, _ = row[keys[4]].(uint32)
	for _, key := range keys[5:] {
		if name, ok := row[key].([]byte); ok && len(name) > 0 && len(name) <= 255 {
			if strings.HasPrefix(key, ".1.0.") {
				out.LLDP = string(name)
			} else {
				out.CDP = string(name)
			}
		}
	}
	if p := c.prev; p != nil && out.Up && p.changed == changed && rx >= p.rx && tx >= p.tx {
		dt := now.Sub(p.at).Seconds()
		if dt > 0 && dt <= 6 {
			out.Measured = true
			out.Rx = 8 * float64(rx-p.rx) / dt
			out.Tx = 8 * float64(tx-p.tx) / dt
		}
	}
	c.prev = nil
	if out.Up {
		c.prev = &reading{rx, tx, changed, now}
	}
	return []monitoring.Adapter{out}, nil
}

type Client struct{ Address, User, Auth, Privacy string }

func (c Client) Get(ctx context.Context, oids []string) (map[string]any, error) {
	if c.User == "" || len(c.Auth) < 8 || len(c.Privacy) < 8 {
		return nil, errors.New("missing SNMPv3 credentials")
	}
	g := &gosnmp.GoSNMP{Target: c.Address, Port: 161, Transport: "udp", Version: gosnmp.Version3, Timeout: 1500 * time.Millisecond, Retries: 0, Context: ctx, MaxOids: 10, SecurityModel: gosnmp.UserSecurityModel, MsgFlags: gosnmp.AuthPriv, SecurityParameters: &gosnmp.UsmSecurityParameters{UserName: c.User, AuthenticationProtocol: gosnmp.SHA256, AuthenticationPassphrase: c.Auth, PrivacyProtocol: gosnmp.AES, PrivacyPassphrase: c.Privacy}}
	if e := g.Connect(); e != nil {
		return nil, e
	}
	defer g.Close()
	pkt, e := g.Get(oids)
	if e != nil || pkt == nil || pkt.Error != gosnmp.NoError {
		return nil, errors.New("management reading unavailable")
	}
	values := map[string]any{}
	for _, p := range pkt.Variables {
		values[p.Name] = p.Value
	}
	return values, nil
}
