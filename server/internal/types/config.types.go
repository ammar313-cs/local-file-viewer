// Package types owns every shared type, constant, limit and lookup table of the viewer server.
// It holds no behaviour, so every other package can import it without an import cycle.
package types

import "time"

// Root is one folder tree that the viewer is allowed to serve.
//
// Why: the viewer must never read outside the configured roots.
type Root struct {
	// Key is the short id of the root, used in logs and the UI (for example "desktop" or "documents").
	Key string `json:"key"`
	// Label is the folder name that the UI shows in the breadcrumbs.
	Label string `json:"label"`
	// Path is the absolute path of the folder, with every symlink resolved at startup.
	Path string `json:"path"`
	// Theme is the UI theme for files under this root ("library" or "gold").
	Theme string `json:"theme"`
	// IsIsolated is true for a root whose pages must not show or link any other root.
	//
	// Why: an isolated root is kept separate, so its pages never reference another root or its assets. A
	// non-isolated root may reach every root.
	IsIsolated bool `json:"isIsolated"`
}

// RootSpec describes one default root relative to the home folder.
//
// Why: the home folder is known only at runtime, so the defaults keep a relative path.
type RootSpec struct {
	// Key is copied to Root.Key.
	Key string
	// Label is copied to Root.Label.
	Label string
	// HomeRelativePath is the folder path below the home folder.
	HomeRelativePath string
	// Theme is copied to Root.Theme.
	Theme string
	// IsIsolated is copied to Root.IsIsolated.
	IsIsolated bool
}

// DefaultRoots are the folder trees the viewer serves when no other roots are configured. A missing folder is
// skipped with a warning. Edit this list, or pass your own roots, to serve different folders.
var DefaultRoots = []RootSpec{
	{Key: "desktop", Label: "Desktop", HomeRelativePath: "Desktop", Theme: "library"},
	{Key: "documents", Label: "Documents", HomeRelativePath: "Documents", Theme: "library"},
}

// Config is the complete runtime configuration of one viewer process.
//
// Why: the factory builds every service from this one value, so tests can pass their own folders and timings.
type Config struct {
	// Port is the TCP port on 127.0.0.1. launchd owns the socket in normal use.
	Port int
	// Roots are the folders the viewer may serve. A request outside them is refused.
	Roots []Root
	// CacheDir holds converted files (PDF, JPEG, M4A) and the LibreOffice profile.
	CacheDir string
	// LogPath is the JSON log file of the server and of the browser pages.
	LogPath string
	// ToolPaths maps each converter tool to its program path.
	ToolPaths map[ConverterTool]string
	// OpenPath is the macOS "open" program, used for "Open in app" and "Show in Finder".
	OpenPath string
	// IdleGrace is the wait after the last tab closes before the process exits.
	IdleGrace time.Duration
	// StartupGrace is the wait after start for the first tab before the process exits.
	StartupGrace time.Duration
}
