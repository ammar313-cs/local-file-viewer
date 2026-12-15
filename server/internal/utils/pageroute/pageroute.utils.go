// Package pageroute owns the address rules of RoutePage: the page token, the split of a page address and the
// address of an HTML file.
package pageroute

import (
	"crypto/subtle"
	"net/url"
	"path/filepath"
	"strings"

	"localfileviewer/internal/types"
)

// SplitPagePath splits a RoutePage address into its token and the absolute file path.
//
// @param urlPath - the decoded URL path, for example "/page/<token>/Users/me/report.html".
// @returns the token and the file path, which starts with "/". The error wraps types.ErrPageToken when the
// address has no token part or no file path.
// @businessLogic The token is the first path part after RoutePage. The error never holds the token or the path.
// @complexity O(n) time in the path length, O(1) extra space (the results share the input string).
// Logging: none; a pure string split. The page handler logs the refusal through httpjson.ReportError.
func SplitPagePath(urlPath string) (string, string, error) {
	rest, hasPrefix := strings.CutPrefix(urlPath, types.RoutePage)
	slash := strings.IndexByte(rest, '/')
	if !hasPrefix || slash <= 0 {
		return "", "", types.ErrPageToken
	}
	return rest[:slash], rest[slash:], nil
}

// LoggablePath returns a URL path that is safe to log: in a RoutePage path, the token becomes
// types.PageTokenPlaceholder. Other paths come back unchanged.
//
// @param urlPath - the decoded URL path of a request.
// @returns the path without the page token.
// @businessLogic The token lets a browser load files through RoutePage, so it never goes into a log line, also
// when the request is refused (for example for a wrong Host header).
// @complexity O(n) time and space in the path length.
// Logging: none; a pure string build. The guard logs its result.
func LoggablePath(urlPath string) string {
	rest, isPage := strings.CutPrefix(urlPath, types.RoutePage)
	if !isPage {
		return urlPath
	}
	if slash := strings.IndexByte(rest, '/'); slash >= 0 {
		return types.RoutePage + types.PageTokenPlaceholder + rest[slash:]
	}
	return types.RoutePage + types.PageTokenPlaceholder
}

// IsPageTokenValid reports whether a token from a page address is the token of this viewer run.
//
// @param got - the token from the address.
// @param want - the token of this run. An empty token never matches.
// @returns true only when both tokens are equal and not empty.
// @businessLogic The compare takes the same time for every wrong token of the same length, so the time of an
// answer does not show how many characters were correct.
// @complexity O(n) time in the token length, O(1) space.
// Logging: none; a pure compare.
func IsPageTokenValid(got, want string) bool {
	return want != "" && subtle.ConstantTimeCompare([]byte(got), []byte(want)) == 1
}

// IsPagePath reports whether a file gets a page address: its extension is in types.PageExtensions.
//
// @param path - the file path.
// @returns true for ".html", ".htm" and ".xhtml" files in any letter case.
// @complexity O(n) time in the path length for the extension, O(1) space for the lookup.
// Logging: none; a pure lookup.
func IsPagePath(path string) bool {
	_, isPage := types.PageExtensions[strings.ToLower(filepath.Ext(path))]
	return isPage
}

// PageURLOf builds the RoutePage address of a file, with each path part escaped.
//
// @param token - the page token of this run.
// @param resolvedPath - the resolved absolute file path.
// @returns the escaped URL path, for example "/page/<token>/Users/me/a%20b%23c.html". Relative links inside the
// page then resolve to RoutePage addresses with the same token.
// @complexity O(n) time and space in the path length.
// Logging: none; a pure string build. Callers must not log the result, because it holds the token.
func PageURLOf(token, resolvedPath string) string {
	return (&url.URL{Path: types.RoutePage + token + resolvedPath}).EscapedPath()
}
