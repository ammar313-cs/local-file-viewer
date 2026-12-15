package convert

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"os"
	"os/exec"
	"path/filepath"
	"time"

	"localfileviewer/internal/types"
	convertutils "localfileviewer/internal/utils/convert"
)

// Converter makes and caches browser-readable copies of files.
//
// Why: browsers cannot show PPTX, DOC, HEIC or AIFF. LibreOffice, sips and afconvert make a PDF, JPEG
// or M4A copy. Each copy is kept on disk, so the next open of the same file version is fast.
type Converter struct {
	// cacheDir holds the converted copies.
	cacheDir string
	// toolPaths maps each tool to its program path.
	toolPaths map[types.ConverterTool]string
	// argBuilders maps each tool to its argument builder.
	argBuilders map[types.ConverterTool]types.ArgBuilder
	// registry joins requests for the same conversion.
	registry *JobRegistry
	// officeSlot allows one LibreOffice run at a time. LibreOffice cannot share its profile.
	officeSlot chan struct{}
	// logger receives one line for each conversion.
	logger *slog.Logger
}

// NewConverter returns a converter.
//
// @param cacheDir - the cache folder. It is created on the first conversion.
// @param toolPaths - the program path of each tool.
// @param argBuilders - the argument builder of each tool.
// @param registry - the shared job registry.
// @param logger - the server logger.
// @returns the converter.
// @complexity O(1) time, O(1) space.
func NewConverter(cacheDir string, toolPaths map[types.ConverterTool]string, argBuilders map[types.ConverterTool]types.ArgBuilder,
	registry *JobRegistry, logger *slog.Logger) *Converter {
	return &Converter{cacheDir: cacheDir, toolPaths: toolPaths, argBuilders: argBuilders, registry: registry,
		officeSlot: make(chan struct{}, 1), logger: logger}
}

// Convert returns the path of the cached copy of a file, and makes the copy when it is missing.
//
// @param ctx - the request context. The conversion keeps running if the request ends, so a reload can use it.
// @param source - the resolved source path.
// @param info - the source file details.
// @param conversion - the conversion for the source type.
// @returns the path of the cached output file.
// @throws types.ErrConverterMissing, types.ErrConversionFailed, or a wrapped run error.
// @businessLogic A cached copy for the same path, size and change time is used without a new run.
// @complexity O(1) time for a cache hit; otherwise the time of the converter run. O(1) space.
func (converter *Converter) Convert(ctx context.Context, source string, info fs.FileInfo, conversion types.Conversion) (string, error) {
	key := convertutils.CacheKey(source, info.Size(), info.ModTime(), conversion.Target)
	output := filepath.Join(converter.cacheDir, key+"."+conversion.Target)
	if _, err := os.Stat(output); err == nil {
		converter.logger.Info("conversion cache hit", "tool", conversion.Tool, "target", conversion.Target, "bytes", info.Size())
		return output, nil
	}
	job, isOwner := converter.registry.Claim(key)
	if !isOwner {
		converter.logger.Info("waiting for a running conversion", "tool", conversion.Tool)
		return converter.Wait(ctx, job)
	}
	runCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), types.ConvertTimeout)
	defer cancel()
	err := converter.Produce(runCtx, source, output, conversion)
	if err != nil {
		converter.logger.Error("Converter.Convert failed", "tool", conversion.Tool, "target", conversion.Target, "error", err)
		output = ""
	}
	converter.registry.Finish(key, job, output, err)
	return output, err
}

// Wait blocks until another request's conversion ends.
//
// @param ctx - the waiting request context.
// @param job - the running job.
// @returns the output path of the job.
// @throws the job error, or the context error when the request ends first.
// @businessLogic A waiter that leaves early does not stop the running conversion.
// @complexity O(1) time, O(1) space.
func (converter *Converter) Wait(ctx context.Context, job *types.ConversionJob) (string, error) {
	select {
	case <-job.Done:
		return job.Output, job.Err
	case <-ctx.Done():
		converter.logger.Warn("request ended while waiting for a conversion", "error", ctx.Err())
		return "", ctx.Err()
	}
}

// Produce runs the converter program and moves its output into the cache.
//
// @param ctx - the run context with the conversion timeout.
// @param source - the source path.
// @param output - the final cache path.
// @param conversion - the conversion to run.
// @throws types.ErrConverterMissing, types.ErrConversionFailed, or a wrapped error.
// @businessLogic The output is written to a job folder and then renamed, so a half-written file is never served.
// @complexity O(1) time plus the converter run. O(1) space.
func (converter *Converter) Produce(ctx context.Context, source, output string, conversion types.Conversion) error {
	program := converter.toolPaths[conversion.Tool]
	if _, err := os.Stat(program); err != nil {
		return fmt.Errorf("%w: %s at %q", types.ErrConverterMissing, conversion.Tool, program)
	}
	if err := os.MkdirAll(converter.cacheDir, 0o700); err != nil {
		return fmt.Errorf("create cache %q: %w", converter.cacheDir, err)
	}
	jobDir, err := os.MkdirTemp(converter.cacheDir, types.ConversionJobPrefix)
	if err != nil {
		return fmt.Errorf("create job folder: %w", err)
	}
	defer os.RemoveAll(jobDir)
	release, err := converter.AcquireSlot(ctx, conversion.Tool)
	if err != nil {
		return err
	}
	defer release()
	profileDir := filepath.Join(converter.cacheDir, types.LibreOfficeProfileDir)
	args := converter.argBuilders[conversion.Tool](source, jobDir, conversion.Target, profileDir)
	started := time.Now()
	toolOutput, runErr := exec.CommandContext(ctx, program, args...).CombinedOutput()
	produced := filepath.Join(jobDir, convertutils.OutputName(source, conversion.Target))
	if _, statErr := os.Stat(produced); runErr != nil || statErr != nil {
		tail := string(toolOutput[max(0, len(toolOutput)-types.MaxToolOutputBytes):])
		return fmt.Errorf("%w: %s run error %v, output %q", types.ErrConversionFailed, conversion.Tool, errors.Join(runErr, statErr), tail)
	}
	if err := os.Rename(produced, output); err != nil {
		return fmt.Errorf("move converted file into cache: %w", err)
	}
	converter.logger.Info("conversion finished", "tool", conversion.Tool, "target", conversion.Target, "ms", time.Since(started).Milliseconds())
	return nil
}

// AcquireSlot waits for the LibreOffice slot. Other tools run without a slot.
//
// @param ctx - the run context.
// @param tool - the converter tool.
// @returns a function that frees the slot.
// @throws the context error when the timeout ends the wait.
// @businessLogic Only LibreOffice shares a profile folder, so only LibreOffice runs one at a time.
// @complexity O(1) time, O(1) space.
func (converter *Converter) AcquireSlot(ctx context.Context, tool types.ConverterTool) (func(), error) {
	if tool != types.ToolLibreOffice {
		return func() {}, nil
	}
	select {
	case converter.officeSlot <- struct{}{}:
		return func() { <-converter.officeSlot }, nil
	case <-ctx.Done():
		converter.logger.Warn("timed out waiting for LibreOffice", "error", ctx.Err())
		return nil, fmt.Errorf("wait for LibreOffice: %w", ctx.Err())
	}
}
