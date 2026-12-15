package httpapi

import (
	"fmt"
	"log/slog"
	"net/http"

	"localfileviewer/internal/utils/requestguard"
)

// AppHandler serves the viewer page for every /view and / request.
//
// Why: the page is one HTML shell. It reads the path from its own address and loads the data
// through the API.
type AppHandler struct {
	// shell is the embedded index.html.
	shell []byte
	// cspTemplate is the Content-Security-Policy with a %s for the WebSocket origin.
	cspTemplate string
	// logger receives one line per page load.
	logger *slog.Logger
}

// NewAppHandler returns the handler.
//
// @param shell - the HTML page.
// @param cspTemplate - types.AppContentSecurityPolicy.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewAppHandler(shell []byte, cspTemplate string, logger *slog.Logger) *AppHandler {
	return &AppHandler{shell: shell, cspTemplate: cspTemplate, logger: logger}
}

// ServeHTTP answers GET /view and GET / with the viewer page.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic The CSP allows scripts only from the viewer itself, and WebSocket connections only
// back to the viewer.
// @complexity O(len(shell)) time, O(1) space.
func (handler *AppHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	socketOrigin := "ws://" + request.Host
	writer.Header().Set("Content-Security-Policy", fmt.Sprintf(handler.cspTemplate, socketOrigin))
	writer.Header().Set("Content-Type", "text/html; charset=utf-8")
	writer.Header().Set("Cache-Control", "no-cache")
	if _, err := writer.Write(handler.shell); err != nil {
		handler.logger.Warn("viewer page could not be sent", "error", err)
		return
	}
	handler.logger.Info("viewer page served", "route", request.URL.Path, "hasPath", request.URL.Query().Has("path"),
		"origin", requestguard.OriginOf(request))
}
