package httpapi

import (
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/contenttype"
	"localfileviewer/internal/utils/httpjson"
	"localfileviewer/internal/utils/pageroute"
	"localfileviewer/internal/utils/secretguard"
)

// PageHandler serves an HTML page and the files that it loads, at /page/<token>/<absolute path>.
//
// Why: the user's HTML pages (reports, decks, dashboards) need their scripts. The viewer shows them in a frame
// whose sandbox has no "allow-same-origin", so each page runs at an opaque origin, like a page opened from
// file://. The browser marks the page's own requests as cross-site, so the Trusted guard of /raw would refuse
// them. This route accepts them when the address holds the token of this viewer run. Other sites cannot know
// the token, so they cannot load files through this route.
type PageHandler struct {
	// resolver checks the requested path.
	resolver *PathResolver
	// token is the random page token of this viewer run. It is never logged.
	token string
	// logger receives one line per served, refused or failed request.
	logger *slog.Logger
}

// NewPageHandler returns the handler.
//
// @param resolver - the shared path resolver.
// @param token - the page token of this viewer run.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewPageHandler(resolver *PathResolver, token string, logger *slog.Logger) *PageHandler {
	return &PageHandler{resolver: resolver, token: token, logger: logger}
}

// ServeHTTP answers GET /page/<token>/<absolute path>, with range support.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic
//   - A missing or wrong token gets 403 "page_token". The path must be inside a root; a folder and a
//     login-token file are refused, as on /raw.
//   - Every answer has types.PageContentSecurityPolicy, so even a page opened directly runs at an opaque origin.
//   - Cross-Origin-Resource-Policy is "cross-origin", because the opaque page is not same-origin with the
//     server. No Access-Control-Allow-Origin header is sent, so page scripts cannot read the content of
//     other files: they can only run scripts and show images, styles and media, as from file://.
//
// @complexity O(d) time plus the bytes sent, where d is the path depth. O(1) space.
func (handler *PageHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	token, requested, err := pageroute.SplitPagePath(request.URL.Path)
	if err == nil && !pageroute.IsPageTokenValid(token, handler.token) {
		err = types.ErrPageToken
	}
	var resolved string
	var root types.Root
	var info os.FileInfo
	if err == nil {
		resolved, root, info, err = handler.resolver.ResolvePath(requested)
	}
	if err == nil && info.IsDir() {
		err = fmt.Errorf("%w: %q", types.ErrIsDirectory, resolved)
	}
	if err == nil {
		err = secretguard.RefuseTokenFile(resolved)
	}
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "PageHandler.ServeHTTP", err)
		return
	}
	file, err := os.Open(resolved)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "PageHandler.ServeHTTP", fmt.Errorf("open %q: %w", resolved, err))
		return
	}
	defer file.Close()
	writer.Header().Set("Content-Security-Policy", types.PageContentSecurityPolicy)
	writer.Header().Set(types.HeaderCrossOriginResourcePolicy, types.PageCrossOriginResourcePolicy)
	writer.Header().Set("Cache-Control", "no-cache")
	writer.Header().Set("ETag", fmt.Sprintf(`"%x-%x"`, info.ModTime().UnixNano(), info.Size()))
	writer.Header().Set("Content-Type", contenttype.ContentTypeOf(resolved))
	handler.logger.Info("page file served", "root", root.Key, "ext", strings.ToLower(filepath.Ext(resolved)),
		"bytes", info.Size(), "dest", request.Header.Get("Sec-Fetch-Dest"))
	http.ServeContent(writer, request, info.Name(), info.ModTime(), file)
}
