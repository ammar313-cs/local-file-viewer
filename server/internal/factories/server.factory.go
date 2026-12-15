// Package factories owns the wiring of the viewer. Its functions construct objects and do nothing else.
package factories

import (
	"crypto/rand"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"path/filepath"
	"strconv"

	"localfileviewer/internal/services/convert"
	"localfileviewer/internal/services/httpapi"
	"localfileviewer/internal/services/presence"
	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/archive"
	convertutils "localfileviewer/internal/utils/convert"
	"localfileviewer/internal/utils/launchd"
)

// BuildConfig assembles the runtime configuration for a home folder and its resolved roots.
//
// @param home - the home folder.
// @param roots - the resolved roots.
// @returns the configuration with the default port, folders, tools and timings.
// @complexity O(1) time, O(1) space.
func BuildConfig(home string, roots []types.Root) types.Config {
	return types.Config{
		Port:              types.DefaultPort,
		Roots:             roots,
		CacheDir:          filepath.Join(home, types.CacheRelativeDir),
		LogPath:           filepath.Join(home, types.LogRelativePath),
		ToolPaths: map[types.ConverterTool]string{
			types.ToolLibreOffice: types.SofficePath, types.ToolSips: types.SipsPath, types.ToolAfconvert: types.AfconvertPath,
		},
		OpenPath:     types.OpenPath,
		IdleGrace:    types.IdleGrace,
		StartupGrace: types.StartupGrace,
	}
}

// BuildListeners assembles the listener constructor of each listen mode.
//
// @returns a map from types.ListenModeLaunchd and types.ListenModeDev to a constructor.
// @complexity O(1) time, O(1) space.
func BuildListeners() map[string]func(port int) (net.Listener, error) {
	return map[string]func(port int) (net.Listener, error){
		types.ListenModeLaunchd: func(int) (net.Listener, error) { return launchd.ActivatedListener(types.LaunchdSocketName) },
		types.ListenModeDev: func(port int) (net.Listener, error) {
			return net.Listen("tcp", net.JoinHostPort(types.BindAddress, strconv.Itoa(port)))
		},
	}
}

// BuildServer constructs every service and handler, and returns the HTTP server and the tab counter.
//
// @param config - the runtime configuration.
// @param shell - the embedded viewer page.
// @param assets - the embedded front-end files, rooted at the assets folder.
// @param logger - the server logger.
// @returns the HTTP server and the tracker that decides when it stops.
// @businessLogic Each run makes a new random page token (128 bits). Page addresses from an older run get 403
// "page_token"; the viewer asks /api/info again when it shows a file, so it gets the new token.
// @complexity O(routes) time, O(routes) space.
func BuildServer(config types.Config, shell []byte, assets fs.FS, logger *slog.Logger) (*http.Server, *presence.Tracker) {
	tracker := presence.NewTracker(config.IdleGrace, config.StartupGrace, logger)
	resolver := httpapi.NewPathResolver(config.Roots)
	guard := httpapi.NewGuard(config.Port, logger)
	converter := convert.NewConverter(config.CacheDir, config.ToolPaths, BuildArgBuilders(), convert.NewJobRegistry(), logger)
	app := httpapi.NewAppHandler(shell, types.AppContentSecurityPolicy, logger)
	pageToken := rand.Text()
	routes := []types.Route{
		{Pattern: "GET " + types.RouteRoot + "{$}", Handler: guard.Navigation(app)},
		{Pattern: "GET " + types.RouteView, Handler: guard.Navigation(app)},
		{Pattern: "GET " + types.RouteAssets, Handler: guard.Navigation(httpapi.NewAssetsHandler(assets, logger))},
		{Pattern: "GET " + types.RouteHealth, Handler: guard.Navigation(httpapi.NewHealthHandler(tracker, logger))},
		{Pattern: "GET " + types.RouteRaw, Handler: guard.Trusted(httpapi.NewRawHandler(resolver, logger))},
		{Pattern: "GET " + types.RoutePage, Handler: guard.Navigation(httpapi.NewPageHandler(resolver, pageToken, logger))},
		{Pattern: "GET " + types.RouteAPIInfo, Handler: guard.Trusted(httpapi.NewInfoHandler(resolver, pageToken, logger))},
		{Pattern: "GET " + types.RouteAPIList, Handler: guard.Trusted(httpapi.NewListHandler(resolver, logger))},
		{Pattern: "GET " + types.RouteAPIRoots, Handler: guard.Trusted(httpapi.NewRootsHandler(resolver, logger))},
		{Pattern: "GET " + types.RouteAPISearch, Handler: guard.Trusted(httpapi.NewSearchHandler(resolver, logger))},
		{Pattern: "GET " + types.RouteAPIArchive, Handler: guard.Trusted(httpapi.NewArchiveHandler(resolver, BuildArchiveListers(), logger))},
		{Pattern: "GET " + types.RouteAPIConvert, Handler: guard.Trusted(httpapi.NewConvertHandler(resolver, converter, logger))},
		{Pattern: "GET " + types.RouteAPIPresence, Handler: guard.Trusted(httpapi.NewPresenceHandler(tracker, logger))},
		{Pattern: "POST " + types.RouteAPILog, Handler: guard.Trusted(httpapi.NewClientLogHandler(logger))},
		{Pattern: "POST " + types.RouteAPIOpen, Handler: guard.Trusted(httpapi.NewOpenHandler(resolver, config.OpenPath, logger))},
	}
	mux := http.NewServeMux()
	for _, route := range routes {
		mux.Handle(route.Pattern, route.Handler)
	}
	server := &http.Server{Handler: mux, ReadHeaderTimeout: types.ReadHeaderTimeout,
		ErrorLog: slog.NewLogLogger(logger.Handler(), slog.LevelWarn)}
	return server, tracker
}

// BuildArgBuilders assembles the argument builder of each converter tool.
//
// @returns a map from each tool to its builder.
// @complexity O(1) time, O(1) space.
func BuildArgBuilders() map[types.ConverterTool]types.ArgBuilder {
	return map[types.ConverterTool]types.ArgBuilder{
		types.ToolLibreOffice: convertutils.LibreOfficeArgs,
		types.ToolSips:        convertutils.SipsArgs,
		types.ToolAfconvert:   convertutils.AfconvertArgs,
	}
}

// BuildArchiveListers assembles the lister of each archive format.
//
// @returns a map from each archive format to its lister.
// @complexity O(1) time, O(1) space.
func BuildArchiveListers() map[types.ArchiveFormat]types.ArchiveLister {
	return map[types.ArchiveFormat]types.ArchiveLister{
		types.ArchiveZip:     archive.ListZip,
		types.ArchiveTar:     archive.ListTar,
		types.ArchiveTarGzip: archive.ListTarGzip,
	}
}
