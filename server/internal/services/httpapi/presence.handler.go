package httpapi

import (
	"errors"
	"io"
	"log/slog"
	"net/http"

	"localfileviewer/internal/services/presence"
	"localfileviewer/internal/utils/httpjson"
	"localfileviewer/internal/utils/websocket"
)

// PresenceHandler keeps one WebSocket open for each viewer tab, and tells the tracker when a tab closes.
type PresenceHandler struct {
	// tracker counts the open tabs.
	tracker *presence.Tracker
	// logger receives the connection events.
	logger *slog.Logger
}

// NewPresenceHandler returns the handler.
//
// @param tracker - the tab counter.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewPresenceHandler(tracker *presence.Tracker, logger *slog.Logger) *PresenceHandler {
	return &PresenceHandler{tracker: tracker, logger: logger}
}

// ServeHTTP upgrades GET /api/presence to a WebSocket and holds it until the tab closes.
//
// @param writer - the response writer.
// @param request - the upgrade request.
// @businessLogic The tab counts as open from the upgrade until the connection ends or a close frame arrives.
// @complexity O(f) time over the life of the tab, O(1) space.
func (handler *PresenceHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	conn, reader, err := websocket.Upgrade(writer, request)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "PresenceHandler.ServeHTTP", err)
		return
	}
	defer conn.Close()
	handler.tracker.Join()
	defer handler.tracker.Leave()
	closeErr := websocket.WaitForClose(conn, reader)
	if closeErr != nil && !errors.Is(closeErr, io.EOF) && !errors.Is(closeErr, io.ErrUnexpectedEOF) {
		handler.logger.Warn("tab connection ended with an error", "error", closeErr)
		return
	}
	handler.logger.Info("tab connection closed", "closeFrame", closeErr == nil)
}
