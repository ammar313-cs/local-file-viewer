//go:build darwin

// Package launchd owns the hand-over of the listening socket from macOS launchd.
//
// Why: launchd holds the viewer port while no viewer process runs. A click on an index link connects
// to the port, launchd starts the viewer, and the viewer takes the socket here.
package launchd

/*
#include <launch.h>
#include <stdlib.h>
#include <unistd.h>
*/
import "C"

import (
	"fmt"
	"net"
	"os"
	"unsafe"

	"localfileviewer/internal/types"
)

// ActivatedListener returns the listening socket that launchd created for the named socket key.
//
// @param socketName - the key under Sockets in the launchd plist (types.LaunchdSocketName).
// @returns a listener on the socket that launchd holds.
// @throws types.ErrNotLaunchdActivated when launchd did not start this process with that socket,
// or a wrapped error when the socket cannot become a Go listener.
// @businessLogic The first socket is used. Extra sockets (for example a second address family) are closed.
// @complexity O(k) time, O(1) space, where k is the number of sockets launchd passes (1 in the plist).
// Logging: main logs whether launchd or the development listener started the server.
func ActivatedListener(socketName string) (net.Listener, error) {
	name := C.CString(socketName)
	defer C.free(unsafe.Pointer(name))
	var descriptors *C.int
	var count C.size_t
	if code := C.launch_activate_socket(name, &descriptors, &count); code != 0 {
		return nil, fmt.Errorf("%w: launch_activate_socket returned %d", types.ErrNotLaunchdActivated, int(code))
	}
	defer C.free(unsafe.Pointer(descriptors))
	all := unsafe.Slice(descriptors, int(count))
	if len(all) == 0 {
		return nil, fmt.Errorf("%w: launchd passed no socket", types.ErrNotLaunchdActivated)
	}
	for _, extra := range all[1:] {
		C.close(extra)
	}
	file := os.NewFile(uintptr(all[0]), "launchd-"+socketName)
	defer file.Close()
	listener, err := net.FileListener(file)
	if err != nil {
		return nil, fmt.Errorf("use launchd socket %q: %w", socketName, err)
	}
	return listener, nil
}
