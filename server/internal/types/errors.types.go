package types

import (
	"errors"
	"net/http"
)

// Sentinel errors. Handlers map them to HTTP status codes through ErrorStatuses.
var (
	// ErrPathNotAbsolute means the request path was relative.
	ErrPathNotAbsolute = errors.New("path is not absolute")
	// ErrOutsideRoots means the resolved path is outside every allowed folder.
	ErrOutsideRoots = errors.New("path is outside the allowed folders")
	// ErrNotFound means the file or folder does not exist.
	ErrNotFound = errors.New("file or folder not found")
	// ErrNotDirectory means a folder was expected.
	ErrNotDirectory = errors.New("path is not a folder")
	// ErrIsDirectory means a file was expected.
	ErrIsDirectory = errors.New("path is a folder")
	// ErrUnsupportedConversion means the server has no converter for the file type.
	ErrUnsupportedConversion = errors.New("no conversion for this file type")
	// ErrConverterMissing means the converter program is not installed.
	ErrConverterMissing = errors.New("converter program is not installed")
	// ErrConversionFailed means the converter ran but made no output file.
	ErrConversionFailed = errors.New("conversion failed")
	// ErrUnsupportedArchive means the file is not a zip, tar or tar.gz archive.
	ErrUnsupportedArchive = errors.New("not a supported archive")
	// ErrTokenFile means the file holds a login token, so the server does not send its content.
	ErrTokenFile = errors.New("this file holds a login token, so the viewer does not send its content")
	// ErrPageToken means a RoutePage address has no token or a token from another viewer run.
	ErrPageToken = errors.New("the page address is not valid for this viewer run; open the file again")
	// ErrBadRequest means a parameter is missing or not valid.
	ErrBadRequest = errors.New("bad request")
	// ErrForbiddenRequest means the request did not come from a viewer page or used a wrong host.
	ErrForbiddenRequest = errors.New("request not allowed")
	// ErrNotLaunchdActivated means the process was not started by launchd with a socket.
	ErrNotLaunchdActivated = errors.New("not started by launchd with a socket")
	// ErrWebSocketHandshake means the WebSocket upgrade request was not valid.
	ErrWebSocketHandshake = errors.New("invalid websocket handshake")
)

// ErrorStatus is the HTTP status and stable code of one sentinel error.
type ErrorStatus struct {
	// Status is the HTTP status code.
	Status int
	// Code is the stable error code that pages can test.
	Code string
}

// InternalErrorStatus is used for an error that matches no sentinel.
var InternalErrorStatus = ErrorStatus{Status: http.StatusInternalServerError, Code: "internal"}

// ErrorStatuses maps each sentinel error to its HTTP status and code.
var ErrorStatuses = map[error]ErrorStatus{
	ErrPathNotAbsolute:       {Status: http.StatusBadRequest, Code: "path_not_absolute"},
	ErrOutsideRoots:          {Status: http.StatusForbidden, Code: "outside_roots"},
	ErrNotFound:              {Status: http.StatusNotFound, Code: "not_found"},
	ErrNotDirectory:          {Status: http.StatusBadRequest, Code: "not_directory"},
	ErrIsDirectory:           {Status: http.StatusBadRequest, Code: "is_directory"},
	ErrUnsupportedConversion: {Status: http.StatusUnsupportedMediaType, Code: "unsupported_conversion"},
	ErrConverterMissing:      {Status: http.StatusServiceUnavailable, Code: "converter_missing"},
	ErrConversionFailed:      {Status: http.StatusBadGateway, Code: "conversion_failed"},
	ErrUnsupportedArchive:    {Status: http.StatusUnsupportedMediaType, Code: "unsupported_archive"},
	ErrBadRequest:            {Status: http.StatusBadRequest, Code: "bad_request"},
	ErrTokenFile:             {Status: http.StatusForbidden, Code: "token_file"},
	ErrPageToken:             {Status: http.StatusForbidden, Code: "page_token"},
	ErrForbiddenRequest:      {Status: http.StatusForbidden, Code: "forbidden"},
	ErrWebSocketHandshake:    {Status: http.StatusBadRequest, Code: "bad_handshake"},
}
