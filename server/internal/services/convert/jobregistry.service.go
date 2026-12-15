// Package convert owns the conversions that make browser-readable copies of Office, image and audio files.
package convert

import (
	"sync"

	"localfileviewer/internal/types"
)

// JobRegistry makes sure that one file version is converted only once at a time.
//
// Why: a page reload or two tabs can ask for the same conversion together. LibreOffice is slow,
// so the second request waits for the first run instead of starting a new one.
type JobRegistry struct {
	// mutex guards jobs.
	mutex sync.Mutex
	// jobs maps a cache key to its running job.
	jobs map[string]*types.ConversionJob
}

// NewJobRegistry returns an empty registry.
//
// @returns the registry.
// @complexity O(1) time, O(1) space.
func NewJobRegistry() *JobRegistry {
	return &JobRegistry{jobs: map[string]*types.ConversionJob{}}
}

// Claim returns the running job for a key, or registers a new one.
//
// @param key - the cache key.
// @returns the job, and true when the caller owns it and must run it and call Finish.
// @businessLogic Only the first caller for a key runs the converter. Later callers wait on job.Done.
// @complexity O(1) time, O(1) space.
func (registry *JobRegistry) Claim(key string) (*types.ConversionJob, bool) {
	registry.mutex.Lock()
	defer registry.mutex.Unlock()
	if job, isRunning := registry.jobs[key]; isRunning {
		return job, false
	}
	job := &types.ConversionJob{Done: make(chan struct{})}
	registry.jobs[key] = job
	return job, true
}

// Finish stores the result of a job, wakes its waiters and removes it.
//
// @param key - the cache key.
// @param job - the job returned by Claim.
// @param output - the cached output path, or "" on failure.
// @param err - the conversion error, or nil.
// @businessLogic The result is set before Done closes, so every waiter reads the final values.
// @complexity O(1) time, O(1) space.
func (registry *JobRegistry) Finish(key string, job *types.ConversionJob, output string, err error) {
	registry.mutex.Lock()
	defer registry.mutex.Unlock()
	job.Output = output
	job.Err = err
	close(job.Done)
	delete(registry.jobs, key)
}
