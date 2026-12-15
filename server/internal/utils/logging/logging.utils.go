// Package logging owns the creation of the server's JSON log file.
package logging

import (
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
)

// NewFileLogger opens the JSON log file and returns a logger that writes to it.
//
// @param path - the log file path.
// @param maxBytes - the size above which the file is emptied before use.
// @returns the logger and the open file. The caller closes the file at exit.
// @throws a wrapped error when the folder or file cannot be created.
// @businessLogic The log is emptied at startup when it is too large, so it never grows without a limit.
// @complexity O(1) time, O(1) space.
// Logging: this function creates the logger, so it reports failures only through its error.
func NewFileLogger(path string, maxBytes int64) (*slog.Logger, *os.File, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, nil, fmt.Errorf("create log folder: %w", err)
	}
	var truncateErr error
	if info, statErr := os.Stat(path); statErr == nil && info.Size() > maxBytes {
		truncateErr = os.Truncate(path, 0)
	}
	if truncateErr != nil {
		return nil, nil, fmt.Errorf("empty large log %q: %w", path, truncateErr)
	}
	file, err := os.OpenFile(path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
	if err != nil {
		return nil, nil, fmt.Errorf("open log %q: %w", path, err)
	}
	return slog.New(slog.NewJSONHandler(file, &slog.HandlerOptions{Level: slog.LevelInfo})), file, nil
}
