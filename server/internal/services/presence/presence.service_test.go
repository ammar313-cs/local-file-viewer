package presence

import (
	"io"
	"log/slog"
	"testing"
	"time"
)

var quietLogger = slog.New(slog.NewTextHandler(io.Discard, nil))

// isDone waits up to limit for the tracker to close Done.
func isDone(tracker *Tracker, limit time.Duration) bool {
	select {
	case <-tracker.Done():
		return true
	case <-time.After(limit):
		return false
	}
}

func TestStopsWhenNoTabJoinsAfterStart(t *testing.T) {
	tracker := NewTracker(20*time.Millisecond, 30*time.Millisecond, quietLogger)
	if !isDone(tracker, time.Second) {
		t.Fatal("the server must stop when no tab joins")
	}
}

func TestStopsAfterLastTabLeaves(t *testing.T) {
	tracker := NewTracker(40*time.Millisecond, 40*time.Millisecond, quietLogger)
	tracker.Join()
	if isDone(tracker, 100*time.Millisecond) {
		t.Fatal("the server must keep running while a tab is open")
	}
	tracker.Leave()
	if !isDone(tracker, time.Second) {
		t.Fatal("the server must stop after the idle grace")
	}
}

func TestReloadWithinGraceKeepsServer(t *testing.T) {
	tracker := NewTracker(80*time.Millisecond, 80*time.Millisecond, quietLogger)
	tracker.Join()
	tracker.Leave()
	time.Sleep(20 * time.Millisecond)
	tracker.Join()
	if isDone(tracker, 200*time.Millisecond) {
		t.Fatal("a tab that reconnects within the grace must keep the server")
	}
	if snapshot := tracker.Snapshot(); snapshot.Tabs != 1 || snapshot.Stopping {
		t.Fatalf("got %+v", snapshot)
	}
}

func TestLeaveWithoutJoinDoesNotGoNegative(t *testing.T) {
	tracker := NewTracker(time.Hour, time.Hour, quietLogger)
	tracker.Leave()
	if tabs := tracker.Snapshot().Tabs; tabs != 0 {
		t.Fatalf("got %d tabs", tabs)
	}
}
