// Package assets owns the front-end files that the web build writes into dist/.
// They are embedded into the viewer program, so the installed program is one file.
package assets

import "embed"

// Files holds dist/index.html and dist/assets/.
//
//go:embed all:dist
var Files embed.FS
