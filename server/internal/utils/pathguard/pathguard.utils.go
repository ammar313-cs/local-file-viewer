// Package pathguard owns the rule that the viewer reads only inside its allowed folders.
// Every handler resolves a requested path here before it touches the disk.
package pathguard

import (
	"errors"
	"fmt"
	"io/fs"
	"path/filepath"
	"strings"

	"localfileviewer/internal/types"
)

// ResolveInsideRoots cleans a requested path, resolves its symlinks and returns it only when it is inside a root.
//
// Why: a symlink or a ".." step could otherwise point a request at any file on the Mac.
//
// @param requested - the absolute path from the request.
// @param roots - the allowed folders. Their paths are already symlink-free.
// @returns the resolved path and the root that contains it.
// @throws types.ErrPathNotAbsolute, types.ErrNotFound, types.ErrOutsideRoots, or a wrapped file system error.
// @businessLogic A path is allowed only when its real location, after all symlinks, is a root or lies below one.
// @complexity O(d + r) time, O(d) space, where d is the path depth and r the number of roots.
// Logging: the calling handler logs the outcome with the request id; this function has no logger.
func ResolveInsideRoots(requested string, roots []types.Root) (string, types.Root, error) {
	if !filepath.IsAbs(requested) {
		return "", types.Root{}, types.ErrPathNotAbsolute
	}
	resolved, err := filepath.EvalSymlinks(filepath.Clean(requested))
	if errors.Is(err, fs.ErrNotExist) {
		return "", types.Root{}, types.ErrNotFound
	}
	if err != nil {
		return "", types.Root{}, fmt.Errorf("resolve symlinks of %q: %w", requested, err)
	}
	root, found := FindRoot(resolved, roots)
	if !found {
		return "", types.Root{}, types.ErrOutsideRoots
	}
	return resolved, root, nil
}

// FindRoot returns the root that contains a resolved path.
//
// @param resolved - an absolute, symlink-free path.
// @param roots - the allowed folders.
// @returns the containing root and true, or an empty root and false when no root contains the path.
// @businessLogic The first root that contains the path wins. Roots do not overlap.
// @complexity O(r) time, O(1) space.
// Logging: none; this runs once per request inside ResolveInsideRoots and its callers log.
func FindRoot(resolved string, roots []types.Root) (types.Root, bool) {
	for _, root := range roots {
		if IsWithin(resolved, root.Path) {
			return root, true
		}
	}
	return types.Root{}, false
}

// IsWithin reports whether a path is a base folder or lies below it.
//
// @param path - an absolute, clean path.
// @param base - an absolute, clean folder path.
// @returns true when path equals base or starts with base and a path separator.
// @businessLogic "/a/bc" is not inside "/a/b", so the test adds the separator before the prefix check.
// @complexity O(len(base)) time, O(1) space.
// Logging: none; a pure comparison.
func IsWithin(path, base string) bool {
	return path == base || strings.HasPrefix(path, base+string(filepath.Separator))
}

// Crumbs builds the trail of folders from the root to a resolved path.
//
// @param resolved - an absolute path inside root.
// @param root - the root that contains the path.
// @returns the root crumb first, then one crumb for each lower step. An empty relative path returns only the root.
// @businessLogic The page shows these crumbs as the breadcrumb trail, and each crumb opens that folder.
// @complexity O(d) time, O(d) space, where d is the depth below the root.
// Logging: none; ResolveInsideRoots already proved the path is inside the root.
func Crumbs(resolved string, root types.Root) []types.Crumb {
	crumbs := []types.Crumb{{Name: root.Label, Path: root.Path}}
	relative := strings.TrimPrefix(strings.TrimPrefix(resolved, root.Path), string(filepath.Separator))
	if relative == "" {
		return crumbs
	}
	current := root.Path
	for _, part := range strings.Split(relative, string(filepath.Separator)) {
		current = filepath.Join(current, part)
		crumbs = append(crumbs, types.Crumb{Name: part, Path: current})
	}
	return crumbs
}

// ResolveRoots turns the default root specs into absolute, symlink-free roots.
//
// @param home - the home folder.
// @param specs - the root specs.
// @returns the roots that exist, and the paths of the specs whose folder is missing.
// @businessLogic A missing folder (for example a root absent on another Mac) is left out, not an error.
// @complexity O(r * d) time, O(r) space.
// Logging: the factory logs each missing root as a warning.
func ResolveRoots(home string, specs []types.RootSpec) ([]types.Root, []string) {
	roots := make([]types.Root, 0, len(specs))
	missing := []string{}
	for _, spec := range specs {
		resolved, err := filepath.EvalSymlinks(filepath.Join(home, spec.HomeRelativePath))
		if err != nil {
			missing = append(missing, filepath.Join(home, spec.HomeRelativePath))
			continue
		}
		roots = append(roots, types.Root{Key: spec.Key, Label: spec.Label, Path: resolved, Theme: spec.Theme, IsIsolated: spec.IsIsolated})
	}
	return roots, missing
}
