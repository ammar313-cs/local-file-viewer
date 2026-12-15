package factories

import (
	"encoding/json"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"localfileviewer/internal/types"
)

// infoPageURL asks /api/info for a file, as the viewer page does, and returns its pageUrl field.
func infoPageURL(t *testing.T, path string, serve func(target, fetchSite string) (int, string)) string {
	t.Helper()
	code, body := serve("/api/info?path="+url.QueryEscape(path), "same-origin")
	var info types.FileInfo
	if code != 200 || json.Unmarshal([]byte(body), &info) != nil {
		t.Fatalf("info for %q: got %d %s", path, code, body)
	}
	return info.PageURL
}

func TestPageRouteServesHTMLPagesInASealedFrame(t *testing.T) {
	handler, rootPath, _ := newTestServer(t)
	os.WriteFile(filepath.Join(rootPath, "Report #1.html"), []byte("<script src=app.js></script>"), 0o600)
	os.WriteFile(filepath.Join(rootPath, "app.js"), []byte("window.marker = 1;"), 0o600)
	os.WriteFile(filepath.Join(rootPath, "auth.json"), []byte("{}"), 0o600)
	os.MkdirAll(filepath.Join(rootPath, "sub"), 0o700)
	serve := func(target, fetchSite string) (int, string) {
		response := request(handler, "GET", target, goodHost, fetchSite)
		return response.Code, response.Body.String()
	}
	if got := infoPageURL(t, filepath.Join(rootPath, "notes.md"), serve); got != "" {
		t.Fatalf("a Markdown file got a page address %q", got)
	}
	pageURL := infoPageURL(t, filepath.Join(rootPath, "Report #1.html"), serve)
	if !strings.HasPrefix(pageURL, types.RoutePage) || !strings.HasSuffix(pageURL, "/Report%20%231.html") {
		t.Fatalf("page address %q", pageURL)
	}
	token := strings.SplitN(strings.TrimPrefix(pageURL, types.RoutePage), "/", 2)[0]
	pagePrefix := types.RoutePage + token

	page := request(handler, "GET", pageURL, goodHost, "same-origin")
	if page.Code != 200 || page.Header().Get("Content-Security-Policy") != types.PageContentSecurityPolicy ||
		page.Header().Get("Cross-Origin-Resource-Policy") != "cross-origin" || page.Header().Get("Access-Control-Allow-Origin") != "" ||
		strings.Contains(page.Header().Get("Content-Security-Policy"), "allow-same-origin") {
		t.Fatalf("page: got %d, headers %v", page.Code, page.Header())
	}
	script := request(handler, "GET", pagePrefix+filepath.Join(rootPath, "app.js"), goodHost, "cross-site")
	if script.Code != 200 || script.Body.String() != "window.marker = 1;" || !strings.Contains(script.Header().Get("Content-Type"), "javascript") {
		t.Fatalf("sibling script from the opaque page: got %d %q %q", script.Code, script.Body, script.Header().Get("Content-Type"))
	}

	refusals := map[string]struct {
		target    string
		code      int
		errorCode string
	}{
		"wrong token":    {types.RoutePage + "WRONG" + filepath.Join(rootPath, "app.js"), 403, "page_token"},
		"no token":       {types.RoutePage + strings.TrimPrefix(filepath.Join(rootPath, "app.js"), "/"), 403, "page_token"},
		"login token":    {pagePrefix + filepath.Join(rootPath, "auth.json"), 403, "token_file"},
		"symlink escape": {pagePrefix + filepath.Join(rootPath, "escape.txt"), 403, "outside_roots"},
		"folder":         {pagePrefix + filepath.Join(rootPath, "sub"), 400, "is_directory"},
	}
	for name, refusal := range refusals {
		response := request(handler, "GET", refusal.target, goodHost, "cross-site")
		if response.Code != refusal.code || !strings.Contains(response.Body.String(), refusal.errorCode) {
			t.Fatalf("%s: got %d %s, want %d %s", name, response.Code, response.Body, refusal.code, refusal.errorCode)
		}
	}
	if code := request(handler, "GET", pageURL, "evil.example:47821", "cross-site").Code; code != 403 {
		t.Fatalf("wrong host: got %d", code)
	}
}

func TestOpaquePageCannotUseRawOrTheAPI(t *testing.T) {
	handler, rootPath, _ := newTestServer(t)
	for _, target := range []string{"/raw" + filepath.Join(rootPath, "notes.md"), "/api/roots", "/api/list?path=" + url.QueryEscape(rootPath)} {
		if code := request(handler, "GET", target, goodHost, "cross-site").Code; code != 403 {
			t.Fatalf("%s from a cross-site page: got %d, want 403", target, code)
		}
	}
	if code := request(handler, "POST", "/api/open", goodHost, "cross-site").Code; code != 403 {
		t.Fatalf("POST /api/open from a cross-site page: got %d, want 403", code)
	}
}
