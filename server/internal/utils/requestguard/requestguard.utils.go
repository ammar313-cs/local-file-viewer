// Package requestguard owns the rules that decide which browser requests the viewer accepts.
package requestguard

import (
	"net"
	"net/http"
	"strconv"
	"strings"

	"localfileviewer/internal/types"
)

// IsAllowedHost reports whether a Host header names this viewer on the loopback address.
//
// Why: a website could point its own domain at 127.0.0.1 (DNS rebinding) and then read local files.
// The browser sends that domain in the Host header, so a strict Host check stops the attack.
//
// @param host - the Host header value, for example "127.0.0.1:47821".
// @param port - the viewer port.
// @returns true only for "127.0.0.1:<port>" or "localhost:<port>".
// @businessLogic Only the loopback names with the exact viewer port are accepted.
// @complexity O(h) time, O(1) space, where h is the number of allowed host names.
// Logging: the guard middleware logs every refusal; this function has no logger.
func IsAllowedHost(host string, port int) bool {
	name, portText, err := net.SplitHostPort(host)
	if err != nil || portText != strconv.Itoa(port) {
		return false
	}
	for _, allowed := range types.AllowedHostNames {
		if strings.EqualFold(name, allowed) {
			return true
		}
	}
	return false
}

// IsTrustedFetch reports whether a request came from a viewer page or from an address the user typed.
//
// Why: another website can make the browser send requests to 127.0.0.1. Fetch Metadata headers name
// the initiator, so the server refuses API and raw requests that another site started.
//
// @param header - the request headers.
// @param origin - the viewer origin, for example "http://127.0.0.1:47821".
// @returns true when Sec-Fetch-Site is "same-origin" or "none"; without that header, true when
// Origin equals the viewer origin or Referer starts with it.
// @businessLogic Browsers without Fetch Metadata fall back to the Origin and Referer headers.
// @complexity O(1) time, O(1) space.
// Logging: the guard middleware logs every refusal; this function has no logger.
func IsTrustedFetch(header http.Header, origin string) bool {
	if site := header.Get(types.HeaderSecFetchSite); site != "" {
		return types.TrustedFetchSites[site]
	}
	if requestOrigin := header.Get("Origin"); requestOrigin != "" {
		return requestOrigin == origin
	}
	return strings.HasPrefix(header.Get("Referer"), origin+"/")
}

// OriginOf returns the viewer origin for a request whose Host header was already accepted.
//
// @param request - the HTTP request.
// @returns "http://" followed by the Host header.
// @businessLogic The viewer only serves plain HTTP on loopback, so the scheme is always "http".
// @complexity O(1) time, O(1) space.
// Logging: none; a pure string join.
func OriginOf(request *http.Request) string {
	return "http://" + request.Host
}
