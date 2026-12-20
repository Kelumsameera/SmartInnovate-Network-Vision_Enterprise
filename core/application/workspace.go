package application

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"smartinnovate/vision/core/domain"
	"strings"
)

type Repository interface {
	Load() (domain.Plan, error)
	Save(domain.Plan) (int64, error)
}
type Workspace struct{ store Repository }

func New(store Repository) *Workspace           { return &Workspace{store} }
func (w *Workspace) Load() (domain.Plan, error) { return w.store.Load() }
func (w *Workspace) Save(p domain.Plan) (int64, error) {
	if e := p.Validate(); e != nil {
		return 0, e
	}
	if b, e := json.Marshal(p); e != nil || len(b) > 8<<20 {
		return 0, errors.New("Plan exceeds 8 MiB or contains invalid numbers")
	}
	if p.Background != "" {
		head, data, _ := strings.Cut(p.Background, ",")
		raw, e := base64.StdEncoding.DecodeString(data)
		cfg, f, err := image.DecodeConfig(bytes.NewReader(raw))
		if e != nil || err != nil || head != "data:image/"+f+";base64" || (f != "jpeg" && f != "png") || int64(cfg.Width)*int64(cfg.Height) > 16000000 {
			return 0, errors.New("Use a PNG or JPEG under 16 megapixels")
		}
	}
	return w.store.Save(p)
}
