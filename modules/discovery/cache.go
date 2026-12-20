package discovery

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
)

type Cache struct{}
type bounded struct{ bytes.Buffer }

func (b *bounded) Write(p []byte) (int, error) {
	if b.Len()+len(p) > 2<<20 {
		return 0, errors.New("Cache too large")
	}
	return b.Buffer.Write(p)
}
func (Cache) Read(ctx context.Context, name string) ([]Entry, error) {
	if runtime.GOOS != "windows" {
		return nil, errors.New("Windows neighbor cache required")
	}
	nic, e := net.InterfaceByName(name)
	if e != nil || nic.Flags&net.FlagLoopback != 0 {
		return nil, errors.New("Adapter unavailable")
	}
	// Only an OS-supplied numeric interface index enters the constant command.
	script := "$ErrorActionPreference='Stop'; $items=@(Get-NetNeighbor -InterfaceIndex " + strconv.Itoa(nic.Index) + " | Select-Object @{n='IP';e={$_.IPAddress}},@{n='MAC';e={$_.LinkLayerAddress}},@{n='State';e={$_.State.ToString()}}); ConvertTo-Json -InputObject $items -Compress"
	cmd := exec.CommandContext(ctx, filepath.Join(os.Getenv("SystemRoot"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe"), "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script)
	var buf bounded
	cmd.Stdout = &buf
	if e = cmd.Run(); e != nil {
		return nil, errors.New("Unable to read Windows neighbor cache")
	}
	var rows []Entry
	e = json.Unmarshal(buf.Bytes(), &rows)
	return rows, e
}
