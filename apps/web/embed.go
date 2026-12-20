package web

import (
	"embed"
	"io/fs"
)

//go:embed all:dist
var bundle embed.FS

func Assets() fs.FS {
	assets, e := fs.Sub(bundle, "dist")
	if e != nil {
		panic(e)
	}
	return assets
}
