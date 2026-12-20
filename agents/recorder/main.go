// SmartInnovate local recorder. No listeners, credentials or remote targets.
package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"smartinnovate/vision/modules/monitoring"
	"time"
)

type sampler interface {
	Interfaces() ([]monitoring.Adapter, error)
}

func record(s sampler, n int, wait func(), out io.Writer) error {
	if n < 2 || n > 300 {
		return errors.New("choose 2 to 300 samples")
	}
	frames := make([][]monitoring.Adapter, 0, n)
	size := 0
	for i := 0; i < n; i++ {
		if i > 0 {
			wait()
		}
		a, e := s.Interfaces()
		if e != nil {
			return e
		}
		if len(a) == 0 || len(a) > 128 {
			return errors.New("expected 1 to 128 interfaces")
		}
		b, e := json.Marshal(a)
		if e != nil {
			return e
		}
		size += len(b) + 1
		if size > 8<<20-128 {
			return errors.New("recording too large, reduce sample count")
		}
		frames = append(frames, a)
	}
	return json.NewEncoder(out).Encode(struct {
		Version int
		Frames  [][]monitoring.Adapter
	}{1, frames})
}
func run() error {
	path := flag.String("out", "", "New private recording file")
	n := flag.Int("samples", 30, "Number of two-second readings")
	flag.Parse()
	if *path == "" {
		return errors.New("provide -out with a new private file path")
	}
	f, e := os.OpenFile(*path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		return e
	}
	e = record(monitoring.New(), *n, func() { time.Sleep(2 * time.Second) }, f)
	closed := f.Close()
	if e != nil {
		return e
	}
	return closed
}
func main() {
	if e := run(); e != nil {
		fmt.Fprintln(os.Stderr, e)
		os.Exit(1)
	}
}
