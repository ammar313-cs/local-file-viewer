// Package lifecycle owns the run of the HTTP server from its first request to its exit.
package lifecycle

import (
	"context"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"os"

	"localfileviewer/internal/services/presence"
	"localfileviewer/internal/types"
)

// Lifecycle serves HTTP until no tab is open, a stop signal arrives, or the server fails.
//
// Why: launchd starts the process for each first click. The process must end by itself when the
// tabs close, so it holds no memory when the viewer is not in use.
type Lifecycle struct {
	// server is the HTTP server.
	server *http.Server
	// tracker closes Done when the server is idle.
	tracker *presence.Tracker
	// listener is the socket from launchd or the development listener.
	listener net.Listener
	// logger receives the start and stop events.
	logger *slog.Logger
}

// NewLifecycle returns the lifecycle.
//
// @param server - the HTTP server.
// @param tracker - the tab counter.
// @param listener - the listening socket.
// @param logger - the server logger.
// @returns the lifecycle.
// @complexity O(1) time, O(1) space.
func NewLifecycle(server *http.Server, tracker *presence.Tracker, listener net.Listener, logger *slog.Logger) *Lifecycle {
	return &Lifecycle{server: server, tracker: tracker, listener: listener, logger: logger}
}

// Run serves until the idle timer, a signal or a server failure, and then shuts the server down.
//
// @param signals - the channel that receives SIGTERM and SIGINT.
// @returns nil after a normal stop.
// @throws the serve error when the server fails.
// @businessLogic An idle stop is the normal end. launchd keeps the socket and starts a new process on the next click.
// @complexity O(1) time, O(1) space.
func (lifecycle *Lifecycle) Run(signals <-chan os.Signal) error {
	serveErr := make(chan error, 1)
	go func() { serveErr <- lifecycle.server.Serve(lifecycle.listener) }()
	lifecycle.logger.Info("viewer serving", "address", lifecycle.listener.Addr().String(), "pid", os.Getpid())
	reason := ""
	select {
	case err := <-serveErr:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		lifecycle.logger.Error("Lifecycle.Run failed", "error", err)
		return err
	case <-lifecycle.tracker.Done():
		reason = "idle"
	case received := <-signals:
		reason = "signal " + received.String()
	}
	ctx, cancel := context.WithTimeout(context.Background(), types.ShutdownTimeout)
	defer cancel()
	if err := lifecycle.server.Shutdown(ctx); err != nil {
		lifecycle.logger.Warn("graceful shutdown cut short", "error", err)
	}
	lifecycle.logger.Info("viewer stopped", "reason", reason)
	return nil
}
