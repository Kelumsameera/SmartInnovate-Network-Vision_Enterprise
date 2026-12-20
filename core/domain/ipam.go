package domain

import (
	"errors"
	"math/big"
	"net/netip"
	"strings"
)

type Subnet struct {
	Prefix, Department string
	VLAN               int
}
type Pool struct {
	Prefix, Total, Unassigned string
	Assigned                  int
}

func Pools(p Plan) ([]Pool, error) {
	if len(p.Subnets) > 256 {
		return nil, errors.New("Limit of 256 subnets per site")
	}
	var prefixes []netip.Prefix
	result := []Pool{}
	for _, s := range p.Subnets {
		n, e := netip.ParsePrefix(s.Prefix)
		if e != nil || n != n.Masked() || n.Addr().Is4In6() || s.VLAN < 0 || s.VLAN > 4094 || len(strings.TrimSpace(s.Department)) > 120 {
			return nil, errors.New("Enter a network prefix and VLAN 0 to 4094")
		}
		for _, old := range prefixes {
			if old.Overlaps(n) {
				return nil, errors.New("Overlapping site subnets")
			}
		}
		prefixes = append(prefixes, n)
		total := new(big.Int).Lsh(big.NewInt(1), uint(n.Addr().BitLen()-n.Bits()))
		exclude := n.Addr().Is4() && n.Bits() < 31
		if exclude {
			total.Sub(total, big.NewInt(2))
		}
		count := 0
		for _, d := range p.Devices {
			ip, err := netip.ParseAddr(d.IP)
			if err != nil {
				continue
			}
			ip = ip.Unmap()
			if n.Contains(ip) {
				if exclude && (ip == n.Addr() || !n.Contains(ip.Next())) {
					return nil, errors.New("Network or broadcast address assigned")
				}
				count++
			}
		}
		result = append(result, Pool{n.String(), total.String(), new(big.Int).Sub(total, big.NewInt(int64(count))).String(), count})
	}
	return result, nil
}
