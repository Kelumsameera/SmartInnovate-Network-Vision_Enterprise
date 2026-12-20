package infrastructure

import (
	"encoding/json"
	"errors"
	"smartinnovate/vision/modules/monitoring"
)

func (s *SQLite) Record(a []monitoring.Adapter) error {
	if len(a) == 0 {
		return nil
	}
	b, e := json.Marshal(a)
	if e != nil || len(b) > 65536 {
		return errors.New("Invalid telemetry frame")
	}
	tx, e := s.db.Begin()
	if e != nil {
		return e
	}
	defer tx.Rollback()
	if _, e = tx.Exec("INSERT OR IGNORE INTO samples VALUES(?,?)", a[0].At, string(b)); e != nil {
		return e
	}
	if _, e = tx.Exec("DELETE FROM samples WHERE at <= (SELECT at FROM samples ORDER BY at DESC LIMIT 1 OFFSET 1800)"); e != nil {
		return e
	}
	return tx.Commit()
}
func (s *SQLite) History() ([][]monitoring.Adapter, error) {
	rows, e := s.db.Query("SELECT frame FROM (SELECT at,frame FROM samples ORDER BY at DESC LIMIT 300) ORDER BY at")
	if e != nil {
		return nil, e
	}
	defer rows.Close()
	out := [][]monitoring.Adapter{}
	for rows.Next() {
		var b string
		var a []monitoring.Adapter
		if e = rows.Scan(&b); e != nil {
			return nil, e
		}
		if e = json.Unmarshal([]byte(b), &a); e != nil {
			return nil, e
		}
		out = append(out, a)
	}
	return out, rows.Err()
}
