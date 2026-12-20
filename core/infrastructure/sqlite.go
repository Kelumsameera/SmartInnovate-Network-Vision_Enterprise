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
	_, e = db.Exec(`CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)));
 CREATE TABLE IF NOT EXISTS audit(revision INTEGER PRIMARY KEY, saved_utc TEXT DEFAULT CURRENT_TIMESTAMP);
 INSERT OR IGNORE INTO workspace VALUES(1,0,'{"Site":"Main site","Devices":[],"Cables":[],"Walls":[],"Scale":0.1}');`)
	if e != nil {
		db.Close()
		return nil, e
	}
	return &SQLite{db}, nil
}
func (s *SQLite) Close() error { return s.db.Close() }
func (s *SQLite) Load() (domain.Plan, error) {
	var p domain.Plan
	var body string
	e := s.db.QueryRow("SELECT body FROM workspace WHERE id=1").Scan(&body)
	if e == nil {
		e = json.Unmarshal([]byte(body), &p)
	}
	return p, e
}
func (s *SQLite) Save(p domain.Plan) (int64, error) {
	old := p.Revision
	p.Revision++
	b, e := json.Marshal(p)
	if e != nil {
		return 0, e
	}
	tx, e := s.db.Begin()
	if e != nil {
		return 0, e
	}
	defer tx.Rollback()
	r, e := tx.Exec("UPDATE workspace SET revision=?,body=? WHERE id=1 AND revision=?", p.Revision, string(b), old)
	if e != nil {
		return 0, e
	}
	if n, e := r.RowsAffected(); e != nil || n != 1 {
		return 0, errors.New("Workspace changed. Reopen before editing")
	}
	_, e = tx.Exec("INSERT INTO audit(revision) VALUES(?)", p.Revision)
	if e != nil {
		return 0, e
	}
	return p.Revision, tx.Commit()
}
