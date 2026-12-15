package httpapi

import (
	"log/slog"
	"net/http"

	"localfileviewer/internal/services/presence"
)

// HealthHandler answers /healthz. The installer calls it to prove that launchd starts the viewer.
type HealthHandler struct {
	// tracker reports the open tab count.
	tracker *presence.Tracker
	// logger receives one line per check.
	logger *slog.Logger
}

// NewHealthHandler returns the handler.
//
// @param tracker - the tab counter.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewHealthHandler(tracker *presence.Tracker, logger *slog.Logger) *HealthHandler {
	return &HealthHandler{tracker: tracker, logger: logger}
}

// ServeHTTP answers GET /healthz with "ok".
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic A health check is not a tab, so it does not keep the server running.
// @complexity O(1) time, O(1) space.
func (handler *HealthHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	snapshot := handler.tracker.Snapshot()
	writer.Header().Set("Content-Type", "text/plain; charset=utf-8")
	if snapshot.Stopping {
		handler.logger.Warn("health check while stopping")
	}
	if _, err := writer.Write([]byte("ok\n")); err != nil {
		handler.logger.Error("HealthHandler.ServeHTTP failed", "error", err)
		return
	}
	handler.logger.Info("health check", "tabs", snapshot.Tabs)
}
