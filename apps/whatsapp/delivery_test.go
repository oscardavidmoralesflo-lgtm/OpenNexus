package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	waLog "go.mau.fi/whatsmeow/util/log"
)

func TestDeliveryMonitorSeparatesRecipientReceiptsFromOwnDeviceEvents(t *testing.T) {
	reported := make(chan string, 8)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPut || r.URL.Path != "/api/internal/whatsapp/channels/line/delivery" {
			t.Errorf("unexpected delivery report request: %s %s", r.Method, r.URL.Path)
		}
		var payload struct {
			Status     string    `json:"status"`
			OccurredAt time.Time `json:"occurred_at"`
		}
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil || payload.OccurredAt.IsZero() {
			t.Errorf("invalid delivery payload: %v", err)
		}
		reported <- payload.Status
		w.WriteHeader(http.StatusNoContent)
	}))
	defer server.Close()

	m := newManager(newBackendClient(server.URL, "token"), nil, waLog.Noop)
	m.echoes.remember("line", "outbound")
	receipt := events.Receipt{
		MessageSource: types.MessageSource{Chat: types.NewJID("15551234567", types.DefaultUserServer)},
		MessageIDs:    []types.MessageID{"outbound"},
		Timestamp:     time.Now(),
		Type:          types.ReceiptTypeDelivered,
	}
	receipt.IsFromMe = true
	m.handleDeliveryReceipt("line", &receipt)
	receipt.IsFromMe = false
	m.handleDeliveryReceipt("line", &receipt)
	receipt.Type = types.ReceiptTypeRetry
	m.handleDeliveryReceipt("line", &receipt)
	receipt.Type = types.ReceiptTypeServerError
	m.handleDeliveryReceipt("line", &receipt)
	receipt.MessageIDs = []types.MessageID{"unknown"}
	m.handleDeliveryReceipt("line", &receipt)

	close(reported)
	if count := len(reported); count != 2 {
		t.Fatalf("got %d delivery reports, want 2", count)
	}
	if first, second := <-reported, <-reported; first != "confirmed" || second != "failed" {
		t.Fatalf("got delivery reports %q and %q, want confirmed and failed", first, second)
	}
}
