package archive

import (
	"archive/tar"
	"archive/zip"
	"compress/gzip"
	"os"
	"path/filepath"
	"testing"

	"localfileviewer/internal/types"
)

func TestFormatOfPrefersLongestSuffix(t *testing.T) {
	cases := map[string]types.ArchiveFormat{"a.tar.gz": types.ArchiveTarGzip, "b.whl": types.ArchiveZip, "c.tar": types.ArchiveTar}
	for name, want := range cases {
		if got, ok := FormatOf(name); !ok || got != want {
			t.Errorf("%s: got %q %v", name, got, ok)
		}
	}
	if _, ok := FormatOf("notes.md"); ok {
		t.Error("notes.md is not an archive")
	}
}

func TestListZipCutsAtLimit(t *testing.T) {
	path := filepath.Join(t.TempDir(), "x.zip")
	file, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	writer := zip.NewWriter(file)
	for _, name := range []string{"a.txt", "b/", "b/c.txt"} {
		if _, err := writer.Create(name); err != nil {
			t.Fatal(err)
		}
	}
	writer.Close()
	file.Close()
	entries, truncated, err := ListZip(path, 2)
	if err != nil || !truncated || len(entries) != 2 || !entries[1].IsDir {
		t.Fatalf("got %+v %v %v", entries, truncated, err)
	}
}

func TestListTarGzip(t *testing.T) {
	path := filepath.Join(t.TempDir(), "x.tar.gz")
	file, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	compressed := gzip.NewWriter(file)
	writer := tar.NewWriter(compressed)
	body := []byte("hello")
	if err := writer.WriteHeader(&tar.Header{Name: "hello.txt", Mode: 0o600, Size: int64(len(body))}); err != nil {
		t.Fatal(err)
	}
	writer.Write(body)
	writer.Close()
	compressed.Close()
	file.Close()
	entries, truncated, err := ListTarGzip(path, 10)
	if err != nil || truncated || len(entries) != 1 || entries[0].Size != 5 {
		t.Fatalf("got %+v %v %v", entries, truncated, err)
	}
}
