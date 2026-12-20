package infrastructure

import (
	"database/sql"
	"encoding/json"
	"errors"
	_ "modernc.org/sqlite"
	"smartinnovate/vision/core/domain"
)

type SQLite struct{ db *sql.DB }

func Open(path string) (*SQLite, error) {
	db, e := sql.Open("sqlite", path)
	if e != nil {
		return nil, e
	}
	db.SetMaxOpenConns(1)
	if e = backup(db, path); e == nil {
		e = migrate(db)
	}
	if e != nil {
		db.Close()
		return nil, e
	}
	return &SQLite{db}, nil
}
func (s *SQLite) Close() error { return s.db.Close() }
func (s *SQLite) Load() (domain.Plan, error) {
	return s.OpenSite(1)
}
func (s *SQLite) OpenSite(id int64) (domain.Plan, error) {
	var image string
	var p domain.Plan
	var body string
	var rev int64
	e := s.db.QueryRow("SELECT json_patch(body,coalesce((SELECT json_group_object(field,json(value)) FROM sections WHERE site=id),'{}')),data,revision FROM sites JOIN images ON site=id WHERE id=?", id).Scan(&body, &image, &rev)
	if e == nil {
		e = json.Unmarshal([]byte(body), &p)
		p.Background = image
		p.Revision = rev
	}
	return p, e
}
func (s *SQLite) Save(p domain.Plan) (int64, error) {
	old := p.Revision
	p.Revision++
	image := p.Background
	p.Background = ""
	b, e := json.Marshal(p)
	if e != nil {
		return 0, e
	}
	tx, e := s.db.Begin()
	if e != nil {
		return 0, e
	}
	defer tx.Rollback()
	r, e := tx.Exec("UPDATE sites SET revision=?,body=? WHERE id=? AND revision=? AND name=? COLLATE BINARY", p.Revision, string(b), p.SiteID, old, p.Site)
	if e != nil {
		return 0, e
	}
	if n, e := r.RowsAffected(); e != nil || n != 1 {
		return 0, errors.New("Workspace changed. Reopen before editing")
	}
	if _, e = tx.Exec("UPDATE images SET data=? WHERE site=? AND data<>?", image, p.SiteID, image); e != nil {
		return 0, e
	}
	if _, e = tx.Exec("DELETE FROM sections WHERE site=?", p.SiteID); e != nil {
		return 0, e
	}
	_, e = tx.Exec("INSERT INTO site_audit(site,revision) VALUES(?,?)", p.SiteID, p.Revision)
	if e != nil {
		return 0, e
	}
	return p.Revision, tx.Commit()
}
