package httpapi

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/httpjson"
	"localfileviewer/internal/utils/search"
)

// SearchHandler answers /api/search with the names below a folder that contain the search text.
type SearchHandler struct {
	// resolver checks the start folder.
	resolver *PathResolver
	// logger receives one line per request.
	logger *slog.Logger
}

// NewSearchHandler returns the handler.
//
// @param resolver - the shared path resolver.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewSearchHandler(resolver *PathResolver, logger *slog.Logger) *SearchHandler {
	return &SearchHandler{resolver: resolver, logger: logger}
}

// ServeHTTP answers GET /api/search?path=&q=.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic The text must have 1 to types.MaxSearchQueryLength characters. The search stops at
// types.SearchTimeout, types.MaxSearchVisited entries or types.MaxSearchResults matches.
// @complexity O(v) time, O(r) space; see search.SearchNames.
func (handler *SearchHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	query := strings.TrimSpace(request.URL.Query().Get(types.ParamQuery))
	resolved, root, info, err := handler.resolver.Resolve(request)
	if err == nil && (query == "" || len(query) > types.MaxSearchQueryLength || !info.IsDir()) {
		err = fmt.Errorf("%w: search needs a folder and 1 to %d characters", types.ErrBadRequest, types.MaxSearchQueryLength)
	}
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "SearchHandler.ServeHTTP", err)
		return
	}
	ctx, cancel := context.WithTimeout(request.Context(), types.SearchTimeout)
	defer cancel()
	started := time.Now()
	response, err := search.SearchNames(ctx, resolved, query)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "SearchHandler.ServeHTTP", err)
		return
	}
	if response.Truncated {
		handler.logger.Warn("search stopped at a limit", "root", root.Key, "visited", response.Visited, "results", len(response.Results))
	}
	handler.logger.Info("search finished", "root", root.Key, "queryLength", len(query), "visited", response.Visited,
		"results", len(response.Results), "ms", time.Since(started).Milliseconds())
	if writeErr := httpjson.WriteJSON(writer, http.StatusOK, response); writeErr != nil {
		handler.logger.Warn("search response could not be sent", "error", writeErr)
	}
}
