package httpapi

import (
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"localfileviewer/internal/services/convert"
	"localfileviewer/internal/types"
	"localfileviewer/internal/utils/httpjson"
	"localfileviewer/internal/utils/secretguard"
)

// ConvertHandler answers /api/convert with a browser-readable copy of a file.
type ConvertHandler struct {
	// resolver checks the source path.
	resolver *PathResolver
	// converter makes and caches the copies.
	converter *convert.Converter
	// logger receives one line per request.
	logger *slog.Logger
}

// NewConvertHandler returns the handler.
//
// @param resolver - the shared path resolver.
// @param converter - the converter service.
// @param logger - the server logger.
// @returns the handler.
// @complexity O(1) time, O(1) space.
func NewConvertHandler(resolver *PathResolver, converter *convert.Converter, logger *slog.Logger) *ConvertHandler {
	return &ConvertHandler{resolver: resolver, converter: converter, logger: logger}
}

// ServeHTTP answers GET /api/convert?path= with the converted file.
//
// @param writer - the response writer.
// @param request - the request.
// @businessLogic Only the types in types.ConversionsByExtension convert. The answer supports range
// requests, so pdf.js and the media players can read parts of large outputs.
// @complexity O(1) time for a cached copy, otherwise the converter run time. O(1) space.
func (handler *ConvertHandler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	resolved, root, info, err := handler.resolver.Resolve(request)
	conversion, isConvertible := types.Conversion{}, false
	if err == nil {
		conversion, isConvertible = types.ConversionsByExtension[strings.ToLower(filepath.Ext(resolved))]
	}
	if err == nil && (info.IsDir() || !isConvertible) {
		err = fmt.Errorf("%w: %q", types.ErrUnsupportedConversion, resolved)
	}
	if err == nil {
		err = secretguard.RefuseTokenFile(resolved)
	}
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "ConvertHandler.ServeHTTP", err)
		return
	}
	output, err := handler.converter.Convert(request.Context(), resolved, info, conversion)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "ConvertHandler.ServeHTTP", err)
		return
	}
	file, err := os.Open(output)
	if err != nil {
		httpjson.ReportError(writer, handler.logger, "ConvertHandler.ServeHTTP", fmt.Errorf("open converted file: %w", err))
		return
	}
	defer file.Close()
	handler.logger.Info("converted file served", "root", root.Key, "tool", conversion.Tool, "target", conversion.Target)
	writer.Header().Set("Content-Type", conversion.ContentType)
	writer.Header().Set("Cache-Control", "no-cache")
	http.ServeContent(writer, request, "converted."+conversion.Target, info.ModTime(), file)
}
