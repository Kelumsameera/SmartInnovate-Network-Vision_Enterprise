package discovery

import (
	"context"
	"encoding/json"
	"errors"
	"net"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"time"
)

// oui maps common IEEE OUI prefixes to vendors. Unknown prefixes stay blank.
var oui = map[string]string{
	"00:00:0c": "Cisco", "00:1b:54": "Cisco", "00:50:56": "VMware", "00:0c:29": "VMware", "00:15:5d": "Microsoft Hyper-V",
	"00:1a:11": "Google", "3c:5a:b4": "Google", "f4:f5:d8": "Google", "00:17:88": "Philips Hue", "b8:27:eb": "Raspberry Pi",
	"dc:a6:32": "Raspberry Pi", "e4:5f:01": "Raspberry Pi", "00:11:32": "Synology", "00:08:9b": "QNAP", "24:5e:be": "QNAP",
	"00:04:4b": "NVIDIA", "00:1e:c9": "Dell", "f8:bc:12": "Dell", "b8:ac:6f": "Dell", "00:25:b5": "Cisco UCS",
	"3c:d9:2b": "HP", "9c:8e:99": "HP", "00:1b:78": "HP", "70:5a:0f": "HP", "00:17:a4": "HP",
	"00:0f:66": "Cisco-Linksys", "c0:56:27": "Belkin", "50:c7:bf": "TP-Link", "f4:f2:6d": "TP-Link", "98:da:c4": "TP-Link",
	"ec:08:6b": "TP-Link", "60:32:b1": "TP-Link", "b0:be:76": "TP-Link", "00:1d:0f": "TP-Link",
	"74:ac:b9": "Ubiquiti", "24:a4:3c": "Ubiquiti", "f0:9f:c2": "Ubiquiti", "fc:ec:da": "Ubiquiti", "78:8a:20": "Ubiquiti", "68:d7:9a": "Ubiquiti",
	"00:0c:42": "MikroTik", "4c:5e:0c": "MikroTik", "6c:3b:6b": "MikroTik", "d4:ca:6d": "MikroTik", "b8:69:f4": "MikroTik",
	"00:09:0f": "Fortinet", "90:6c:ac": "Fortinet", "00:1b:17": "Palo Alto Networks", "00:86:9c": "Palo Alto Networks",
	"00:0b:86": "Aruba", "24:de:c6": "Aruba", "94:b4:0f": "Aruba", "00:1a:1e": "Aruba",
	"28:6f:7f": "Cisco Meraki", "e0:55:3d": "Cisco Meraki", "88:15:44": "Cisco Meraki",
	"00:e0:4c": "Realtek", "52:54:00": "QEMU", "08:00:27": "VirtualBox",
	"44:19:b6": "Hikvision", "c0:56:e3": "Hikvision", "bc:ad:28": "Hikvision", "4c:bd:8f": "Hikvision",
	"3c:ef:8c": "Dahua", "a0:bd:1d": "Dahua", "90:02:a9": "Dahua", "00:40:8c": "Axis", "ac:cc:8e": "Axis",
	"00:80:f4": "Schneider Electric", "00:00:54": "Schneider Electric", "00:1b:1b": "Siemens", "00:0e:8c": "Siemens",
	"00:00:bc": "Rockwell Automation", "00:1d:9c": "Rockwell Automation",
	"00:26:bb": "Apple", "f0:18:98": "Apple", "a4:83:e7": "Apple", "3c:22:fb": "Apple", "bc:d0:74": "Apple",
	"00:16:6c": "Samsung", "8c:77:12": "Samsung", "5c:49:7d": "Samsung",
	"00:1e:0b": "HP", "00:21:5a": "HP", "30:e1:71": "HP", "a0:d3:c1": "HP",
	"00:00:48": "Epson", "64:eb:8c": "Epson", "00:80:77": "Brother", "00:1b:a9": "Brother", "00:00:85": "Canon",
	"00:21:cc": "Lenovo", "54:ee:75": "Lenovo", "e8:6a:64": "Lenovo",
	"00:e0:fc": "Huawei", "48:46:fb": "Huawei", "28:6e:d4": "Huawei", "70:72:3c": "Huawei",
	"00:18:0a": "Cisco Meraki", "00:1f:9f": "Thomson", "34:97:f6": "ASUS", "04:d9:f5": "ASUS", "2c:fd:a1": "ASUS",
	"00:14:22": "Dell", "18:66:da": "Dell", "f8:b1:56": "Dell", "00:50:b6": "Intel", "3c:97:0e": "Intel", "a4:4c:c8": "Intel",
	"00:1c:c4": "HP", "00:09:5b": "Netgear", "a0:40:a0": "Netgear", "c4:3d:c7": "Netgear", "00:24:b2": "Netgear",
	"00:05:5d": "D-Link", "1c:7e:e5": "D-Link", "c8:d3:a3": "D-Link", "00:1e:58": "D-Link", "f0:7d:68": "D-Link",
}

