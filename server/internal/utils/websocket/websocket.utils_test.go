package websocket

import (
	"bufio"
	"bytes"
	"errors"
	"io"
	"testing"
)

func TestAcceptKeyMatchesRFC6455Example(t *testing.T) {
	if got := AcceptKey("dGhlIHNhbXBsZSBub25jZQ=="); got != "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=" {
		t.Fatalf("got %q", got)
	}
}

func TestSkipFrameReadsMaskedCloseFrame(t *testing.T) {
	frame := []byte{0x88, 0x82, 1, 2, 3, 4, 0x03 ^ 1, 0xE9 ^ 2}
	opcode, err := SkipFrame(bufio.NewReader(bytes.NewReader(frame)))
	if err != nil || opcode != 0x8 {
		t.Fatalf("got opcode %x, err %v", opcode, err)
	}
}

func TestSkipFrameReadsExtendedLength(t *testing.T) {
	payload := bytes.Repeat([]byte{'a'}, 300)
	frame := append([]byte{0x81, 0xFE, 0x01, 0x2C, 0, 0, 0, 0}, payload...)
	frame = append(frame, 0x88, 0x80, 0, 0, 0, 0)
	reader := bufio.NewReader(bytes.NewReader(frame))
	if opcode, err := SkipFrame(reader); err != nil || opcode != 0x1 {
		t.Fatalf("text frame: got %x %v", opcode, err)
	}
	if opcode, err := SkipFrame(reader); err != nil || opcode != 0x8 {
		t.Fatalf("close frame after it: got %x %v", opcode, err)
	}
}

func TestSkipFrameRefusesHugeFrame(t *testing.T) {
	frame := []byte{0x82, 0xFF, 0, 0, 0, 1, 0, 0, 0, 0}
	if _, err := SkipFrame(bufio.NewReader(bytes.NewReader(frame))); err == nil {
		t.Fatal("want an error for a 4 GB frame")
	}
}

func TestSkipFrameReportsEOF(t *testing.T) {
	if _, err := SkipFrame(bufio.NewReader(bytes.NewReader(nil))); !errors.Is(err, io.EOF) {
		t.Fatalf("want EOF, got %v", err)
	}
}
