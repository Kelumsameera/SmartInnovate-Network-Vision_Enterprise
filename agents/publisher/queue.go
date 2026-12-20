package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/json"
	"errors"
	_ "modernc.org/sqlite"
	"smartinnovate/vision/modules/monitoring"
	"time"
)

// The server accepts readings up to 30 seconds old. Expire locally before that deadline.
type queue struct {
	db    *sql.DB
	scope [32]byte
}

func openQueue(path string, p publisher) (*queue, error) {
	db, e := sql.Open("sqlite", path)
	if e != nil {
		return nil, e
	}
	db.SetMaxOpenConns(1)
	_, e = db.Exec("CREATE TABLE IF NOT EXISTS pending(scope BLOB, at INTEGER, frame BLOB NOT NULL, PRIMARY KEY(scope,at))")
	if e != nil {
		db.Close()
		return nil, e
	}
	return &queue{db, sha256.Sum256([]byte(p.endpoint + "\x00" + p.token))}, nil
}
func (q *queue) push(a []monitoring.Adapter) error {
	if len(a) == 0 {
		return errors.New("empty sample")
	}
	data, e := json.Marshal(a)
	if e != nil {
		return e
	}
	if _, e = q.db.Exec("DELETE FROM pending WHERE at<?", a[0].At-25000); e != nil {
		return e
	}
	_, e = q.db.Exec("INSERT INTO pending VALUES(?,?,?)", q.scope[:], a[0].At, data)
	return e
}
func (q *queue) flush(ctx context.Context, send func(context.Context, []monitoring.Adapter) error) error {
	for i := 0; i < 16; i++ {
		var at int64
		var data []byte
		e := q.db.QueryRowContext(ctx, "SELECT at,frame FROM pending WHERE scope=? ORDER BY at LIMIT 1", q.scope[:]).Scan(&at, &data)
		if e == sql.ErrNoRows {
			return nil
		}
		if e != nil {
			return e
		}
		if at >= time.Now().UnixMilli()-25000 {
			var a []monitoring.Adapter
			if e = json.Unmarshal(data, &a); e != nil {
				return e
			}
			if e = send(ctx, a); e != nil {
				return e
			}
		}
		if _, e = q.db.ExecContext(ctx, "DELETE FROM pending WHERE scope=? AND at=?", q.scope[:], at); e != nil {
			return e
		}
	}
	return nil
}
