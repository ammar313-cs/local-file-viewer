// Package archive owns the listing of zip, tar and tar.gz archives with the Go standard library.
package archive

import (
	"archive/tar"
	"archive/zip"
	"compress/gzip"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"

	"localfileviewer/internal/types"
)

// FormatOf returns the archive format of a file name.
//
// @param name - the file name.
// @returns the format and true, or "" and false when the name has no archive suffix.
// @businessLogic Suffixes are tested longest first, so "x.tar.gz" is tar.gz and not plain gzip.
// @complexity O(s) time, O(1) space, where s is the number of known suffixes.
// Logging: none; the archive handler logs the result.
func FormatOf(name string) (types.ArchiveFormat, bool) {
	lower := strings.ToLower(name)
	for _, suffix := range types.ArchiveSuffixesLongestFirst {
		if strings.HasSuffix(lower, suffix) {
			return types.ArchiveFormatsBySuffix[suffix], true
		}
	}
	return "", false
}

// ListZip lists the members of a zip file.
//
// @param path - the absolute archive path.
// @param limit - the maximum number of members to return.
// @returns the members in archive order, and true when the archive has more than limit members.
// @throws a wrapped error when the file is not a readable zip archive.
// @businessLogic Only the central directory is read. No member is extracted.
// @complexity O(m) time, O(min(m, limit)) space, where m is the number of members.
// Logging: the archive handler logs the counts; this function has no logger.
func ListZip(path string, limit int) ([]types.ArchiveEntry, bool, error) {
	reader, err := zip.OpenReader(path)
	if err != nil {
		return nil, false, fmt.Errorf("open zip %q: %w", path, err)
	}
	defer reader.Close()
	entries := make([]types.ArchiveEntry, 0, min(len(reader.File), limit))
	for _, member := range reader.File[:min(len(reader.File), limit)] {
		entries = append(entries, types.ArchiveEntry{
			Name: member.Name, Size: int64(member.UncompressedSize64), IsDir: member.FileInfo().IsDir(), Modified: member.Modified,
		})
	}
	return entries, len(reader.File) > limit, nil
}

// ListTar lists the members of an uncompressed tar file.
//
// @param path - the absolute archive path.
// @param limit - the maximum number of members to return.
// @returns the members in archive order, and true when there are more than limit members.
// @throws a wrapped error when the file is not a readable tar archive.
// @businessLogic The headers are read in order. Member data is skipped, not stored.
// @complexity O(file size) time, O(min(m, limit)) space.
// Logging: the archive handler logs the counts; this function has no logger.
func ListTar(path string, limit int) ([]types.ArchiveEntry, bool, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, false, fmt.Errorf("open tar %q: %w", path, err)
	}
	defer file.Close()
	return CollectTarEntries(file, limit)
}

// ListTarGzip lists the members of a gzip-compressed tar file.
//
// @param path - the absolute archive path.
// @param limit - the maximum number of members to return.
// @returns the members in archive order, and true when there are more than limit members.
// @throws a wrapped error when the file is not gzip data or the data inside is not tar.
// @businessLogic A plain ".gz" file that is not a tar fails here, and the page falls back to the hex view.
// @complexity O(file size) time, O(min(m, limit)) space.
// Logging: the archive handler logs the counts; this function has no logger.
func ListTarGzip(path string, limit int) ([]types.ArchiveEntry, bool, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, false, fmt.Errorf("open tar.gz %q: %w", path, err)
	}
	defer file.Close()
	decompressed, err := gzip.NewReader(file)
	if err != nil {
		return nil, false, fmt.Errorf("read gzip %q: %w", path, err)
	}
	defer decompressed.Close()
	return CollectTarEntries(decompressed, limit)
}

// CollectTarEntries reads tar headers from a stream.
//
// @param source - the tar data.
// @param limit - the maximum number of members to return.
// @returns the members, and true when a member exists after the limit.
// @throws a wrapped error when a header cannot be read.
// @businessLogic The loop stops at the end of the archive or one member after the limit.
// @complexity O(data size) time, O(min(m, limit)) space.
// Logging: none; ListTar and ListTarGzip callers log.
func CollectTarEntries(source io.Reader, limit int) ([]types.ArchiveEntry, bool, error) {
	reader := tar.NewReader(source)
	entries := make([]types.ArchiveEntry, 0)
	for count := 0; count <= limit; count++ {
		header, err := reader.Next()
		if errors.Is(err, io.EOF) {
			return entries, false, nil
		}
		if err != nil {
			return nil, false, fmt.Errorf("read tar header %d: %w", count, err)
		}
		if count == limit {
			return entries, true, nil
		}
		entries = append(entries, types.ArchiveEntry{
			Name: header.Name, Size: header.Size, IsDir: header.Typeflag == tar.TypeDir, Modified: header.ModTime,
		})
	}
	return entries, true, nil
}
