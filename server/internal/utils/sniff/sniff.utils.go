// Package sniff owns the test that decides whether a file is text or binary.
package sniff

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"

	"localfileviewer/internal/types"
)

// ReadHead reads up to limit leading bytes of a file.
//
// @param path - the absolute file path.
// @param limit - the maximum number of bytes to read.
// @returns the leading bytes. A file shorter than limit returns all its bytes.
// @throws a wrapped open or read error.
// @businessLogic Only the head is read, so a 4 GB video costs the same as a small text file.
// @complexity O(limit) time, O(limit) space.
// Logging: the info handler logs the outcome; this function has no logger.
func ReadHead(path string, limit int) ([]byte, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, fmt.Errorf("open %q: %w", path, err)
	}
	defer file.Close()
	head := make([]byte, limit)
	count, err := io.ReadFull(file, head)
	if err != nil && !errors.Is(err, io.ErrUnexpectedEOF) && !errors.Is(err, io.EOF) {
		return nil, fmt.Errorf("read head of %q: %w", path, err)
	}
	return head[:count], nil
}

// LooksLikeText reports whether leading bytes are text.
//
// Why: there are hundreds of text formats without a known extension (.out, .err, .tag, LICENSE).
// The page shows any text file as code and any other file in the hex view.
//
// @param head - the leading bytes of the file.
// @returns true for empty data, UTF-16 with a byte order mark, or data without NUL bytes whose share of
// control bytes is below types.MaxControlByteRatio. UTF-8 and Latin-1 text both pass.
// @businessLogic A NUL byte means binary, because compressed and binary data almost always contain one
// in the first 8 KB. Many control bytes also mean binary.
// @complexity O(n) time, O(1) space.
// Logging: none; a pure classification called once per info request, which logs the result.
func LooksLikeText(head []byte) bool {
	if len(head) == 0 || bytes.HasPrefix(head, []byte{0xFF, 0xFE}) || bytes.HasPrefix(head, []byte{0xFE, 0xFF}) {
		return true
	}
	if bytes.IndexByte(head, 0) >= 0 {
		return false
	}
	return float64(CountControlBytes(head))/float64(len(head)) < types.MaxControlByteRatio
}

// CountControlBytes counts the bytes that are control characters other than tab, line feed, form feed
// and carriage return.
//
// @param head - the bytes to count.
// @returns the number of control bytes.
// @businessLogic Text files contain tabs and line breaks but almost no other control bytes.
// @complexity O(n) time, O(1) space.
// Logging: none; a pure count.
func CountControlBytes(head []byte) int {
	count := 0
	for _, value := range head {
		if value < 0x20 && value != '\t' && value != '\n' && value != '\r' && value != '\f' {
			count++
		}
	}
	return count
}

// IsTextFile reports whether a file is text. A folder is never text.
//
// @param path - the resolved path.
// @param info - the file details.
// @returns false for a folder; otherwise LooksLikeText of the first types.SniffBytes bytes.
// @throws the error of ReadHead.
// @businessLogic Only the head of the file is read.
// @complexity O(types.SniffBytes) time, O(types.SniffBytes) space.
// Logging: the info handler logs the result; this function has no logger.
func IsTextFile(path string, info fs.FileInfo) (bool, error) {
	if info.IsDir() {
		return false, nil
	}
	head, err := ReadHead(path, types.SniffBytes)
	if err != nil {
		return false, err
	}
	return LooksLikeText(head), nil
}
