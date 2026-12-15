package httpapi

import (
	"io/fs"
	"log/slog"
	"net/http"

	"localfileviewer/internal/types"
)

// AssetsHandler serves the embedded front-end files (scripts, styles, fonts, WebAssembly).
type AssetsHandler struct {
	// files serves the embedded assets folder.
	files http.Handler
	// logger receives a warning for each missing asset.
	logger *slog.Logger
}

// NewAssetsHandler returns the handler.
//
// @param assets - the embedded files, rooted at the assets folder.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewAssetsHandler(assets fs.FS, logger *slog.Logger) *AssetsHandler {
	return &AssetsHandler{files: http.StripPrefix(types.RouteAssets, http.FileServerFS(assets)), logger: logger}
}

// ServeHTTP answers GET /assets/<file>.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic Assets change only with a new build. "no-cache" makes the browser check them on each load.
// The renderers load their libraries only when a file of their type opens, so the tab holds little memory.
// @complexity O(file size) time, O(1) space.
func (handler *AssetsHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	writer.Header().Set("Cache-Control", "no-cache")
	recorder := &StatusRecorder{ResponseWriter: writer, Status: http.StatusOK}
	handler.files.ServeHTTP(recorder, request)
	if recorder.Status >= http.StatusBadRequest {
		handler.logger.Warn("asset request failed", "path", request.URL.Path, "status", recorder.Status)
	}
}

// StatusRecorder keeps the status code that a wrapped handler sends.
type StatusRecorder struct {
	http.ResponseWriter
	// Status is the last status code written.
	Status int
}

// WriteHeader records the status code and sends it.
//
// @param status - the HTTP status code.
// @complexity O(1) time, O(1) space.
func (recorder *StatusRecorder) WriteHeader(status int) {
	recorder.Status = status
	recorder.ResponseWriter.WriteHeader(status)
}
