// Package websocket owns the small part of RFC 6455 that the viewer needs: the handshake, and the
// wait until a tab closes its connection.
//
// Why: each open tab keeps one WebSocket open. When the tab closes, the connection ends and the
// server knows that the tab is gone. A WebSocket does not use one of the browser's six HTTP
// connections for each host, so many open tabs cannot block the page requests.
package websocket

import (
	"bufio"
	"crypto/sha1"
	"encoding/base64"
	"encoding/binary"
	"fmt"
	"io"
	"net"
	"net/http"
	"strings"

	"localfileviewer/internal/types"
)

// AcceptKey computes the Sec-WebSocket-Accept value for a client key.
//
// @param clientKey - the Sec-WebSocket-Key header value.
// @returns base64(SHA-1(clientKey + types.WebSocketGUID)).
// @businessLogic RFC 6455 section 4.2.2 defines this value. SHA-1 is required by the protocol here.
// @complexity O(1) time, O(1) space.
// Logging: none; a pure computation.
func AcceptKey(clientKey string) string {
	digest := sha1.Sum([]byte(clientKey + types.WebSocketGUID))
	return base64.StdEncoding.EncodeToString(digest[:])
}

// Upgrade answers a WebSocket handshake and takes over the connection.
//
// @param writer - the HTTP response writer. It must support hijacking.
// @param request - the upgrade request.
// @returns the raw connection and its buffered reader. The caller must close the connection.
// @throws types.ErrWebSocketHandshake for a request that is not a WebSocket upgrade, or a wrapped
// hijack or write error.
// @businessLogic The server sends no sub-protocol and no extensions. Pages send no data frames.
// @complexity O(1) time, O(1) space.
// Logging: the presence handler logs the join and the leave.
func Upgrade(writer http.ResponseWriter, request *http.Request) (net.Conn, *bufio.Reader, error) {
	key := request.Header.Get("Sec-WebSocket-Key")
	if key == "" || !strings.EqualFold(request.Header.Get("Upgrade"), "websocket") {
		return nil, nil, types.ErrWebSocketHandshake
	}
	hijacker, isHijacker := writer.(http.Hijacker)
	if !isHijacker {
		return nil, nil, fmt.Errorf("%w: response cannot be hijacked", types.ErrWebSocketHandshake)
	}
	conn, buffered, err := hijacker.Hijack()
	if err != nil {
		return nil, nil, fmt.Errorf("hijack connection: %w", err)
	}
	response := "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
		"Sec-WebSocket-Accept: " + AcceptKey(key) + "\r\n\r\n"
	if _, err := buffered.WriteString(response); err != nil {
		conn.Close()
		return nil, nil, fmt.Errorf("write handshake: %w", err)
	}
	if err := buffered.Flush(); err != nil {
		conn.Close()
		return nil, nil, fmt.Errorf("flush handshake: %w", err)
	}
	return conn, buffered.Reader, nil
}

// WaitForClose blocks until the tab closes its connection or sends a close frame.
//
// @param conn - the upgraded connection.
// @param reader - the buffered reader returned by Upgrade.
// @returns nil after a close frame. It returns io.EOF or a network error when the tab closed the connection.
// @throws a wrapped error for a frame that is larger than types.MaxWebSocketFrameBytes.
// @businessLogic A close frame gets a close frame back, so a page reload ends at once. Other frames are skipped.
// @complexity O(f) time, O(1) space, where f <= types.MaxWebSocketFrames frames.
// Logging: the presence handler logs how the connection ended.
func WaitForClose(conn net.Conn, reader *bufio.Reader) error {
	for frames := 0; frames < types.MaxWebSocketFrames; frames++ {
		opcode, err := SkipFrame(reader)
		if err != nil {
			return err
		}
		if opcode == types.WebSocketOpcodeClose {
			_, writeErr := conn.Write(types.WebSocketCloseFrame)
			return writeErr
		}
	}
	return fmt.Errorf("websocket frame cap of %d reached", types.MaxWebSocketFrames)
}

// SkipFrame reads one client frame header and discards the payload.
//
// @param reader - the connection reader.
// @returns the frame opcode.
// @throws io.EOF when the connection closed, or an error for a payload above types.MaxWebSocketFrameBytes.
// @businessLogic Length markers 126 and 127 add a 2-byte or an 8-byte length. Client frames carry a 4-byte mask.
// @complexity O(payload) time, O(1) space.
// Logging: none; WaitForClose returns the error to the handler, which logs it.
func SkipFrame(reader *bufio.Reader) (byte, error) {
	header := make([]byte, 2)
	if _, err := io.ReadFull(reader, header); err != nil {
		return 0, err
	}
	length := int64(header[1] & 0x7F)
	lengthField := make([]byte, 8)
	extended := types.WebSocketExtendedLengthBytes[length]
	if _, err := io.ReadFull(reader, lengthField[8-extended:]); err != nil {
		return 0, err
	}
	if extended > 0 {
		length = int64(binary.BigEndian.Uint64(lengthField))
	}
	if length < 0 || length > types.MaxWebSocketFrameBytes {
		return 0, fmt.Errorf("websocket frame of %d bytes is above the cap", length)
	}
	maskBytes := int64(header[1]>>7) * 4
	if _, err := io.CopyN(io.Discard, reader, length+maskBytes); err != nil {
		return 0, err
	}
	return header[0] & 0x0F, nil
}
