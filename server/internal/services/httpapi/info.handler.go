package httpapi

import (
	"fmt"
	"log/slog"
	"net/http"
	"path/filepath"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/httpjson"
	"localfileviewer/internal/utils/listing"
	"localfileviewer/internal/utils/pageroute"
	"localfileviewer/internal/utils/pathguard"
	"localfileviewer/internal/utils/sniff"
)

// InfoHandler answers /api/info with the details that the page needs to choose a renderer.
type InfoHandler struct {
	// resolver checks the requested path.
	resolver *PathResolver
	// pageToken is the page token of this viewer run, used in the page address of HTML files. It is never logged.
	pageToken string
	// logger receives one line per request.
	logger *slog.Logger
}

// NewInfoHandler returns the handler.
//
// @param resolver - the shared path resolver.
// @param pageToken - the page token of this viewer run.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewInfoHandler(resolver *PathResolver, pageToken string, logger *slog.Logger) *InfoHandler {
	return &InfoHandler{resolver: resolver, pageToken: pageToken, logger: logger}
}

// ServeHTTP answers GET /api/info?path=.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic For a file, the first types.SniffBytes bytes decide IsText. Folders have IsText false.
// Conversion names the target format when the server can convert the file type. An HTML file gets PageURL, its
// RoutePage address, so the page can run its scripts in a sealed frame.
// @complexity O(d + types.SniffBytes) time, O(types.SniffBytes) space.
func (handler *InfoHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	resolved, root, info, err := handler.resolver.Resolve(request)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "InfoHandler.ServeHTTP", err)
		return
	}
	response := types.FileInfo{
		Entry:  listing.EntryFromInfo(filepath.Dir(resolved), info),
		Root:   root,
		Crumbs: pathguard.Crumbs(resolved, root),
	}
	response.IsText, err = sniff.IsTextFile(resolved, info)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "InfoHandler.ServeHTTP", fmt.Errorf("read head: %w", err))
		return
	}
	if !info.IsDir() {
		response.Conversion = types.ConversionsByExtension[response.Ext].Target
	}
	if !info.IsDir() && pageroute.IsPagePath(resolved) {
		response.PageURL = pageroute.PageURLOf(handler.pageToken, resolved)
	}
	handler.logger.Info("info served", "root", root.Key, "isDir", info.IsDir(), "ext", response.Ext, "isText", response.IsText,
		"conversion", response.Conversion, "bytes", response.Size, "hasPageURL", response.PageURL != "")
	if writeErr := httpjson.WriteJSON(writer, http.StatusOK, response); writeErr != nil {
		handler.logger.Warn("info response could not be sent", "error", writeErr)
	}
}
