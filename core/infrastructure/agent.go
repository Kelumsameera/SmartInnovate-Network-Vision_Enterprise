package infrastructure

import (
	"encoding/json"
	"errors"
	"smartinnovate/vision/modules/monitoring"
)

func (s *SQLite) EnableAgentStorage() error {
	_, e := s.db.Exec("CREATE TABLE IF NOT EXISTS agent_samples(site INTEGER NOT NULL,at INTEGER NOT NULL,frame TEXT NOT NULL,PRIMARY KEY(site,at))")
	return e
}
func (s *SQLite) Ingest(id int64, a []monitoring.Adapter) error {
	if len(a) == 0 {
		return errors.New("empty frame")
	}
	b, e := json.Marshal(a)
	if e != nil {
		return e
	}
	tx, e := s.db.Begin()
	if e != nil {
		return e
	}
	defer tx.Rollback()
	r, e := tx.Exec("INSERT INTO agent_samples SELECT id,?,? FROM sites WHERE id=? AND ?>=coalesce((SELECT max(at) FROM agent_samples WHERE site=?),0)+1000", a[0].At, string(b), id, a[0].At, id)
	if e != nil {
		return e
	}
	if n, _ := r.RowsAffected(); n != 1 {
		return errors.New("site missing or duplicate reading")
	}
	if _, e = tx.Exec("DELETE FROM agent_samples WHERE site=? AND at<=(SELECT at FROM agent_samples WHERE site=? ORDER BY at DESC LIMIT 1 OFFSET 300)", id, id); e != nil {
		return e
	}
	return tx.Commit()
}
func (s *SQLite) Frames(id int64, n int) ([][]monitoring.Adapter, error) {
	rows, e := s.db.Query("SELECT frame FROM (SELECT at,frame FROM agent_samples WHERE site=? ORDER BY at DESC LIMIT ?) ORDER BY at", id, n)
	if e != nil {
		return nil, e
	}
	defer rows.Close()
	out := [][]monitoring.Adapter{}
	for rows.Next() {
		var raw string
		var row []monitoring.Adapter
		if e = rows.Scan(&raw); e != nil {
			return nil, e
		}
		if e = json.Unmarshal([]byte(raw), &row); e != nil {
			return nil, e
		}
		out = append(out, row)
	}
	return out, rows.Err()
}
