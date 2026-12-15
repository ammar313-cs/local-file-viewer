package pathguard

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"localfileviewer/internal/types"
)

// newRoot creates a temporary root with one file and returns the root and the folder outside it.
func newRoot(t *testing.T) (types.Root, string) {
	t.Helper()
	base, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	rootPath := filepath.Join(base, "root")
	outside := filepath.Join(base, "outside")
	for _, dir := range []string{filepath.Join(rootPath, "sub"), outside} {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			t.Fatal(err)
		}
	}
	for _, file := range []string{filepath.Join(rootPath, "sub", "a.md"), filepath.Join(outside, "secret.txt")} {
		if err := os.WriteFile(file, []byte("x"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	return types.Root{Key: "test", Label: "Root", Path: rootPath, Theme: "library"}, outside
}

func TestResolveInsideRootsAcceptsFileInsideRoot(t *testing.T) {
	root, _ := newRoot(t)
	resolved, found, err := ResolveInsideRoots(filepath.Join(root.Path, "sub", "a.md"), []types.Root{root})
	if err != nil || found.Key != "test" || resolved != filepath.Join(root.Path, "sub", "a.md") {
		t.Fatalf("got %q %q %v", resolved, found.Key, err)
	}
}

func TestResolveInsideRootsRefusesDotDotEscape(t *testing.T) {
	root, _ := newRoot(t)
	_, _, err := ResolveInsideRoots(filepath.Join(root.Path, "..", "outside", "secret.txt"), []types.Root{root})
	if !errors.Is(err, types.ErrOutsideRoots) {
		t.Fatalf("want ErrOutsideRoots, got %v", err)
	}
}

func TestResolveInsideRootsRefusesSymlinkEscape(t *testing.T) {
	root, outside := newRoot(t)
	link := filepath.Join(root.Path, "link-to-secret")
	if err := os.Symlink(filepath.Join(outside, "secret.txt"), link); err != nil {
		t.Fatal(err)
	}
	_, _, err := ResolveInsideRoots(link, []types.Root{root})
	if !errors.Is(err, types.ErrOutsideRoots) {
		t.Fatalf("want ErrOutsideRoots, got %v", err)
	}
}

func TestResolveInsideRootsRefusesRelativeAndMissing(t *testing.T) {
	root, _ := newRoot(t)
	if _, _, err := ResolveInsideRoots("sub/a.md", []types.Root{root}); !errors.Is(err, types.ErrPathNotAbsolute) {
		t.Fatalf("want ErrPathNotAbsolute, got %v", err)
	}
	if _, _, err := ResolveInsideRoots(filepath.Join(root.Path, "nope.md"), []types.Root{root}); !errors.Is(err, types.ErrNotFound) {
		t.Fatalf("want ErrNotFound, got %v", err)
	}
}

func TestIsWithinNeedsSeparator(t *testing.T) {
	if IsWithin("/a/bc", "/a/b") {
		t.Fatal("/a/bc must not be inside /a/b")
	}
	if !IsWithin("/a/b", "/a/b") || !IsWithin("/a/b/c", "/a/b") {
		t.Fatal("the base and its children must be inside")
	}
}

func TestCrumbsStartAtRoot(t *testing.T) {
	root := types.Root{Label: "Root", Path: "/r"}
	crumbs := Crumbs("/r/x/y.md", root)
	if len(crumbs) != 3 || crumbs[0].Name != "Root" || crumbs[2].Path != "/r/x/y.md" {
		t.Fatalf("got %+v", crumbs)
	}
	if got := Crumbs("/r", root); len(got) != 1 {
		t.Fatalf("root alone: got %+v", got)
	}
}

// TestResolveRootsKeepsIsolation checks that an isolated spec stays isolated, a normal spec does not, and a
// missing folder is reported, not resolved.
func TestResolveRootsKeepsIsolation(t *testing.T) {
	home := t.TempDir()
	for _, folder := range []string{"Desktop", "Private"} {
		if err := os.MkdirAll(filepath.Join(home, folder), 0o700); err != nil {
			t.Fatal(err)
		}
	}
	specs := []types.RootSpec{
		{Key: "desktop", Label: "Desktop", HomeRelativePath: "Desktop", Theme: "library"},
		{Key: "private", Label: "Private", HomeRelativePath: "Private", Theme: "library", IsIsolated: true},
		{Key: "absent", Label: "Absent", HomeRelativePath: "Documents/Absent Folder", Theme: "library"},
	}
	roots, missing := ResolveRoots(home, specs)
	isolation := map[string]bool{}
	for _, root := range roots {
		isolation[root.Key] = root.IsIsolated
	}
	if len(roots) != 2 || !isolation["private"] || isolation["desktop"] {
		t.Fatalf("roots %+v: want desktop (not isolated) and private (isolated)", roots)
	}
	if len(missing) != 1 {
		t.Fatalf("missing %v: want the one absent folder", missing)
	}
}
