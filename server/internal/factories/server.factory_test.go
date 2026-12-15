package factories

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"localfileviewer/internal/types"
)

// newTestServer builds the real server over a temporary root with one Markdown file and one outside file.
func newTestServer(t *testing.T) (http.Handler, string, string) {
	t.Helper()
	base, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	rootPath := filepath.Join(base, "root")
	os.MkdirAll(rootPath, 0o700)
	os.WriteFile(filepath.Join(rootPath, "notes.md"), []byte("# Hi\n"), 0o600)
	os.WriteFile(filepath.Join(base, "secret.txt"), []byte("secret"), 0o600)
	os.Symlink(filepath.Join(base, "secret.txt"), filepath.Join(rootPath, "escape.txt"))
	config := BuildConfig(base, []types.Root{{Key: "test", Label: "Root", Path: rootPath, Theme: "gold"}})
	config.IdleGrace, config.StartupGrace = time.Hour, time.Hour
	assets := fstest.MapFS{"main.js": {Data: []byte("export {}")}}
	server, _ := BuildServer(config, []byte("<!doctype html>"), assets, slog.New(slog.NewTextHandler(io.Discard, nil)))
	return server.Handler, rootPath, base
}

// request sends one request with the given host and Sec-Fetch-Site header.
func request(handler http.Handler, method, target, host, fetchSite string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, target, nil)
	req.Host = host
	if fetchSite != "" {
		req.Header.Set("Sec-Fetch-Site", fetchSite)
	}
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, req)
	return recorder
}

const goodHost = "127.0.0.1:47821"

func TestInfoServesFileInsideRoot(t *testing.T) {
	handler, rootPath, _ := newTestServer(t)
	response := request(handler, "GET", "/api/info?path="+url.QueryEscape(filepath.Join(rootPath, "notes.md")), goodHost, "same-origin")
	var info types.FileInfo
	if response.Code != 200 || json.Unmarshal(response.Body.Bytes(), &info) != nil || !info.IsText || info.Root.Theme != "gold" {
		t.Fatalf("got %d %s", response.Code, response.Body)
	}
}

func TestGuardRefusesWrongHostAndCrossSite(t *testing.T) {
	handler, rootPath, _ := newTestServer(t)
	target := "/api/info?path=" + url.QueryEscape(filepath.Join(rootPath, "notes.md"))
	if code := request(handler, "GET", target, "evil.example:47821", "same-origin").Code; code != 403 {
		t.Fatalf("wrong host: got %d", code)
	}
	if code := request(handler, "GET", target, goodHost, "cross-site").Code; code != 403 {
		t.Fatalf("cross-site fetch: got %d", code)
	}
}

func TestViewPageAllowsCrossSiteNavigation(t *testing.T) {
	handler, rootPath, _ := newTestServer(t)
	response := request(handler, "GET", "/view?path="+url.QueryEscape(rootPath), goodHost, "cross-site")
	if response.Code != 200 || !strings.Contains(response.Header().Get("Content-Security-Policy"), "ws://"+goodHost) {
		t.Fatalf("got %d, CSP %q", response.Code, response.Header().Get("Content-Security-Policy"))
	}
}

func TestRawServesFileWithSandboxAndRefusesSymlinkEscape(t *testing.T) {
	handler, rootPath, _ := newTestServer(t)
	response := request(handler, "GET", "/raw"+filepath.Join(rootPath, "notes.md"), goodHost, "same-origin")
	if response.Code != 200 || response.Body.String() != "# Hi\n" || !strings.Contains(response.Header().Get("Content-Security-Policy"), "sandbox") {
		t.Fatalf("got %d %q", response.Code, response.Body)
	}
	if code := request(handler, "GET", "/raw"+filepath.Join(rootPath, "escape.txt"), goodHost, "same-origin").Code; code != 403 {
		t.Fatalf("symlink escape: got %d", code)
	}
}

func TestListAndSearch(t *testing.T) {
	handler, rootPath, _ := newTestServer(t)
	list := request(handler, "GET", "/api/list?path="+url.QueryEscape(rootPath), goodHost, "same-origin")
	if list.Code != 200 || !strings.Contains(list.Body.String(), "notes.md") {
		t.Fatalf("list: got %d %s", list.Code, list.Body)
	}
	found := request(handler, "GET", "/api/search?q=NOTE&path="+url.QueryEscape(rootPath), goodHost, "same-origin")
	if found.Code != 200 || !strings.Contains(found.Body.String(), "notes.md") {
		t.Fatalf("search: got %d %s", found.Code, found.Body)
	}
}
