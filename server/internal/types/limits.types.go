package types

import "time"

// Network and process limits. Each value is a hard cap or a fixed timing of the server.
const (
	// DefaultPort is the loopback port that launchd watches for the viewer.
	DefaultPort = 47821
	// BindAddress is the only address the viewer listens on, so other devices cannot connect.
	BindAddress = "127.0.0.1"
	// LaunchdSocketName is the key under Sockets in the launchd plist.
	LaunchdSocketName = "Listeners"
	// LaunchdLabel is the launchd job label of the viewer.
	LaunchdLabel = "local.file-viewer"
	// IdleGrace is how long the server waits after the last tab closes. A page reload reconnects within it.
	IdleGrace = 10 * time.Second
	// StartupGrace is how long the server waits for the first tab after it starts.
	StartupGrace = 30 * time.Second
	// ShutdownTimeout caps the graceful HTTP shutdown.
	ShutdownTimeout = 5 * time.Second
	// ReadHeaderTimeout caps how long a client may take to send request headers.
	ReadHeaderTimeout = 10 * time.Second
)

// Listing, search and archive limits. They keep memory bounded on very large folders.
const (
	// MaxListEntries caps the entries returned for one folder.
	MaxListEntries = 5000
	// MaxSearchResults caps the matches returned by one search.
	MaxSearchResults = 300
	// MaxSearchVisited caps the folder entries one search may visit.
	MaxSearchVisited = 200000
	// SearchTimeout caps the time of one search.
	SearchTimeout = 4 * time.Second
	// MaxSearchQueryLength caps the search text.
	MaxSearchQueryLength = 200
	// MaxArchiveEntries caps the entries listed from one archive.
	MaxArchiveEntries = 5000
	// SniffBytes is how many leading bytes decide whether a file is text.
	SniffBytes = 8192
	// MaxControlByteRatio is the share of control bytes above which non-UTF-8 data counts as binary.
	MaxControlByteRatio = 0.02
)

// Conversion and cache limits.
const (
	// ConvertTimeout caps one LibreOffice, sips or afconvert run.
	ConvertTimeout = 120 * time.Second
	// CacheMaxAge is the age after which a converted file is deleted at startup.
	CacheMaxAge = 30 * 24 * time.Hour
	// MaxCachePruneEntries caps the cache entries examined at startup.
	MaxCachePruneEntries = 20000
	// MaxToolOutputBytes caps the converter output copied into a log line.
	MaxToolOutputBytes = 2000
	// LibreOfficeProfileDir is the private LibreOffice profile folder inside the cache.
	LibreOfficeProfileDir = "libreoffice-profile"
	// ConversionJobPrefix names the temporary folder of one conversion.
	ConversionJobPrefix = "job-"
)

// Logging and WebSocket limits.
const (
	// LogFileMaxBytes is the log size above which the log file is emptied at startup.
	LogFileMaxBytes = 5 << 20
	// MaxLogBatchBytes caps one browser log upload.
	MaxLogBatchBytes = 64 << 10
	// MaxLogBatchEntries caps the entries in one browser log upload.
	MaxLogBatchEntries = 100
	// MaxOpenRequestBytes caps the body of an "open" request.
	MaxOpenRequestBytes = 8 << 10
	// MaxWebSocketFrameBytes caps one client WebSocket frame. The page sends no data frames.
	MaxWebSocketFrameBytes = 64 << 10
	// MaxWebSocketFrames caps the frames read from one tab connection.
	MaxWebSocketFrames = 1 << 20
	// WebSocketGUID is the fixed RFC 6455 value used to compute Sec-WebSocket-Accept.
	WebSocketGUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
	// WebSocketOpcodeClose is the opcode of a close frame.
	WebSocketOpcodeClose = 0x8
)

// WebSocketCloseFrame is the server close frame with no payload.
var WebSocketCloseFrame = []byte{0x88, 0x00}

// WebSocketExtendedLengthBytes maps the 7-bit payload length marker to the size of the extended length field.
var WebSocketExtendedLengthBytes = map[int64]int{126: 2, 127: 8}

// File system locations below the home folder, and fixed program paths.
const (
	// CacheRelativeDir is the cache folder below the home folder.
	CacheRelativeDir = "Library/Caches/LocalFileViewer"
	// LogRelativePath is the log file below the home folder.
	LogRelativePath = "Library/Logs/LocalFileViewer/viewer.log"
	// SofficePath is the LibreOffice program installed by Homebrew.
	SofficePath = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
	// SipsPath is the macOS image converter.
	SipsPath = "/usr/bin/sips"
	// AfconvertPath is the macOS audio converter.
	AfconvertPath = "/usr/bin/afconvert"
	// OpenPath is the macOS program that opens a file in its app or in Finder.
	OpenPath = "/usr/bin/open"
)

// Listen modes of the server process.
const (
	// ListenModeLaunchd takes the socket from launchd. This is the normal mode.
	ListenModeLaunchd = "launchd"
	// ListenModeDev listens on 127.0.0.1 directly, for development and tests.
	ListenModeDev = "dev"
)
