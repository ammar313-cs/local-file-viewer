// Package secretguard owns the refusal of file content that holds login tokens.
package secretguard

import (
	"fmt"
	"path/filepath"
	"strings"

	"localfileviewer/internal/types"
)

// RefuseTokenFile returns an error for a path whose file name is in types.TokenFileNames.
//
// @param path - the resolved absolute path.
// @returns nil when the file may be sent; otherwise an error that wraps types.ErrTokenFile.
// @businessLogic Only the content routes (raw, convert, archive) call this. The info route still answers, so the
// page can show the hidden-file card. The name is compared in lower case, because macOS file names ignore case:
// "AUTH.JSON" opens the same file as "auth.json".
// @complexity O(n) time in the path length for the base name, O(1) space for the lookup.
// Logging: the handler logs the refusal through httpjson.ReportError; this function has no logger.
func RefuseTokenFile(path string) error {
	name := strings.ToLower(filepath.Base(path))
	if _, isToken := types.TokenFileNames[name]; isToken {
		return fmt.Errorf("%w: %q", types.ErrTokenFile, name)
	}
	return nil
}
