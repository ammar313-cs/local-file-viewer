// Package httpjson owns the JSON responses and the error-to-status mapping of the API.
package httpjson

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"

	"localfileviewer/internal/types"
)

// WriteJSON sends a JSON body with a status code and no caching.
//
// @param writer - the response writer.
// @param status - the HTTP status code.
// @param body - the value to encode.
// @throws a wrapped encode error. The status line is already sent at that point.
// @businessLogic API answers describe live files, so the browser must not cache them.
// @complexity O(size of body) time, O(size of body) space.
// Logging: the handler that calls this logs the outcome.
func WriteJSON(writer http.ResponseWriter, status int, body any) error {
	writer.Header().Set("Content-Type", "application/json; charset=utf-8")
	writer.Header().Set("Cache-Control", "no-store")
	writer.WriteHeader(status)
	if err := json.NewEncoder(writer).Encode(body); err != nil {
		return fmt.Errorf("encode json response: %w", err)
	}
	return nil
}

// StatusOf returns the HTTP status and code for an error.
//
// @param err - the error from a handler step.
// @returns the matching entry of types.ErrorStatuses, or types.InternalErrorStatus.
// @businessLogic Sentinel errors may be wrapped, so the match uses errors.Is.
// @complexity O(s) time, O(1) space, where s is the number of sentinel errors.
// Logging: none; a pure lookup.
func StatusOf(err error) types.ErrorStatus {
	for sentinel, status := range types.ErrorStatuses {
		if errors.Is(err, sentinel) {
			return status
		}
	}
	return types.InternalErrorStatus
}

// ReportError logs a failed request step and sends the error to the page.
//
// @param writer - the response writer.
// @param logger - the server logger.
// @param operation - the "Type.Method" name of the failed step.
// @param err - the error.
// @businessLogic A 4xx error is a refused or bad request and logs as a warning. A 5xx error logs as an error.
// @complexity O(s) time, O(1) space.
// Logging: warn for 4xx, error for 5xx, with the operation, status and code.
func ReportError(writer http.ResponseWriter, logger *slog.Logger, operation string, err error) {
	status := StatusOf(err)
	level := slog.LevelWarn
	if status.Status >= http.StatusInternalServerError {
		level = slog.LevelError
	}
	logger.Log(context.Background(), level, operation+" failed", "status", status.Status, "code", status.Code, "error", err)
	if writeErr := WriteError(writer, err); writeErr != nil {
		logger.Warn("error response could not be sent", "operation", operation, "error", writeErr)
	}
}

// WriteError sends an error as a JSON ErrorResponse with its mapped status.
//
// @param writer - the response writer.
// @param err - the error to send.
// @throws a wrapped encode error.
// @businessLogic The page shows the message, and tests the stable code.
// @complexity O(s) time, O(1) space.
// Logging: the handler that calls this logs the error first.
func WriteError(writer http.ResponseWriter, err error) error {
	status := StatusOf(err)
	return WriteJSON(writer, status.Status, types.ErrorResponse{Error: err.Error(), Code: status.Code})
}
