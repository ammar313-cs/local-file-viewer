// Package convert owns the pure parts of file conversion: cache names and converter arguments.
package convert

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"localfileviewer/internal/types"
)

// CacheKey names the cached copy of one version of one file.
//
// @param path - the absolute source path.
// @param size - the source size in bytes.
// @param modified - the source change time.
// @param target - the output format.
// @returns a 64-character hex SHA-256 of the four values.
// @businessLogic A change to the file changes its size or time, so the old cached copy is not used.
// @complexity O(len(path)) time, O(len(path)) space.
// Logging: none; a pure computation.
func CacheKey(path string, size int64, modified time.Time, target string) string {
	digest := sha256.Sum256([]byte(path + "|" + strconv.FormatInt(size, 10) + "|" +
		strconv.FormatInt(modified.UnixNano(), 10) + "|" + target))
	return hex.EncodeToString(digest[:])
}

// OutputName is the file name that LibreOffice gives its output.
//
// @param source - the source path.
// @param target - the output format.
// @returns the base name with the extension replaced by target.
// @businessLogic "Deck.final.pptx" becomes "Deck.final.pdf". LibreOffice uses the same rule.
// @complexity O(len(source)) time, O(len(source)) space.
// Logging: none; a pure computation.
func OutputName(source, target string) string {
	base := filepath.Base(source)
	return strings.TrimSuffix(base, filepath.Ext(base)) + "." + target
}

// LibreOfficeArgs builds the soffice arguments for a headless conversion.
//
// @param source - the source path.
// @param jobDir - the temporary output folder.
// @param target - the output format ("pdf").
// @param profileDir - the private LibreOffice profile folder.
// @returns the argument list, without the program path.
// @businessLogic A private profile lets the conversion run while the user has LibreOffice open.
// @complexity O(1) time, O(1) space.
// Logging: none; the converter logs the run.
func LibreOfficeArgs(source, jobDir, target, profileDir string) []string {
	profile := (&url.URL{Scheme: "file", Path: profileDir}).String()
	return []string{"--headless", "--norestore", "--nologo", "--nolockcheck", "--nodefault",
		"-env:UserInstallation=" + profile, "--convert-to", target, "--outdir", jobDir, source}
}

// SipsArgs builds the sips arguments for an image conversion.
//
// @param source - the source image.
// @param jobDir - the temporary output folder.
// @param target - the output format ("jpeg").
// @param profileDir - unused; it keeps one argument list for every tool.
// @returns the argument list, without the program path.
// @businessLogic sips is part of macOS, so HEIC and TIFF need no extra install.
// @complexity O(1) time, O(1) space.
// Logging: none; the converter logs the run.
func SipsArgs(source, jobDir, target, profileDir string) []string {
	return []string{"-s", "format", target, source, "--out", filepath.Join(jobDir, OutputName(source, target))}
}

// AfconvertArgs builds the afconvert arguments for an audio conversion to AAC in an M4A file.
//
// @param source - the source audio file.
// @param jobDir - the temporary output folder.
// @param target - the output extension ("m4a").
// @param profileDir - unused; it keeps one argument list for every tool.
// @returns the argument list, without the program path.
// @businessLogic afconvert is part of macOS, so AIFF needs no extra install.
// @complexity O(1) time, O(1) space.
// Logging: none; the converter logs the run.
func AfconvertArgs(source, jobDir, target, profileDir string) []string {
	return []string{"-f", "m4af", "-d", "aac", source, filepath.Join(jobDir, OutputName(source, target))}
}

// PruneCache deletes cached files older than maxAge.
//
// @param cacheDir - the cache folder.
// @param maxAge - the age limit.
// @param now - the current time.
// @returns the number of files removed.
// @throws a wrapped read error when the cache folder exists but cannot be read.
// @businessLogic Only regular files at the top level are removed. The LibreOffice profile stays.
// At most types.MaxCachePruneEntries entries are examined.
// @complexity O(min(n, cap)) time, O(n) space.
// Logging: the factory logs the count.
func PruneCache(cacheDir string, maxAge time.Duration, now time.Time) (int, error) {
	entries, err := os.ReadDir(cacheDir)
	if errors.Is(err, fs.ErrNotExist) {
		return 0, nil
	}
	if err != nil {
		return 0, fmt.Errorf("read cache %q: %w", cacheDir, err)
	}
	removed := 0
	for _, entry := range entries[:min(len(entries), types.MaxCachePruneEntries)] {
		info, infoErr := entry.Info()
		if infoErr != nil || !info.Mode().IsRegular() || now.Sub(info.ModTime()) < maxAge {
			continue
		}
		if os.Remove(filepath.Join(cacheDir, entry.Name())) == nil {
			removed++
		}
	}
	return removed, nil
}
