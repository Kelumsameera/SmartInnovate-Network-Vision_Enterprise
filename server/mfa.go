package server

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base32"
	"encoding/hex"
	"encoding/json"
	"errors"
	"github.com/pquerna/otp/totp"
	"net/http"
	"os"
	"regexp"
	"sync"
	"time"
)

type factor struct {
	secret   string
	lastStep int64
	start    time.Time
	attempts int
	session  [32]byte
}
type grant struct {
	user  Account
	until time.Time
}
type factors struct {
	mu       sync.Mutex
	enrolled map[[32]byte]*factor
	grants   map[[32]byte]grant
}

var envName = regexp.MustCompile("^VISION_TOTP_[A-Z0-9_]{1,64}$")

func (f *factors) enroll(key [32]byte, u Account) error {
	if u.TOTPEnv == "" {
		return nil
	}
	if u.Role == "agent" || !envName.MatchString(u.TOTPEnv) {
		return errors.New("invalid TOTP configuration")
	}
	secret := os.Getenv(u.TOTPEnv)
	raw, e := base32.StdEncoding.WithPadding(base32.NoPadding).DecodeString(secret)
	if e != nil || len(raw) < 20 || len(raw) > 64 {
		return errors.New("missing or invalid TOTP seed")
	}
	if f.enrolled == nil {
		f.enrolled = map[[32]byte]*factor{}
		f.grants = map[[32]byte]grant{}
	}
	for _, other := range f.enrolled {
		if other.secret == secret {
			return errors.New("duplicate TOTP seed")
		}
	}
	f.enrolled[key] = &factor{secret: secret}
	return nil
}
func (a *API) authorize(token string) (Account, bool) {
	key := sha256.Sum256([]byte(token))
	if u, ok := a.accounts[key]; ok {
		return u, u.TOTPEnv == ""
	}
	a.auth.mu.Lock()
	defer a.auth.mu.Unlock()
	g, ok := a.auth.grants[key]
	return g.user, ok && time.Now().Before(g.until)
}

// Issue one short-lived browser grant per enrolled account. No seed or bearer is persisted.
func (a *API) exchange(w http.ResponseWriter, r *http.Request, token string) {
	if r.TLS == nil {
		w.WriteHeader(403)
		return
	}
	key := sha256.Sum256([]byte(token))
	f := a.auth.enrolled[key]
	var q struct{ Code string }
	if f == nil || json.NewDecoder(http.MaxBytesReader(w, r.Body, 256)).Decode(&q) != nil {
		w.WriteHeader(401)
		return
	}
	grantToken, ok := a.issue(key, f, q.Code, time.Now())
	if !ok {
		w.WriteHeader(401)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(grantToken)
}
func (a *API) issue(key [32]byte, f *factor, code string, now time.Time) (string, bool) {
	a.auth.mu.Lock()
	defer a.auth.mu.Unlock()
	if now.Sub(f.start) >= time.Minute {
		f.start = now
		f.attempts = 0
	}
	step := now.Unix() / 30
	if f.attempts >= 5 || step <= f.lastStep {
		return "", false
	}
	f.attempts++
	valid, e := totp.ValidateCustom(code, f.secret, now, totp.ValidateOpts{Period: 30, Skew: 0, Digits: 6})
	if e != nil || !valid {
		return "", false
	}
	f.lastStep = step
	f.attempts = 0
	var bytes [32]byte
	rand.Read(bytes[:])
	token := hex.EncodeToString(bytes[:])
	delete(a.auth.grants, f.session)
	f.session = sha256.Sum256([]byte(token))
	a.auth.grants[f.session] = grant{a.accounts[key], now.Add(15 * time.Minute)}
	return token, true
}
