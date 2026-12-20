package infrastructure

import (
	"database/sql"
	"encoding/json"
	"errors"
	"smartinnovate/vision/core/domain"
)

func migrate(db *sql.DB) error {
	tx, e := db.Begin()
	if e != nil {
		return e
	}
	defer tx.Rollback()
	var version int
	if e = tx.QueryRow("PRAGMA user_version").Scan(&version); e != nil {
		return e
	}
	if version == schemaVersion {
		return tx.Commit()
	}
	if version == 2 {
		return upgradeV3(tx)
	}
	if version == 1 {
		return upgrade(tx)
	}
	if version != 0 {
		return errors.New("Unsupported workspace version")
	}
	_, e = tx.Exec(`CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)));
 CREATE TABLE IF NOT EXISTS audit(revision INTEGER PRIMARY KEY, saved_utc TEXT DEFAULT CURRENT_TIMESTAMP);
 INSERT OR IGNORE INTO workspace VALUES(1,0,'{"Site":"Main site","Devices":[],"Cables":[],"Walls":[],"Scale":0.1}');
 CREATE TABLE sites(id INTEGER PRIMARY KEY,name TEXT UNIQUE COLLATE NOCASE NOT NULL,revision INTEGER NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)));
 CREATE TABLE images(site INTEGER PRIMARY KEY REFERENCES sites(id),data TEXT NOT NULL);
 CREATE TABLE site_audit(site INTEGER NOT NULL REFERENCES sites(id),revision INTEGER NOT NULL,saved_utc TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(site,revision));`)
	if e != nil {
		return e
	}
	var p domain.Plan
	var rev int64
	var body string
	if e = tx.QueryRow("SELECT revision,body FROM workspace WHERE id=1").Scan(&rev, &body); e != nil {
		return e
	}
	if json.Unmarshal([]byte(body), &p) != nil || p.Validate() != nil || p.Revision != rev {
		return errors.New("Cannot migrate invalid or inconsistent workspace")
	}
	p.SiteID = 1
	image := p.Background
	p.Background = ""
	data, e := json.Marshal(p)
	if e != nil {
		return e
	}
	if _, e = tx.Exec("INSERT INTO sites VALUES(1,?,?,?)", p.Site, rev, string(data)); e != nil {
		return e
	}
	if _, e = tx.Exec("INSERT INTO images VALUES(1,?)", image); e != nil {
		return e
	}
	_, e = tx.Exec(`INSERT INTO site_audit SELECT 1,revision,saved_utc FROM audit;
 CREATE TRIGGER legacy_readonly BEFORE UPDATE ON workspace BEGIN SELECT RAISE(ABORT,'Open the updated SmartInnovate app'); END;
 PRAGMA user_version=1;`)
	if e != nil {
		return e
	}
	return upgrade(tx)
}
