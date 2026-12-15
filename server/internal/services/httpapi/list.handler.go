package httpapi

import (
	"fmt"
	"log/slog"
	"net/http"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/httpjson"
	"localfileviewer/internal/utils/listing"
)

// ListHandler answers /api/list with the entries of one folder, for the folder view and the sidebar.
type ListHandler struct {
	// resolver checks the requested path.
	resolver *PathResolver
	// logger receives one line per request.
	logger *slog.Logger
}

// NewListHandler returns the handler.
//
// @param resolver - the shared path resolver.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewListHandler(resolver *PathResolver, logger *slog.Logger) *ListHandler {
	return &ListHandler{resolver: resolver, logger: logger}
}

// ServeHTTP answers GET /api/list?path=.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic At most types.MaxListEntries entries are returned. A cut listing logs a warning.
// @complexity O(n log n) time, O(n) space, where n is the number of entries.
func (handler *ListHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	resolved, root, info, err := handler.resolver.Resolve(request)
	if err == nil && !info.IsDir() {
		err = fmt.Errorf("%w: %q", types.ErrNotDirectory, resolved)
	}
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "ListHandler.ServeHTTP", err)
		return
	}
	response, err := listing.ListDirectory(resolved, types.MaxListEntries)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "ListHandler.ServeHTTP", err)
		return
	}
	if response.Truncated || response.Skipped > 0 {
		handler.logger.Warn("folder listing is partial", "root", root.Key, "entries", len(response.Entries),
			"truncated", response.Truncated, "skipped", response.Skipped)
	}
	handler.logger.Info("folder listed", "root", root.Key, "entries", len(response.Entries))
	if writeErr := httpjson.WriteJSON(writer, http.StatusOK, response); writeErr != nil {
		handler.logger.Warn("list response could not be sent", "error", writeErr)
	}
}
