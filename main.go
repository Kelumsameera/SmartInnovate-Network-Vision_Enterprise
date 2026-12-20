package main

import (
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"smartinnovate/vision/apps/web"

	"log"
	"os"
	"path/filepath"
	"smartinnovate/vision/core/application"
	"smartinnovate/vision/core/infrastructure"
	"smartinnovate/vision/modules/advisor"
	"smartinnovate/vision/modules/discovery"
	"smartinnovate/vision/modules/monitoring"
)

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
	e = wails.Run(&options.App{Title: "SmartInnovate Network Vision Enterprise", Width: 1360, Height: 880, MinWidth: 950, MinHeight: 650, AssetServer: &assetserver.Options{Assets: web.Assets()}, Bind: []interface{}{application.New(db), monitoring.WithArchive(db), discovery.New(discovery.Cache{}), advisor.New()}})
	if e != nil {
		log.Fatal(e)
	}
}
