package httpapi

import (
	"fmt"
	"log/slog"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/contenttype"
	"localfileviewer/internal/utils/httpjson"
	"localfileviewer/internal/utils/secretguard"
)

// RawHandler serves the bytes of a file at /raw/<absolute path>.
//
// Why: the path is part of the URL path, so the relative links inside an HTML file (CSS, images)
// resolve to their neighbour files through the same handler.
type RawHandler struct {
	// resolver checks the requested path.
	resolver *PathResolver
	// logger receives one line per refused or failed request.
	logger *slog.Logger
}

// NewRawHandler returns the handler.
//
// @param resolver - the shared path resolver.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewRawHandler(resolver *PathResolver, logger *slog.Logger) *RawHandler {
	return &RawHandler{resolver: resolver, logger: logger}
}

// ServeHTTP answers GET /raw/<absolute path>, with range support.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic Every raw answer has the sandbox CSP, so an HTML file never runs scripts with the
// viewer's rights. "?download=1" sends the file as an attachment.
// @complexity O(d) time plus the bytes sent. O(1) space.
func (handler *RawHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	requested := "/" + strings.TrimPrefix(request.URL.Path, types.RouteRaw)
	resolved, root, info, err := handler.resolver.ResolvePath(requested)
	if err == nil && info.IsDir() {
		err = fmt.Errorf("%w: %q", types.ErrIsDirectory, resolved)
	}
	if err == nil {
		err = secretguard.RefuseTokenFile(resolved)
	}
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "RawHandler.ServeHTTP", err)
		return
	}
	file, err := os.Open(resolved)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "RawHandler.ServeHTTP", fmt.Errorf("open %q: %w", resolved, err))
		return
	}
	defer file.Close()
	writer.Header().Set("Content-Security-Policy", types.RawContentSecurityPolicy)
	writer.Header().Set("Cache-Control", "no-cache")
	// HTTP dates have one-second precision. Revalidate same-second edits with the file metadata.
	writer.Header().Set("ETag", fmt.Sprintf(`"%x-%x"`, info.ModTime().UnixNano(), info.Size()))
	writer.Header().Set("Content-Type", contenttype.ContentTypeOf(resolved))
	if request.URL.Query().Get(types.ParamDownload) == "1" {
		writer.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": info.Name()}))
	}
	handler.logger.Info("raw file served", "root", root.Key, "ext", strings.ToLower(filepath.Ext(resolved)), "bytes", info.Size(),
		"range", request.Header.Get("Range") != "")
	http.ServeContent(writer, request, info.Name(), info.ModTime(), file)
}
