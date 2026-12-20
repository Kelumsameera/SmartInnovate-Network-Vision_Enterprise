package domain

import (
	"strconv"
	"testing"
)

func BenchmarkValidate(b *testing.B) {
	for _, size := range []int{100, 1000, 5000} {
		b.Run(strconv.Itoa(size), func(b *testing.B) {
			p := Plan{Site: "Synthetic", Scale: 1}
			for i := 0; i < size; i++ {
				id := strconv.Itoa(i)
				p.Devices = append(p.Devices, Device{ID: id, Name: id, Kind: "Switch", Status: "Proposed"})
				if i > 0 {
					p.Cables = append(p.Cables, Cable{ID: id, From: strconv.Itoa(i - 1), To: id, PortA: "out", PortB: "in"})
				}
			}
			b.ReportAllocs()
			for b.Loop() {
				if e := p.Validate(); e != nil {
					b.Fatal(e)
				}
			}
		})
	}
}
