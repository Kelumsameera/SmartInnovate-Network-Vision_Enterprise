package domain

import (
	"errors"
	"strings"
	"time"
)

type Site struct {
	ID   int64
	Name string
}
type Ticket struct{ ID, Title, Kind, Status, Due string }

func validateTickets(list []Ticket) error {
	if len(list) > 2000 {
		return errors.New("Too many tickets")
	}
	seen := map[string]bool{}
	for _, t := range list {
		if !key.MatchString(t.ID) || seen[t.ID] || strings.TrimSpace(t.Title) == "" || len(t.Title) > 240 || (t.Kind != "Incident" && t.Kind != "Maintenance") || (t.Status != "Open" && t.Status != "Acknowledged" && t.Status != "Resolved") {
			return errors.New("Invalid ticket")
		}
		if t.Due != "" {
			if _, e := time.Parse(time.DateOnly, t.Due); e != nil {
				return errors.New("Invalid due date")
			}
		}
		seen[t.ID] = true
	}
	return nil
}
