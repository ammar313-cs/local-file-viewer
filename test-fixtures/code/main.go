// Package main is a synthetic Go fixture for the code renderer. It prints the mean of a fixed list.
// Nothing builds this file. It exists only to test syntax colours.
package main

import (
	"errors"
	"fmt"
	"log/slog"
	"os"
)

// ErrEmpty means the input list has no values.
var ErrEmpty = errors.New("values must not be empty")

// Mean returns the arithmetic mean of the values.
//
// @param values - the numbers; an empty slice is an error.
// @returns the mean, or ErrEmpty.
// @businessLogic An empty list has no mean, so the caller gets an error, not zero.
// @complexity O(n) time, O(1) space.
func Mean(values []float64) (float64, error) {
	if len(values) == 0 {
		slog.Warn("Mean received no values")
		return 0, ErrEmpty
	}
	total := 0.0
	for _, value := range values {
		total += value
	}
	mean := total / float64(len(values))
	slog.Info("Mean finished", "count", len(values), "mean", mean)
	return mean, nil
}

func main() {
	mean, err := Mean([]float64{1.5, 2.5, 3.5})
	if err != nil {
		slog.Error("main failed", "error", err)
		os.Exit(1)
	}
	fmt.Printf("mean=%.2f\n", mean)
}
