package infrastructure

import (
	"database/sql"
	"encoding/json"
	"errors"
	"smartinnovate/vision/core/domain"
)

func upgrade(tx *sql.Tx) error {
	_, err := tx.Exec(`CREATE TABLE sections(site INTEGER NOT NULL,field TEXT NOT NULL,value TEXT NOT NULL CHECK(json_valid(value)),PRIMARY KEY(site,field));
 CREATE TABLE samples(at INTEGER PRIMARY KEY, frame TEXT NOT NULL CHECK(json_valid(frame)));
 CREATE INDEX audit_time ON site_audit(site,saved_utc);
 PRAGMA user_version=2;`)
	if err != nil {
		return err
	}
	rows, err := tx.Query("SELECT id,name,revision,body FROM sites")
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var id, rev int64
		var name, body string
		var p domain.Plan
		if err = rows.Scan(&id, &name, &rev, &body); err != nil {
			return err
		}
		if json.Unmarshal([]byte(body), &p) != nil || p.SiteID != id || p.Revision != rev || p.Site != name || p.Validate() != nil {
			return errors.New("Inconsistent site during upgrade")
		}
	}
	if err = rows.Err(); err != nil {
		return err
	}
	return upgradeV3(tx)
}

// Section updates are overlaid on the version-one baseline at load time.
func (s *SQLite) Patch(id, rev int64, fields map[string]json.RawMessage) (int64, error) {
	tx, e := s.db.Begin()
	if e != nil {
		return 0, e
	}
	defer tx.Rollback()
	r, e := tx.Exec("UPDATE sites SET revision=revision+1 WHERE id=? AND revision=?", id, rev)
	if e != nil {
		return 0, e
	}
	if n, _ := r.RowsAffected(); n != 1 {
		return 0, errors.New("Stale workspace revision")
	}
	for k, v := range fields {
		if k == "Background" {
			var image string
			if e = json.Unmarshal(v, &image); e == nil {
				_, e = tx.Exec("UPDATE images SET data=? WHERE site=?", image, id)
			}
		} else {
			_, e = tx.Exec("INSERT INTO sections VALUES(?,?,?) ON CONFLICT(site,field) DO UPDATE SET value=excluded.value", id, k, string(v))
		}
		if e != nil {
			return 0, e
		}
	}
	var size int
	if e = tx.QueryRow("SELECT length(body)+length(data)+coalesce((SELECT sum(length(value)) FROM sections WHERE site=id),0) FROM sites JOIN images ON id=site WHERE id=?", id).Scan(&size); e != nil {
		return 0, e
	}
	if size > 24<<20 {
		return 0, errors.New("Storage limit exceeded")
	}
	if _, e = tx.Exec("INSERT INTO site_audit(site,revision) VALUES(?,?)", id, rev+1); e != nil {
		return 0, e
	}
	return rev + 1, tx.Commit()
}
