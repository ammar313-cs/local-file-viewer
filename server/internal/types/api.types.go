package types

import "time"

// Entry is one file or folder in a listing or a search result.
type Entry struct {
	// Name is the base name of the file or folder.
	Name string `json:"name"`
	// Path is the absolute path.
	Path string `json:"path"`
	// IsDir is true for a folder.
	IsDir bool `json:"isDir"`
	// Size is the size in bytes. It is 0 for a folder.
	Size int64 `json:"size"`
	// Modified is the last change time.
	Modified time.Time `json:"modified"`
	// Ext is the lower-case extension with its dot, or "" when the name has none.
	Ext string `json:"ext"`
}

// Crumb is one step of the path from the root to the current file.
type Crumb struct {
	// Name is the folder or file name shown in the trail.
	Name string `json:"name"`
	// Path is the absolute path of this step.
	Path string `json:"path"`
}

// FileInfo is the answer of /api/info. The page uses it to choose a renderer and a theme.
type FileInfo struct {
	Entry
	// Root is the allowed folder tree that contains the path.
	Root Root `json:"root"`
	// Crumbs is the trail from the root to the path. The root is the first crumb.
	Crumbs []Crumb `json:"crumbs"`
	// IsText is true when the leading bytes look like text. It is false for folders.
	IsText bool `json:"isText"`
	// Conversion is the target format that the server can make ("pdf", "jpeg", "m4a"), or "".
	Conversion string `json:"conversion,omitempty"`
	// PageURL is the RoutePage address of an HTML file, with its path parts escaped. It is "" for other files.
	PageURL string `json:"pageUrl,omitempty"`
}

// ListResponse is the answer of /api/list.
type ListResponse struct {
	// Path is the folder that was listed.
	Path string `json:"path"`
	// Entries are the folders first, then the files, each sorted by name without case.
	Entries []Entry `json:"entries"`
	// Truncated is true when the folder has more than MaxListEntries entries.
	Truncated bool `json:"truncated"`
	// Skipped counts entries that could not be read (for example, removed during the listing).
	Skipped int `json:"skipped"`
}

// SearchResponse is the answer of /api/search.
type SearchResponse struct {
	// Path is the folder that the search started from.
	Path string `json:"path"`
	// Query is the text that each name must contain, without case.
	Query string `json:"query"`
	// Results are the matching files and folders.
	Results []Entry `json:"results"`
	// Truncated is true when a result, visit or time limit stopped the search.
	Truncated bool `json:"truncated"`
	// Visited counts the folder entries that the search examined.
	Visited int `json:"visited"`
}

// ArchiveEntry is one member of an archive.
type ArchiveEntry struct {
	// Name is the member path inside the archive.
	Name string `json:"name"`
	// Size is the uncompressed size in bytes.
	Size int64 `json:"size"`
	// IsDir is true for a folder member.
	IsDir bool `json:"isDir"`
	// Modified is the member change time stored in the archive.
	Modified time.Time `json:"modified"`
}

// ArchiveResponse is the answer of /api/archive.
type ArchiveResponse struct {
	// Path is the archive file.
	Path string `json:"path"`
	// Format is the archive format that was read.
	Format ArchiveFormat `json:"format"`
	// Entries are the members in archive order.
	Entries []ArchiveEntry `json:"entries"`
	// Truncated is true when the archive has more than MaxArchiveEntries members.
	Truncated bool `json:"truncated"`
}

// RootsResponse is the answer of /api/roots.
type RootsResponse struct {
	// Roots are the folder trees that the viewer serves.
	Roots []Root `json:"roots"`
}

// ClientLogEntry is one log line sent by a viewer page.
type ClientLogEntry struct {
	// Level is "info", "warn" or "error".
	Level string `json:"level"`
	// Message is the log message.
	Message string `json:"message"`
	// Fields are ids, counts and branch names. Pages never send file contents.
	Fields map[string]any `json:"fields"`
}

// OpenRequest asks the server to open a file in its app or to show it in Finder.
type OpenRequest struct {
	// Path is the absolute path of the file or folder.
	Path string `json:"path"`
	// Action is a key of OpenActionArgs.
	Action string `json:"action"`
}

// ErrorResponse is the JSON body of every failed API call.
type ErrorResponse struct {
	// Error is the readable error message.
	Error string `json:"error"`
	// Code is the stable error code from ErrorStatuses.
	Code string `json:"code"`
}
