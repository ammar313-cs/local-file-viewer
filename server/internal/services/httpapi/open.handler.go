package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"os/exec"

	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/httpjson"
)

// OpenHandler opens a file in its macOS app, or shows it in Finder.
type OpenHandler struct {
	// resolver checks the path in the request body.
	resolver *PathResolver
	// openPath is the macOS "open" program.
	openPath string
	// logger receives one line per request.
	logger *slog.Logger
}

// NewOpenHandler returns the handler.
//
// @param resolver - the shared path resolver.
// @param openPath - the "open" program path.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewOpenHandler(resolver *PathResolver, openPath string, logger *slog.Logger) *OpenHandler {
	return &OpenHandler{resolver: resolver, openPath: openPath, logger: logger}
}

// ServeHTTP answers POST /api/open with a types.OpenRequest body.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic Only the actions in types.OpenActionArgs are allowed, and only for paths inside a root.
// The Trusted guard makes sure that only a viewer page can send this request.
// @complexity O(d) time plus the "open" run. O(1) space.
func (handler *OpenHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	var body types.OpenRequest
	decodeErr := json.NewDecoder(http.MaxBytesReader(writer, request.Body, types.MaxOpenRequestBytes)).Decode(&body)
	args, isKnownAction := types.OpenActionArgs[body.Action]
	if decodeErr != nil || !isKnownAction {
		httpjson.ReportError(writer, handler.logger, "OpenHandler.ServeHTTP",
			fmt.Errorf("%w: open request is not valid (action %q): %v", types.ErrBadRequest, body.Action, decodeErr))
		return
	}
	resolved, root, _, err := handler.resolver.ResolvePath(body.Path)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "OpenHandler.ServeHTTP", err)
		return
	}
	command := exec.CommandContext(context.WithoutCancel(request.Context()), handler.openPath, append(append([]string{}, args...), resolved)...)
	if output, err := command.CombinedOutput(); err != nil {
		httpjson.ReportError(writer, handler.logger, "OpenHandler.ServeHTTP", fmt.Errorf("open program failed: %w: %s", err, output))
		return
	}
	handler.logger.Info("file opened outside the browser", "root", root.Key, "action", body.Action)
	writer.WriteHeader(http.StatusNoContent)
}
