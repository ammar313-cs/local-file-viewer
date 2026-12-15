// Package listing owns how one folder is read and sorted for the folder view.
package listing

import (
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"localfileviewer/internal/types"
)

// ListDirectory reads one folder and returns its entries, folders first, each group sorted by name.
//
// @param dir - the absolute folder path, already checked by pathguard.
// @param limit - the maximum number of entries to return.
// @returns the listing. Truncated is true when the folder has more entries than limit. Skipped counts
// entries whose details could not be read.
// @throws a wrapped read error when the folder cannot be read.
// @businessLogic Names in types.HiddenNames (for example .DS_Store) never show. Other dot files show,
// because config files such as .env and .gitignore are code.
// @complexity O(n log n) time, O(n) space, where n is the number of entries in the folder.
// Logging: the list handler logs the counts; this function has no logger.
func ListDirectory(dir string, limit int) (types.ListResponse, error) {
	dirEntries, err := os.ReadDir(dir)
	if err != nil {
		return types.ListResponse{}, fmt.Errorf("read folder %q: %w", dir, err)
	}
	response := types.ListResponse{Path: dir, Entries: make([]types.Entry, 0, min(len(dirEntries), limit))}
	for _, dirEntry := range dirEntries {
		if types.HiddenNames[dirEntry.Name()] {
			continue
		}
		info, infoErr := dirEntry.Info()
		if infoErr != nil {
			response.Skipped++
			continue
		}
		response.Entries = append(response.Entries, EntryFromInfo(dir, info))
	}
	sort.SliceStable(response.Entries, func(left, right int) bool {
		return IsListedBefore(response.Entries[left], response.Entries[right])
	})
	response.Truncated = len(response.Entries) > limit
	response.Entries = response.Entries[:min(len(response.Entries), limit)]
	return response, nil
}

// EntryFromInfo builds a listing entry from file details.
//
// @param dir - the folder that contains the entry.
// @param info - the file details.
// @returns the entry with its absolute path and lower-case extension. Folders get size 0.
// @businessLogic A symlink shows as a file. Opening it resolves the link and applies the root check.
// @complexity O(len(name)) time, O(len(name)) space.
// Logging: none; called once per folder entry, and the caller logs the totals.
func EntryFromInfo(dir string, info fs.FileInfo) types.Entry {
	size := info.Size()
	if info.IsDir() {
		size = 0
	}
	return types.Entry{
		Name:     info.Name(),
		Path:     filepath.Join(dir, info.Name()),
		IsDir:    info.IsDir(),
		Size:     size,
		Modified: info.ModTime(),
		Ext:      strings.ToLower(filepath.Ext(info.Name())),
	}
}

// IsListedBefore is the sort order of the folder view.
//
// @param left - one entry.
// @param right - another entry.
// @returns true when left comes before right.
// @businessLogic Folders come before files. Inside each group, names sort without case.
// @complexity O(len(name)) time, O(1) space.
// Logging: none; a pure comparison called by the sort.
func IsListedBefore(left, right types.Entry) bool {
	if left.IsDir != right.IsDir {
		return left.IsDir
	}
	return strings.ToLower(left.Name) < strings.ToLower(right.Name)
}
