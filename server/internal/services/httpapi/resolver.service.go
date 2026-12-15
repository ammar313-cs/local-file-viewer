// Package httpapi owns the HTTP handlers of the viewer and the guard in front of them.
package httpapi

import (
	"fmt"
	"net/http"
	"os"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/pathguard"
)

// PathResolver turns the "path" query parameter into a checked path inside a root.
//
// Why: every handler needs the same checks, and one place keeps them the same.
type PathResolver struct {
	// roots are the allowed folders.
	roots []types.Root
}

// NewPathResolver returns a resolver for the allowed folders.
//
// @param roots - the allowed folders, with symlink-free paths.
// @returns the resolver.
// @complexity O(1) time, O(1) space.
func NewPathResolver(roots []types.Root) *PathResolver {
	return &PathResolver{roots: roots}
}

// Resolve reads the path parameter, checks it, and returns the resolved path, its root and its details.
//
// @param request - the HTTP request with ?path=.
// @returns the resolved path, the root that contains it, and its file details.
// @throws types.ErrBadRequest when the parameter is missing; the errors of pathguard.ResolveInsideRoots;
// or a wrapped stat error.
// @businessLogic Every API call that names a file goes through this check before it reads the disk.
// @complexity O(d + r) time, O(d) space.
func (resolver *PathResolver) Resolve(request *http.Request) (string, types.Root, os.FileInfo, error) {
	requested := request.URL.Query().Get(types.ParamPath)
	if requested == "" {
		return "", types.Root{}, nil, fmt.Errorf("%w: missing %q parameter", types.ErrBadRequest, types.ParamPath)
	}
	return resolver.ResolvePath(requested)
}

// ResolvePath checks an absolute path and returns it resolved, with its root and details.
//
// @param requested - the absolute path.
// @returns the resolved path, its root and its details.
// @throws the errors of pathguard.ResolveInsideRoots, or a wrapped stat error.
// @businessLogic The same check as Resolve, for paths that come from the URL path or a JSON body.
// @complexity O(d + r) time, O(d) space.
func (resolver *PathResolver) ResolvePath(requested string) (string, types.Root, os.FileInfo, error) {
	resolved, root, err := pathguard.ResolveInsideRoots(requested, resolver.roots)
	if err != nil {
		return "", types.Root{}, nil, err
	}
	info, err := os.Stat(resolved)
	if err != nil {
		return "", types.Root{}, nil, fmt.Errorf("%w: stat %q: %v", types.ErrNotFound, resolved, err)
	}
	return resolved, root, info, nil
}

// Roots returns the allowed folders.
//
// @returns the roots, in the order of types.DefaultRoots.
// @complexity O(1) time, O(1) space.
func (resolver *PathResolver) Roots() []types.Root {
	return resolver.roots
}
