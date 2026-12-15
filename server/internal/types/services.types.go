package types

import (
	"net/http"
	"time"
)

// ConversionJob is one running conversion that several requests may wait for.
type ConversionJob struct {
	// Done is closed when the conversion ends.
	Done chan struct{}
	// Output is the cached output path. It is set before Done is closed.
	Output string
	// Err is the conversion error, or nil. It is set before Done is closed.
	Err error
}

// ArgBuilder builds the argument list of one converter program.
// The parameters are the source path, the job folder, the target format and the LibreOffice profile folder.
type ArgBuilder func(source, jobDir, target, profileDir string) []string

// ArchiveLister lists the members of one archive format.
// It returns the members, whether the list was cut at the limit, and an error.
type ArchiveLister func(path string, limit int) ([]ArchiveEntry, bool, error)

// Route is one entry of the server routing table.
type Route struct {
	// Pattern is the net/http ServeMux pattern.
	Pattern string
	// Handler serves the route.
	Handler http.Handler
}

// PresenceSnapshot is the state of the tab counter, for logs and tests.
type PresenceSnapshot struct {
	// Tabs is the number of open tabs.
	Tabs int
	// Stopping is true after the idle timer fired with no open tab.
	Stopping bool
	// Since is when the counter last changed.
	Since time.Time
}
