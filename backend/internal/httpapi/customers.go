package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

var customerTiers = []string{"Mới", "Thân thiết", "VIP"}

// WithCustomers lưu danh bạ khách và cuộc nhỡ đã gọi lại vào kho bền vững.
func WithCustomers(db repository.CustomerStore) Option {
	return func(s *Server) { s.customers = db }
}

func (s *Server) registerCustomerRoutes() {
	all := []string{"admin", "supervisor", "agent"}
	s.mux.HandleFunc("GET /api/v1/customers", s.requireAuth(all, s.handleListCustomers))
	s.mux.HandleFunc("POST /api/v1/customers", s.requireAuth(all, s.handleCreateCustomer))
	s.mux.HandleFunc("POST /api/v1/customers/{id}/notes", s.requireAuth(all, s.handleAddCustomerNote))
	s.mux.HandleFunc("DELETE /api/v1/customers/{id}", s.requireAuth([]string{"admin", "supervisor"}, s.handleDeleteCustomer))
}

func (s *Server) handleListCustomers(w http.ResponseWriter, r *http.Request) {
	list, err := s.customers.ListCustomers(claimsFrom(r).TenantID)
	if err != nil {
		s.customerError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) handleCreateCustomer(w http.ResponseWriter, r *http.Request) {
	var req struct{ Name, Phone, Company, Email, Tier string }
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	phone, ok := blockNumber(req.Phone)
	if !ok {
		writeError(w, http.StatusBadRequest, "number must have 2-15 digits")
		return
	}
	c := domain.Customer{
		ID: "cus-" + randHex(8), TenantID: claimsFrom(r).TenantID, Phone: phone,
		Name: strings.TrimSpace(req.Name), Company: strings.TrimSpace(req.Company),
		Email: strings.TrimSpace(req.Email), Tier: req.Tier,
		CreatedAt: time.Now().UTC(), Notes: []domain.CustomerNote{},
	}
	if c.Tier == "" {
		c.Tier = customerTiers[0]
	}
	if c.Name == "" || utf8.RuneCountInString(c.Name+c.Company+c.Email) > 500 || !slices.Contains(customerTiers, c.Tier) {
		writeError(w, http.StatusBadRequest, "invalid customer")
		return
	}
	if err := s.customers.CreateCustomer(c); err != nil {
		s.customerError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, c)
}

func (s *Server) handleAddCustomerNote(w http.ResponseWriter, r *http.Request) {
	var req struct{ Text string }
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	c := claimsFrom(r)
	n := domain.CustomerNote{ID: "note-" + randHex(8), Text: strings.TrimSpace(req.Text), CreatedBy: c.Sub, CreatedAt: time.Now().UTC()}
	if n.Text == "" || utf8.RuneCountInString(n.Text) > 5000 {
		writeError(w, http.StatusBadRequest, "note must have 1-5000 characters")
		return
	}
	if err := s.customers.AddCustomerNote(c.TenantID, r.PathValue("id"), n); err != nil {
		s.customerError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, n)
}

func (s *Server) handleDeleteCustomer(w http.ResponseWriter, r *http.Request) {
	if err := s.customers.DeleteCustomer(claimsFrom(r).TenantID, r.PathValue("id")); err != nil {
		s.customerError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) customerError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, repository.ErrCustomerExists):
		writeError(w, http.StatusConflict, err.Error())
	case errors.Is(err, repository.ErrCustomerNotFound):
		writeError(w, http.StatusNotFound, err.Error())
	default:
		s.logger.Error("customer store failed", "error", err)
		writeError(w, http.StatusInternalServerError, "customer store failed")
	}
}
