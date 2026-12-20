package main

import (
	"embed"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"smartinnovate/vision/core/application"
	"smartinnovate/vision/core/infrastructure"
	"smartinnovate/vision/modules/monitoring"
)

//go:embed all:apps/web/dist
var web embed.FS

func main() {
	dir, e := os.UserCacheDir()
	if e != nil {
		log.Fatal(e)
	}
	dir = filepath.Join(dir, "SmartInnovate", "NetworkVision")
	if e = os.MkdirAll(dir, 0700); e != nil {
		log.Fatal(e)
	}
	db, e := infrastructure.Open(filepath.Join(dir, "workspace.db"))
	if e != nil {
		log.Fatal(e)
	}
	defer db.Close()
	assets, e := fs.Sub(web, "apps/web/dist")
	if e != nil {
		log.Fatal(e)
	}
	e = wails.Run(&options.App{Title: "SmartInnovate Network Vision Enterprise", Width: 1360, Height: 880, MinWidth: 950, MinHeight: 650, AssetServer: &assetserver.Options{Assets: assets}, Bind: []interface{}{application.New(db), monitoring.New()}})
	if e != nil {
		log.Fatal(e)
	}
}
