package infrastructure

import (
	"encoding/json"
	"errors"
	"smartinnovate/vision/core/domain"
)

func (s *SQLite) Sites() ([]domain.Site, error) {
	rows, e := s.db.Query("SELECT id,name FROM sites ORDER BY name")
	if e != nil {
		return nil, e
	}
	defer rows.Close()
	var out []domain.Site
	for rows.Next() {
		var site domain.Site
		if e = rows.Scan(&site.ID, &site.Name); e != nil {
			return nil, e
		}
		out = append(out, site)
	}
	return out, rows.Err()
}
func (s *SQLite) CreateSite(name string) (domain.Plan, error) {
	p := domain.Plan{Site: name, Scale: .1, Devices: []domain.Device{}, Walls: []domain.Wall{}, Cables: []domain.Cable{}}
	if e := p.Validate(); e != nil {
		return p, e
	}
	tx, e := s.db.Begin()
	if e != nil {
		return p, e
	}
	defer tx.Rollback()
	r, e := tx.Exec("INSERT INTO sites(name,revision,body) VALUES(?,0,'{}') ON CONFLICT(name) DO NOTHING", name)
	if e != nil {
		return p, e
	}
	if n, e := r.RowsAffected(); e != nil || n != 1 {
		return p, errors.New("Site name already exists")
	}
	p.SiteID, e = r.LastInsertId()
	if e != nil {
		return p, e
	}
	data, e := json.Marshal(p)
	if e != nil {
		return p, e
	}
	if _, e = tx.Exec("UPDATE sites SET body=? WHERE id=?", string(data), p.SiteID); e != nil {
		return p, e
	}
	if _, e = tx.Exec("INSERT INTO images VALUES(?,'')", p.SiteID); e != nil {
		return p, e
	}
	return p, tx.Commit()
}
