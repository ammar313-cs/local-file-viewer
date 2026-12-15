package httpapi

import (
	"fmt"
	"log/slog"
	"net/http"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/archive"
	"localfileviewer/internal/utils/httpjson"
	"localfileviewer/internal/utils/secretguard"
)

// ArchiveHandler answers /api/archive with the member list of a zip, tar or tar.gz file.
type ArchiveHandler struct {
	// resolver checks the archive path.
	resolver *PathResolver
	// listers maps each archive format to its lister.
	listers map[types.ArchiveFormat]types.ArchiveLister
	// logger receives one line per request.
	logger *slog.Logger
}

// NewArchiveHandler returns the handler.
//
// @param resolver - the shared path resolver.
// @param listers - the lister of each archive format.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewArchiveHandler(resolver *PathResolver, listers map[types.ArchiveFormat]types.ArchiveLister, logger *slog.Logger) *ArchiveHandler {
	return &ArchiveHandler{resolver: resolver, listers: listers, logger: logger}
}

// ServeHTTP answers GET /api/archive?path=.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic The file name suffix selects the format. A file that is not a valid archive of that
// format answers types.ErrUnsupportedArchive, and the page shows the hex view instead.
// @complexity O(archive size) time, O(min(m, types.MaxArchiveEntries)) space.
func (handler *ArchiveHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	resolved, root, info, err := handler.resolver.Resolve(request)
	format, isArchive := archive.FormatOf(resolved)
	if err == nil && (info.IsDir() || !isArchive) {
		err = fmt.Errorf("%w: %q", types.ErrUnsupportedArchive, resolved)
	}
	if err == nil {
		err = secretguard.RefuseTokenFile(resolved)
	}
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "ArchiveHandler.ServeHTTP", err)
		return
	}
	entries, truncated, err := handler.listers[format](resolved, types.MaxArchiveEntries)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "ArchiveHandler.ServeHTTP", fmt.Errorf("%w: %v", types.ErrUnsupportedArchive, err))
		return
	}
	if truncated {
		handler.logger.Warn("archive listing cut at the limit", "root", root.Key, "format", format, "entries", len(entries))
	}
	handler.logger.Info("archive listed", "root", root.Key, "format", format, "entries", len(entries))
	response := types.ArchiveResponse{Path: resolved, Format: format, Entries: entries, Truncated: truncated}
	if writeErr := httpjson.WriteJSON(writer, http.StatusOK, response); writeErr != nil {
		handler.logger.Warn("archive response could not be sent", "error", writeErr)
	}
}
