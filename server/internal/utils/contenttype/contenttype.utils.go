// Package contenttype owns the HTTP content type of raw files.
package contenttype

import (
	"mime"
	"path/filepath"
	"strings"

	"localfileviewer/internal/types"
)

// ContentTypeOf returns the content type for a file name.
//
// @param path - the file path.
// @returns the registered MIME type of the extension, or "application/octet-stream" when none is known.
// @businessLogic Code files with an unknown or wrong system type (for example ".ts", which the system maps
// to MPEG video) are sent as plain text when types.TextContentTypeOverrides names them.
// @complexity O(1) time, O(1) space.
// Logging: none; a pure lookup. The raw handler logs each served file.
func ContentTypeOf(path string) string {
	ext := strings.ToLower(filepath.Ext(path))
	if override, isOverridden := types.TextContentTypeOverrides[ext]; isOverridden {
		return override
	}
	if detected := mime.TypeByExtension(ext); detected != "" {
		return detected
	}
	return "application/octet-stream"
}
