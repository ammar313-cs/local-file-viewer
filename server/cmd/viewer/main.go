// Command viewer is the Local File Viewer server.
//
// In normal use, macOS launchd starts it when a browser connects to 127.0.0.1:47821, and it exits by
// itself about 10 seconds after the last viewer tab closes. "-dev" listens without launchd.
package main

import (
	"flag"
	"fmt"
	"io/fs"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"localfileviewer/internal/assets"
	"localfileviewer/internal/factories"
	"localfileviewer/internal/services/lifecycle"
	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/convert"
	"localfileviewer/internal/utils/logging"
	"localfileviewer/internal/utils/pathguard"
)

// main starts the viewer and exits with status 1 when it cannot start or fails.
//
// @businessLogic Startup failures go to stderr (launchd writes stderr to a log file), because the
// logger may not exist yet. All later events go to the JSON log.
// @complexity O(1) time, O(1) space, plus the life of the server.
func main() {
	devMode := flag.Bool("dev", false, "listen on 127.0.0.1 directly, without launchd")
	flag.Parse()
	home, err := os.UserHomeDir()
	if err != nil {
		fmt.Fprintln(os.Stderr, "viewer: no home folder:", err)
		os.Exit(1)
	}
	logger, logFile, err := logging.NewFileLogger(filepath.Join(home, types.LogRelativePath), types.LogFileMaxBytes)
	if err != nil {
		fmt.Fprintln(os.Stderr, "viewer: no log file:", err)
		os.Exit(1)
	}
	defer logFile.Close()
	roots, missing := pathguard.ResolveRoots(home, types.DefaultRoots)
	for _, path := range missing {
		logger.Warn("root folder is missing and is not served", "path", path)
	}
	config := factories.BuildConfig(home, roots)
	removed, pruneErr := convert.PruneCache(config.CacheDir, types.CacheMaxAge, time.Now())
	if pruneErr != nil {
		logger.Warn("cache prune failed", "error", pruneErr)
	}
	mode := map[bool]string{true: types.ListenModeDev, false: types.ListenModeLaunchd}[*devMode]
	listener, err := factories.BuildListeners()[mode](config.Port)
	if err != nil {
		logger.Error("viewer could not listen", "mode", mode, "error", err)
		os.Exit(1)
	}
	shell, shellErr := fs.ReadFile(assets.Files, types.AppShellAsset)
	assetFiles, subErr := fs.Sub(assets.Files, types.AssetsDir)
	if shellErr != nil || subErr != nil {
		logger.Error("embedded front end is missing", "shellError", shellErr, "assetsError", subErr)
		os.Exit(1)
	}
	server, tracker := factories.BuildServer(config, shell, assetFiles, logger)
	logger.Info("viewer started", "mode", mode, "roots", len(roots), "cacheFilesRemoved", removed)
	signals := make(chan os.Signal, 1)
	signal.Notify(signals, syscall.SIGTERM, syscall.SIGINT)
	if err := lifecycle.NewLifecycle(server, tracker, listener, logger).Run(signals); err != nil {
		os.Exit(1)
	}
}
