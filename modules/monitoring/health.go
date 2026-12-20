package monitoring

import (
	"github.com/shirou/gopsutil/v4/cpu"
	"github.com/shirou/gopsutil/v4/disk"
	"github.com/shirou/gopsutil/v4/host"
	"github.com/shirou/gopsutil/v4/mem"
	"os"
	"time"
)

type Health struct {
	CPU, RAM, Storage *float64
	Uptime            *uint64
}

func (m *Monitor) Health() Health {
	var h Health
	if v, e := cpu.Percent(250*time.Millisecond, false); e == nil && len(v) > 0 {
		h.CPU = &v[0]
	}
	if v, e := mem.VirtualMemory(); e == nil {
		h.RAM = &v.UsedPercent
	}
	if dir, e := os.UserCacheDir(); e == nil {
		if v, e := disk.Usage(dir); e == nil {
			h.Storage = &v.UsedPercent
		}
	}
	if v, e := host.Uptime(); e == nil {
		h.Uptime = &v
	}
	return h
}
