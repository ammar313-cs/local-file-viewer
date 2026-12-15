# shellcheck shell=bash
# Shared functions of install.sh and uninstall.sh: output at three levels, launchd unload, and safe delete.
#
# Why: both scripts unload the same launchd job and delete files that the install created. One copy of
# that logic keeps the two scripts in step. Source viewer.constants.sh before this file.
# This file only defines functions. It runs nothing when sourced.

# Prints the start of a step to stdout, so the user can follow what the script does.
log_step() {
  printf '==> %s\n' "$*"
}

# Prints a checkable result (a path, a count, a PID) of the current step to stdout.
log_info() {
  printf '    %s\n' "$*"
}

# Prints a handled problem to stderr, so a degraded path is visible but the script continues.
log_warn() {
  printf 'warning: %s\n' "$*" >&2
}

# Prints the reason of a failure to stderr and stops the script with status 1.
fail() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

# Names a command that failed without its own check (ERR trap), so no failure is silent.
# It stays quiet inside a subshell or $(...): with set -E the trap also runs there, and the caller
# handles that failure itself (with "|| fail"), or the trap runs again in the main shell.
report_unexpected_error() {
  local status="$1"
  local line="$2"
  local command="$3"
  [[ "$BASH_SUBSHELL" -eq 0 ]] || return 0
  printf 'error: unexpected failure (status %s) at line %s: %s\n' "$status" "$line" "$command" >&2
}

# Reports whether launchd knows the viewer job, because bootstrap fails for a job that is already loaded.
is_agent_loaded() {
  launchctl print "$VIEWER_LAUNCHD_TARGET" >/dev/null 2>&1
}

# Polls launchd until it forgets the job, because a bootstrap right after bootout can fail with error 5.
wait_for_agent_unloaded() {
  local check
  for ((check = 1; check <= VIEWER_UNLOAD_CHECKS; check++)); do
    if ! is_agent_loaded; then
      log_info "launchd no longer lists the job (check $check of $VIEWER_UNLOAD_CHECKS)"
      return 0
    fi
    sleep 1
  done
  fail "launchd still lists $VIEWER_LAUNCHD_TARGET after $VIEWER_UNLOAD_CHECKS checks. Run: launchctl bootout $VIEWER_LAUNCHD_TARGET"
}

# Removes the viewer job from launchd, so a new plist can load and the old socket is released.
unload_agent() {
  log_step "Unloading the launchd job $VIEWER_LAUNCHD_TARGET"
  if ! is_agent_loaded; then
    log_info "the job is not loaded, so there is nothing to unload"
    return 0
  fi
  if ! launchctl bootout "$VIEWER_LAUNCHD_TARGET" 2>/dev/null; then
    log_warn "launchctl bootout returned an error; checking whether launchd still lists the job"
  fi
  wait_for_agent_unloaded
}

# Deletes one path that the install created, and refuses paths outside ~/Library so a bad value cannot delete other files.
remove_owned_path() {
  local target="$1"
  case "$target" in
    *..*) fail "refusing to delete '$target': the path contains '..'" ;;
    "$VIEWER_DELETE_PREFIX"?*) ;;
    *) fail "refusing to delete '$target': it is not inside $VIEWER_DELETE_PREFIX" ;;
  esac
  if [[ ! -e "$target" && ! -L "$target" ]]; then
    log_warn "$target does not exist, so there is nothing to remove"
    return 0
  fi
  rm -rf -- "$target" || fail "could not delete $target"
  log_info "removed $target"
}
