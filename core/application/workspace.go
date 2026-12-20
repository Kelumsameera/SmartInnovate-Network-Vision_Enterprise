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
	Patch(int64, int64, map[string]json.RawMessage) (int64, error)
	Sites() ([]domain.Site, error)
	CreateSite(string) (domain.Plan, error)
	OpenSite(int64) (domain.Plan, error)
	Load() (domain.Plan, error)
	Save(domain.Plan) (int64, error)
}

func (w *Workspace) Pools(id int64) ([]domain.Pool, error) {
	p, e := w.store.OpenSite(id)
	if e != nil {
		return nil, e
	}
	return domain.Pools(p)
}

type Workspace struct{ store Repository }

func (w *Workspace) Sites() ([]domain.Site, error)          { return w.store.Sites() }
func (w *Workspace) OpenSite(id int64) (domain.Plan, error) { return w.store.OpenSite(id) }
func (w *Workspace) CreateSite(name string) (domain.Plan, error) {
	name = strings.TrimSpace(name)
	if name == "" || len(name) > 120 {
		return domain.Plan{}, errors.New("Enter a site name up to 120 bytes")
	}
	return w.store.CreateSite(name)
}

func New(store Repository) *Workspace           { return &Workspace{store} }
func (w *Workspace) Load() (domain.Plan, error) { return w.store.Load() }
func (w *Workspace) Save(p domain.Plan) (int64, error) {
	if e := p.Validate(); e != nil {
		return 0, e
	}
	if b, e := json.Marshal(p); e != nil || len(b) > 8<<20 {
		return 0, errors.New("Plan exceeds 8 MiB or contains invalid numbers")
	}
	if e := validateImage(p.Background); e != nil {
		return 0, e
	}
	return w.store.Save(p)
}
func validateImage(imageData string) error {
	if imageData != "" {
		head, data, _ := strings.Cut(imageData, ",")
		raw, e := base64.StdEncoding.DecodeString(data)
		cfg, f, err := image.DecodeConfig(bytes.NewReader(raw))
		if e != nil || err != nil || head != "data:image/"+f+";base64" || (f != "jpeg" && f != "png") || int64(cfg.Width)*int64(cfg.Height) > 16000000 {
			return errors.New("Use a PNG or JPEG under 16 megapixels")
		}
	}
	return nil
}