// Vendor names a MAC address's manufacturer from its OUI, or reports it as randomized.
func Vendor(mac string) string {
	m, e := net.ParseMAC(mac)
	if e != nil || len(m) != 6 {
		return ""
	}
	if m[0]&2 != 0 {
		return "Private (randomized)"
	}
	return oui[strings.ToLower(m[:3].String())]
}

func powershell(ctx context.Context, script string) ([]byte, error) {
	if runtime.GOOS != "windows" {
		return nil, errors.New("Windows required")
	}
	cmd := exec.CommandContext(ctx, filepath.Join(os.Getenv("SystemRoot"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe"), "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", "$ErrorActionPreference='Stop'; "+script)
	var buf bounded
	cmd.Stdout = &buf
	if e := cmd.Run(); e != nil {
		return nil, e
	}
	return buf.Bytes(), nil
}

// hostnames reads names already resolved by Windows from its DNS client cache. No queries are sent.
func hostnames(ctx context.Context) map[string]string {
	out := map[string]string{}
	b, e := powershell(ctx, "$items=@(Get-DnsClientCache -Type A -ErrorAction SilentlyContinue | Select-Object @{n='N';e={$_.Entry}},@{n='D';e={$_.Data}}); ConvertTo-Json -InputObject $items -Compress")
	if e != nil {
		return out
	}
	var rows []struct{ N, D string }
	if json.Unmarshal(b, &rows) != nil {
		return out
	}
	for _, r := range rows {
		if _, e := netip.ParseAddr(r.D); e == nil && r.N != "" && out[r.D] == "" {
			out[r.D] = r.N
		}
	}
	return out
}

type Flow struct {
	Remote, Host    string
	Ports, Locals   []int
	Processes       []string
	Connections     int
	Private, Listen bool
}

// Flows summarises this computer's current TCP connections and listening
// ports by remote address, as Windows reports them. Nothing is captured or sent.
func (s *Service) Flows() ([]Flow, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	script := `$p=@{}; Get-Process | ForEach-Object { $p[[int]$_.Id]=$_.ProcessName };
$items=@(Get-NetTCPConnection -State Established,Listen | Select-Object @{n='R';e={$_.RemoteAddress}},@{n='RP';e={[int]$_.RemotePort}},@{n='LP';e={[int]$_.LocalPort}},@{n='S';e={$_.State.ToString()}},@{n='P';e={$p[[int]$_.OwningProcess]}});
ConvertTo-Json -InputObject $items -Compress`
	b, e := powershell(ctx, script)
	if e != nil {
		return nil, errors.New("Unable to read Windows connection table")
	}
	var rows []struct {
		R, S, P string
		RP, LP  int
	}
	if e = json.Unmarshal(b, &rows); e != nil {
		return nil, e
	}
	names := hostnames(ctx)
	by := map[string]*Flow{}
	add := func(list []int, v int) []int {
		for _, x := range list {
			if x == v {
				return list
			}
		}
		return append(list, v)
	}
	for _, r := range rows {
		key := r.R
		listen := r.S == "Listen"
		if listen {
			key = "Listening on this computer"
		} else if ip, e := netip.ParseAddr(r.R); e != nil || ip.IsLoopback() || ip.IsUnspecified() {
			continue
		}
		f := by[key]
		if f == nil {
			f = &Flow{Remote: key, Listen: listen}
			if ip, e := netip.ParseAddr(key); e == nil {
				f.Private = ip.IsPrivate() || ip.IsLinkLocalUnicast()
				f.Host = names[key]
			}
			by[key] = f
		}
		f.Connections++
		if listen {
			f.Locals = add(f.Locals, r.LP)
		} else {
			f.Ports = add(f.Ports, r.RP)
		}
		if r.P != "" {
			found := false
			for _, x := range f.Processes {
				found = found || x == r.P
			}
			if !found && len(f.Processes) < 8 {
				f.Processes = append(f.Processes, r.P)
			}
		}
	}
	out := []Flow{}
	for _, f := range by {
		sort.Ints(f.Ports)
		sort.Ints(f.Locals)
		sort.Strings(f.Processes)
		out = append(out, *f)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Listen != out[j].Listen {
			return out[i].Listen
		}
		return out[i].Connections > out[j].Connections
	})
	if len(out) > 500 {
		out = out[:500]
	}
	return out, nil
}
