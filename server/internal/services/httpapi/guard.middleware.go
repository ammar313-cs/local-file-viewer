package httpapi

import (
	"fmt"
	"log/slog"
	"net/http"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/httpjson"
	"localfileviewer/internal/utils/pageroute"
	"localfileviewer/internal/utils/requestguard"
)

// Guard checks every request before a handler runs, and adds the security headers.
//
// Why: the viewer can read the user's files, so only the viewer's own pages may call it.
type Guard struct {
	// port is the viewer port, used in the Host check.
	port int
	// logger receives one warning for each refused request.
	logger *slog.Logger
}

// NewGuard returns a guard for the viewer port.
//
// @param port - the viewer port.
// @param logger - the server logger.
// @returns the guard.
// @complexity O(1) time, O(1) space.
func NewGuard(port int, logger *slog.Logger) *Guard {
	return &Guard{port: port, logger: logger}
}

// Navigation wraps a handler that any page may open, such as the viewer page that an index link opens.
//
// @param next - the handler to protect.
// @returns a handler that refuses a wrong Host header and adds the security headers.
// @businessLogic Index pages are file:// pages, so their links are cross-site. The viewer page holds no
// file data, so a cross-site navigation to it is safe. The page loads data through Trusted routes.
// @complexity O(1) time, O(1) space.
func (guard *Guard) Navigation(next http.Handler) http.Handler {
	return http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		if !requestguard.IsAllowedHost(request.Host, guard.port) {
			guard.Refuse(writer, request, "host")
			return
		}
		guard.AddHeaders(writer)
		next.ServeHTTP(writer, request)
	})
}

// Trusted wraps a handler that only viewer pages may call: the API and the raw file bytes.
//
// @param next - the handler to protect.
// @returns a handler that refuses a wrong Host header or a request that another site started.
// @businessLogic Fetch Metadata (Sec-Fetch-Site) must be "same-origin" or "none".
// @complexity O(1) time, O(1) space.
func (guard *Guard) Trusted(next http.Handler) http.Handler {
	return http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		if !requestguard.IsAllowedHost(request.Host, guard.port) {
			guard.Refuse(writer, request, "host")
			return
		}
		if !requestguard.IsTrustedFetch(request.Header, requestguard.OriginOf(request)) {
			guard.Refuse(writer, request, "fetch-site")
			return
		}
		guard.AddHeaders(writer)
		next.ServeHTTP(writer, request)
	})
}

// AddHeaders sets the headers in types.SecurityHeaders.
//
// @param writer - the response writer.
// @businessLogic Cross-Origin-Resource-Policy stops other sites from embedding raw files as images or media.
// @complexity O(h) time, O(1) space, where h is the number of headers.
func (guard *Guard) AddHeaders(writer http.ResponseWriter) {
	for name, value := range types.SecurityHeaders {
		writer.Header().Set(name, value)
	}
}

// Refuse logs and answers a refused request.
//
// @param writer - the response writer.
// @param request - the refused request.
// @param reason - "host" or "fetch-site".
// @businessLogic A refusal answers 403 with the stable code "forbidden". The logged path has no page token
// (pageroute.LoggablePath), because the token lets a browser load files through RoutePage.
// @complexity O(1) time, O(1) space.
func (guard *Guard) Refuse(writer http.ResponseWriter, request *http.Request, reason string) {
	err := fmt.Errorf("%w: %s check failed for %s %s", types.ErrForbiddenRequest, reason, request.Method,
		pageroute.LoggablePath(request.URL.Path))
	httpjson.ReportError(writer, guard.logger, "Guard."+reason, err)
}
