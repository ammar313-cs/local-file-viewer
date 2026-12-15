# Synthetic Makefile fixture for the code renderer (name-based language: makefile).
# The recipes only print text.

GO ?= go
OUT_DIR := build
SOURCES := $(wildcard *.go)

.PHONY: all build test clean

all: build test

build: $(OUT_DIR)/fixture

$(OUT_DIR)/fixture: $(SOURCES)
	@mkdir -p $(OUT_DIR)
	@echo "would run: $(GO) build -o $@ $^"

test:
	@echo "would run: $(GO) test ./..."

clean:
	@echo "would remove $(OUT_DIR)"
