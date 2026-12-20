package infrastructure

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"smartinnovate/vision/core/domain"
	"strings"
	"time"
)

const schemaVersion = 3

// backup writes a consistent copy next to a workspace that is about to be
// migrated. A new database and an in-memory one have nothing to preserve.
// VACUUM INTO refuses an existing destination, so no backup is overwritten.
func backup(db *sql.DB, path string) error {
	var version, tables int
	if e := db.QueryRow("PRAGMA user_version").Scan(&version); e != nil {
		return e
	}
	if e := db.QueryRow("SELECT count(*) FROM sqlite_master WHERE type='table'").Scan(&tables); e != nil {
		return e
	}
	if version >= schemaVersion || tables == 0 || path == "" || strings.Contains(path, ":memory:") {
		return nil
	}
	target := fmt.Sprintf("%s.v%d-%s.bak", path, version, time.Now().UTC().Format("20060102T150405.000000000"))
	if _, e := db.Exec("VACUUM INTO ?", target); e != nil {
		return fmt.Errorf("Workspace backup failed, upgrade not started: %w", e)
	}
	return nil
}

// upgradeV3 makes the documented speed of each cable port explicit. Existing
// ports become 0, undocumented. Speeds are never guessed from port names.
func upgradeV3(tx *sql.Tx) error {
	rows, e := tx.Query("SELECT id,name,body,(SELECT value FROM sections WHERE site=id AND field='Cables'),json_patch(body,coalesce((SELECT json_group_object(field,json(value)) FROM sections WHERE site=id),'{}')) FROM sites")
	if e != nil {
		return e
	}
	defer rows.Close()
	type change struct {
		id           int64
		body, cables string
	}
	var changes []change
	for rows.Next() {
		var c change
		var name, body, merged string
		var section sql.NullString
		var base, current domain.Plan
		if e = rows.Scan(&c.id, &name, &body, &section, &merged); e != nil {
			return e
		}
		if json.Unmarshal([]byte(body), &base) != nil || json.Unmarshal([]byte(merged), &current) != nil || current.SiteID != c.id || current.Site != name || current.Validate() != nil {
			return errors.New("Inconsistent site during port speed upgrade")
		}
		b, e := json.Marshal(base)
		if e != nil {
			return e
		}
		c.body = string(b)
		if section.Valid {
			if b, e = json.Marshal(current.Cables); e != nil {
				return e
			}
			c.cables = string(b)
		}
		changes = append(changes, c)
	}
	if e = rows.Err(); e != nil {
		return e
	}
	for _, c := range changes {
		if _, e = tx.Exec("UPDATE sites SET body=? WHERE id=?", c.body, c.id); e != nil {
			return e
		}
		if c.cables != "" {
			if _, e = tx.Exec("UPDATE sections SET value=? WHERE site=? AND field='Cables'", c.cables, c.id); e != nil {
				return e
			}
		}
	}
	if _, e = tx.Exec(fmt.Sprintf("PRAGMA user_version=%d", schemaVersion)); e != nil {
		return e
	}
	return tx.Commit()
}
