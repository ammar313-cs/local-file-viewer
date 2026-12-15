package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/httpjson"
)

// ClientLogHandler writes the log lines of the viewer pages into the server log.
//
// Why: the page code must not use the browser console, so its info, warn and error lines go to the
// same log file as the server lines.
type ClientLogHandler struct {
	// logger receives the page lines with source "web".
	logger *slog.Logger
}

// NewClientLogHandler returns the handler.
//
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewClientLogHandler(logger *slog.Logger) *ClientLogHandler {
	return &ClientLogHandler{logger: logger.With("source", "web")}
}

// ServeHTTP answers POST /api/log with a JSON array of types.ClientLogEntry.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic The body is capped at types.MaxLogBatchBytes and types.MaxLogBatchEntries entries.
// An unknown level logs as a warning.
// @complexity O(e) time, O(e) space, where e is the number of entries.
func (handler *ClientLogHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	var entries []types.ClientLogEntry
	decoder := json.NewDecoder(http.MaxBytesReader(writer, request.Body, types.MaxLogBatchBytes))
	if err := decoder.Decode(&entries); err != nil || len(entries) > types.MaxLogBatchEntries {
		httpjson.ReportError(writer, handler.logger, "ClientLogHandler.ServeHTTP",
			fmt.Errorf("%w: log batch is not valid or has more than %d entries: %v", types.ErrBadRequest, types.MaxLogBatchEntries, err))
		return
	}
	for _, entry := range entries {
		level, isKnown := types.ClientLogLevels[entry.Level]
		if !isKnown {
			level = slog.LevelWarn
		}
		handler.logger.Log(context.Background(), level, entry.Message, "fields", entry.Fields, "pageLevel", entry.Level)
	}
	writer.WriteHeader(http.StatusNoContent)
}
