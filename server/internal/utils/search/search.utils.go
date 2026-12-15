// Package search owns the file name search below one folder.
package search

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"path/filepath"
	"strings"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/listing"
)

// SearchNames finds the files and folders below start whose names contain the query, without case.
//
// @param ctx - the request context with the search deadline.
// @param start - the absolute folder to search, already checked by pathguard.
// @param query - the text to find. The caller has trimmed it and checked its length.
// @returns the matches. Truncated is true when the result, visit or time limit stopped the search.
// @throws a wrapped walk error when the start folder cannot be read.
// @businessLogic Folders in types.SkippedSearchDirs are not entered. Unreadable subfolders are skipped,
// so one locked folder does not stop the search.
// @complexity O(v) time, O(r) space, where v <= types.MaxSearchVisited and r <= types.MaxSearchResults.
// Logging: the search handler logs the counts; this function has no logger.
func SearchNames(ctx context.Context, start, query string) (types.SearchResponse, error) {
	response := types.SearchResponse{Path: start, Query: query, Results: []types.Entry{}}
	needle := strings.ToLower(query)
	walkErr := filepath.WalkDir(start, func(path string, entry fs.DirEntry, err error) error {
		if err != nil {
			return SkipUnreadable(path, start, err)
		}
		response.Visited++
		if ShouldStop(ctx, response) {
			response.Truncated = true
			return fs.SkipAll
		}
		if entry.IsDir() && path != start && types.SkippedSearchDirs[entry.Name()] {
			return fs.SkipDir
		}
		if path == start || !strings.Contains(strings.ToLower(entry.Name()), needle) {
			return nil
		}
		info, infoErr := entry.Info()
		if infoErr != nil {
			return nil
		}
		response.Results = append(response.Results, listing.EntryFromInfo(filepath.Dir(path), info))
		return nil
	})
	if walkErr != nil {
		return response, fmt.Errorf("search %q: %w", start, walkErr)
	}
	return response, nil
}

// ShouldStop reports whether the search has reached a limit.
//
// @param ctx - the request context with the search deadline.
// @param response - the search so far.
// @returns true when the deadline passed, the visit cap was reached or the result cap was reached.
// @businessLogic Every limit stops the search and marks the response as truncated.
// @complexity O(1) time, O(1) space.
// Logging: none; called once per visited entry.
func ShouldStop(ctx context.Context, response types.SearchResponse) bool {
	return ctx.Err() != nil || response.Visited >= types.MaxSearchVisited || len(response.Results) >= types.MaxSearchResults
}

// SkipUnreadable decides what the walk does after an error on one path.
//
// @param path - the path that failed.
// @param start - the search start folder.
// @param err - the error from the walk.
// @returns the error when the start folder itself failed; otherwise fs.SkipDir or nil, so the walk goes on.
// @businessLogic Only a failure of the start folder fails the search.
// @complexity O(1) time, O(1) space.
// Logging: none; the handler logs the final counts.
func SkipUnreadable(path, start string, err error) error {
	if path == start {
		return err
	}
	if errors.Is(err, fs.ErrPermission) {
		return fs.SkipDir
	}
	return nil
}
