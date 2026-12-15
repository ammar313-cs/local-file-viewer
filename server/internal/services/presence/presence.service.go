// Package presence owns the rule that the viewer process stops when no tab uses it.
package presence

import (
	"log/slog"
	"sync"
	"time"

	"localfileviewer/internal/types"
)

// Tracker counts the open viewer tabs and closes Done when the server has been idle long enough.
//
// Why: the viewer runs nothing and holds no memory when it is not in use.
type Tracker struct {
	// mutex guards every field below it.
	mutex sync.Mutex
	// tabs is the number of open tab connections.
	tabs int
	// stopping is true after Done was closed.
	stopping bool
	// since is when tabs last changed.
	since time.Time
	// timer fires Expire after the startup or idle grace.
	timer *time.Timer
	// done is closed once, when the server must stop.
	done chan struct{}
	// idleGrace is the wait after the last tab leaves.
	idleGrace time.Duration
	// logger receives the join, leave and stop events.
	logger *slog.Logger
}

// NewTracker starts the startup timer and returns the tracker.
//
// @param idleGrace - the wait after the last tab closes.
// @param startupGrace - the wait for the first tab after start.
// @param logger - the server logger.
// @returns a tracker whose Done closes if no tab joins within startupGrace.
// @businessLogic A start by a stray connection (for example a port scan) ends after startupGrace.
// @complexity O(1) time, O(1) space.
func NewTracker(idleGrace, startupGrace time.Duration, logger *slog.Logger) *Tracker {
	tracker := &Tracker{idleGrace: idleGrace, logger: logger, done: make(chan struct{}), since: time.Now()}
	tracker.timer = time.AfterFunc(startupGrace, tracker.Expire)
	logger.Info("presence tracker started", "startupGraceMs", startupGrace.Milliseconds(), "idleGraceMs", idleGrace.Milliseconds())
	return tracker
}

// Join records one more open tab and stops the idle timer.
//
// @businessLogic A tab that joins after Done closed cannot stop the shutdown. That case logs a warning.
// @complexity O(1) time, O(1) space.
func (tracker *Tracker) Join() {
	tracker.mutex.Lock()
	defer tracker.mutex.Unlock()
	if tracker.stopping {
		tracker.logger.Warn("tab joined while the server is stopping", "tabs", tracker.tabs)
		return
	}
	tracker.tabs++
	tracker.since = time.Now()
	tracker.timer.Stop()
	tracker.logger.Info("tab joined", "tabs", tracker.tabs)
}

// Leave records one closed tab. When no tab is left, it starts the idle timer.
//
// @businessLogic The count never goes below zero. A leave without a join logs a warning.
// @complexity O(1) time, O(1) space.
func (tracker *Tracker) Leave() {
	tracker.mutex.Lock()
	defer tracker.mutex.Unlock()
	if tracker.tabs == 0 {
		tracker.logger.Warn("tab left without a matching join")
		return
	}
	tracker.tabs--
	tracker.since = time.Now()
	if tracker.tabs == 0 {
		tracker.timer.Reset(tracker.idleGrace)
	}
	tracker.logger.Info("tab left", "tabs", tracker.tabs, "idleTimerStarted", tracker.tabs == 0)
}

// Expire closes Done when no tab is open. The timer calls it.
//
// @businessLogic A tab can join just before the timer runs. Expire then sees an open tab and does nothing.
// @complexity O(1) time, O(1) space.
func (tracker *Tracker) Expire() {
	tracker.mutex.Lock()
	defer tracker.mutex.Unlock()
	if tracker.tabs > 0 || tracker.stopping {
		tracker.logger.Warn("idle timer fired but the server is in use", "tabs", tracker.tabs, "stopping", tracker.stopping)
		return
	}
	tracker.stopping = true
	close(tracker.done)
	tracker.logger.Info("no open tab, server will stop", "idleSinceMs", time.Since(tracker.since).Milliseconds())
}

// Done returns a channel that is closed when the server must stop.
//
// @returns the stop channel.
// @complexity O(1) time, O(1) space.
func (tracker *Tracker) Done() <-chan struct{} {
	return tracker.done
}

// Snapshot returns the current counter state.
//
// @returns the open tab count, the stop flag and the time of the last change.
// @complexity O(1) time, O(1) space.
func (tracker *Tracker) Snapshot() types.PresenceSnapshot {
	tracker.mutex.Lock()
	defer tracker.mutex.Unlock()
	return types.PresenceSnapshot{Tabs: tracker.tabs, Stopping: tracker.stopping, Since: tracker.since}
}
