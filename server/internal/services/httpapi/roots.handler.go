package httpapi

import (
	"log/slog"
	"net/http"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/httpjson"
)

// RootsHandler answers /api/roots with the folders that the viewer serves.
type RootsHandler struct {
	// resolver holds the roots.
	resolver *PathResolver
	// logger receives one line per request.
	logger *slog.Logger
}

// NewRootsHandler returns the handler.
//
// @param resolver - the shared path resolver.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewRootsHandler(resolver *PathResolver, logger *slog.Logger) *RootsHandler {
	return &RootsHandler{resolver: resolver, logger: logger}
}

// ServeHTTP answers GET /api/roots.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic The start page lists these roots when the viewer opens without a path.
// @complexity O(r) time, O(r) space.
func (handler *RootsHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	roots := handler.resolver.Roots()
	if len(roots) == 0 {
		handler.logger.Warn("no root folder is available")
	}
	handler.logger.Info("roots served", "roots", len(roots))
	if err := httpjson.WriteJSON(writer, http.StatusOK, types.RootsResponse{Roots: roots}); err != nil {
		handler.logger.Error("RootsHandler.ServeHTTP failed", "error", err)
	}
}
