package infrastructure

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	_ "github.com/jackc/pgx/v5/stdlib"
	"smartinnovate/vision/modules/monitoring"
	"time"
)

// PostgresFrames keeps telemetry separate from the site's SQLite project.
type PostgresFrames struct {
	db    *sql.DB
	org   string
	sites *SQLite
}

func OpenTelemetry(dsn string) (*sql.DB, error) {
	db, e := sql.Open("pgx", dsn)
	if e != nil {
		return nil, e
	}
	db.SetMaxOpenConns(12)
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_, e = db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS vision_frames_v1(
 org text NOT NULL,site bigint NOT NULL, at_ms bigint NOT NULL,
 frame jsonb NOT NULL CHECK(jsonb_typeof(frame)='array'),
 PRIMARY KEY(org,site,at_ms))`)
	if e != nil {
		db.Close()
		return nil, e
	}
	return db, nil
}

func (s *SQLite) Postgres(db *sql.DB, org string) *PostgresFrames { return &PostgresFrames{db, org, s} }

func (p *PostgresFrames) Ingest(site int64, a []monitoring.Adapter) error {
	if len(a) == 0 {
		return errors.New("empty frame")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	var id int64
	if e := p.sites.db.QueryRowContext(ctx, "SELECT id FROM sites WHERE id=?", site).Scan(&id); e != nil {
		return e
	}
	data, e := json.Marshal(a)
	if e != nil {
		return e
	}
	tx, e := p.db.BeginTx(ctx, nil)
	if e != nil {
		return e
	}
	defer tx.Rollback()
	// Serialize the timestamp check and retention per organization and site.
	if _, e = tx.ExecContext(ctx, "SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2::bigint::text))", p.org, site); e != nil {
		return e
	}
	r, e := tx.ExecContext(ctx, `INSERT INTO vision_frames_v1
 SELECT $1::text,$2::bigint,$3::bigint,$4::jsonb
 WHERE $3 >= (SELECT coalesce(max(at_ms),0)+1000 FROM vision_frames_v1 WHERE org=$1 AND site=$2)`, p.org, site, a[0].At, string(data))
	if e != nil {
		return e
	}
	if n, _ := r.RowsAffected(); n != 1 {
		return errors.New("duplicate or out-of-order frame")
	}
	_, e = tx.ExecContext(ctx, `DELETE FROM vision_frames_v1 WHERE org=$1 AND site=$2 AND at_ms<=
 (SELECT at_ms FROM vision_frames_v1 WHERE org=$1 AND site=$2 ORDER BY at_ms DESC OFFSET 300 LIMIT 1)`, p.org, site)
	if e != nil {
		return e
	}
	return tx.Commit()
}

func (p *PostgresFrames) Frames(site int64, n int) ([][]monitoring.Adapter, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	rows, e := p.db.QueryContext(ctx, `SELECT frame FROM (SELECT at_ms,frame FROM vision_frames_v1
 WHERE org=$1 AND site=$2 ORDER BY at_ms DESC LIMIT $3) AS recent ORDER BY at_ms`, p.org, site, min(n, 300))
	if e != nil {
		return nil, e
	}
	defer rows.Close()
	out := [][]monitoring.Adapter{}
	for rows.Next() {
		var raw []byte
		var frame []monitoring.Adapter
		if e = rows.Scan(&raw); e != nil {
			return nil, e
		}
		if e = json.Unmarshal(raw, &frame); e != nil {
			return nil, e
		}
		out = append(out, frame)
	}
	return out, rows.Err()
}
