package types

// Routes of the viewer server.
const (
	// RouteRoot shows the list of roots.
	RouteRoot = "/"
	// RouteView serves the viewer page for a file or folder (?path=).
	RouteView = "/view"
	// RouteAssets serves the embedded front-end files.
	RouteAssets = "/assets/"
	// RouteRaw serves file bytes by absolute path, so relative links inside HTML files resolve.
	RouteRaw = "/raw/"
	// RoutePage serves an HTML page and the files it loads, at /page/<token>/<absolute path>. The page runs its
	// scripts in a sealed frame: an opaque origin that cannot call the API or read other files.
	RoutePage = "/page/"
	// RouteHealth answers "ok". The installer uses it to check launchd activation.
	RouteHealth = "/healthz"
	// RouteAPIInfo returns FileInfo (?path=).
	RouteAPIInfo = "/api/info"
	// RouteAPIList returns ListResponse (?path=).
	RouteAPIList = "/api/list"
	// RouteAPIRoots returns RootsResponse.
	RouteAPIRoots = "/api/roots"
	// RouteAPISearch returns SearchResponse (?path=&q=).
	RouteAPISearch = "/api/search"
	// RouteAPIArchive returns ArchiveResponse (?path=).
	RouteAPIArchive = "/api/archive"
	// RouteAPIConvert returns the converted copy of a file (?path=).
	RouteAPIConvert = "/api/convert"
	// RouteAPIPresence is the WebSocket that each open tab keeps.
	RouteAPIPresence = "/api/presence"
	// RouteAPILog receives browser log batches.
	RouteAPILog = "/api/log"
	// RouteAPIOpen opens a file in its app or shows it in Finder.
	RouteAPIOpen = "/api/open"
)

// Request parameters and headers.
const (
	// ParamPath is the query parameter that holds an absolute path.
	ParamPath = "path"
	// ParamQuery is the search text parameter.
	ParamQuery = "q"
	// ParamDownload asks /raw to send the file as an attachment.
	ParamDownload = "download"
	// HeaderSecFetchSite is the Fetch Metadata header that names the request initiator.
	HeaderSecFetchSite = "Sec-Fetch-Site"
	// AppShellAsset is the embedded HTML page of the viewer.
	AppShellAsset = "dist/index.html"
	// AssetsDir is the embedded folder of the front-end files.
	AssetsDir = "dist/assets"
)

// AllowedHostNames are the Host header names the server accepts. Other names are refused to stop DNS rebinding.
var AllowedHostNames = []string{"127.0.0.1", "localhost"}

// TrustedFetchSites are the Sec-Fetch-Site values that API and raw requests may carry.
// "same-origin" is a viewer page. "none" is an address typed by the user.
var TrustedFetchSites = map[string]bool{"same-origin": true, "none": true}

// AppContentSecurityPolicy is the CSP of the viewer page. %s is the WebSocket origin.
const AppContentSecurityPolicy = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; " +
	"style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; " +
	"connect-src 'self' %s; frame-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; " +
	"base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

// RawContentSecurityPolicy is the CSP of every raw file. It turns off scripts, so an HTML file
// cannot use the viewer API even when it is opened directly.
const RawContentSecurityPolicy = "sandbox allow-same-origin allow-popups; script-src 'none'; object-src 'none'; " +
	"frame-ancestors 'self'"

// PageContentSecurityPolicy is the CSP of every file on RoutePage. The sandbox has no "allow-same-origin", so
// the browser gives the page an opaque origin even when it is opened directly or in a popup. Its scripts run, but
// the API and /raw refuse its requests as cross-site, and it cannot read the content of other files.
const PageContentSecurityPolicy = "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms " +
	"allow-modals allow-downloads"

// HeaderCrossOriginResourcePolicy is the header that SecurityHeaders sets to "same-origin".
const HeaderCrossOriginResourcePolicy = "Cross-Origin-Resource-Policy"

// PageCrossOriginResourcePolicy lets a page at an opaque origin load its own scripts, styles and images.
// Only a caller with the page token can name a RoutePage address.
const PageCrossOriginResourcePolicy = "cross-origin"

// PageTokenPlaceholder replaces the page token when a RoutePage path is logged.
const PageTokenPlaceholder = "<token>"

// PageExtensions are the file extensions that get a page address in FileInfo. The keys are lower case.
var PageExtensions = map[string]struct{}{".html": {}, ".htm": {}, ".xhtml": {}}

// SecurityHeaders are added to every response.
var SecurityHeaders = map[string]string{
	"X-Content-Type-Options":       "nosniff",
	"Cross-Origin-Resource-Policy": "same-origin",
	"Referrer-Policy":              "same-origin",
}

// TextContentTypeOverrides maps code extensions that the system registers with a wrong type
// (".ts" is MPEG video to the system) or with no type, to plain text.
var TextContentTypeOverrides = map[string]string{
	".ts": "text/plain; charset=utf-8", ".mts": "text/plain; charset=utf-8", ".cts": "text/plain; charset=utf-8",
	".tsx": "text/plain; charset=utf-8", ".jsx": "text/plain; charset=utf-8", ".py": "text/plain; charset=utf-8",
	".go": "text/plain; charset=utf-8", ".rs": "text/plain; charset=utf-8", ".tf": "text/plain; charset=utf-8",
	".md": "text/plain; charset=utf-8", ".mdx": "text/plain; charset=utf-8", ".mmd": "text/plain; charset=utf-8",
	".yaml": "text/plain; charset=utf-8", ".yml": "text/plain; charset=utf-8", ".toml": "text/plain; charset=utf-8",
	".jsonl": "text/plain; charset=utf-8", ".sh": "text/plain; charset=utf-8", ".sql": "text/plain; charset=utf-8",
}
