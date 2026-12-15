package pageroute

import (
	"errors"
	"testing"

	"localfileviewer/internal/types"
)

func TestSplitPagePath(t *testing.T) {
	token, path, err := SplitPagePath("/page/abc123/Users/me/a b.html")
	if err != nil || token != "abc123" || path != "/Users/me/a b.html" {
		t.Fatalf("got %q %q %v", token, path, err)
	}
	for _, bad := range []string{"/page/", "/page//Users/me/a.html", "/page/abc123", "/raw/abc123/Users/a.html"} {
		if _, _, err := SplitPagePath(bad); !errors.Is(err, types.ErrPageToken) {
			t.Fatalf("%q: got %v, want ErrPageToken", bad, err)
		}
	}
}

func TestLoggablePathHidesTheToken(t *testing.T) {
	cases := map[string]string{
		"/page/SECRET123/Users/me/a.html": "/page/<token>/Users/me/a.html",
		"/page/SECRET123":                 "/page/<token>",
		"/api/info":                       "/api/info",
		"/raw/Users/me/a.md":              "/raw/Users/me/a.md",
	}
	for input, want := range cases {
		if got := LoggablePath(input); got != want {
			t.Fatalf("%q: got %q, want %q", input, got, want)
		}
	}
}

func TestIsPageTokenValid(t *testing.T) {
	if !IsPageTokenValid("tok", "tok") || IsPageTokenValid("tok", "tak") || IsPageTokenValid("", "") || IsPageTokenValid("to", "tok") {
		t.Fatal("token compare is wrong")
	}
}

func TestIsPagePath(t *testing.T) {
	for path, want := range map[string]bool{"/a/r.html": true, "/a/R.HTM": true, "/a/x.xhtml": true, "/a/n.md": false, "/a/html": false} {
		if IsPagePath(path) != want {
			t.Fatalf("%q: want %v", path, want)
		}
	}
}

func TestPageURLOfEscapesEachPart(t *testing.T) {
	got := PageURLOf("tok", "/Users/me/My Folder/a #1?.html")
	if want := "/page/tok/Users/me/My%20Folder/a%20%231%3F.html"; got != want {
		t.Fatalf("got %q, want %q", got, want)
	}
}
