#!/usr/bin/env bash
# Removes the Local File Viewer launchd agent and the installed program of the current user.
#
# Usage: bash install/uninstall.sh [--purge]
#   --purge  Also delete the cache (~/Library/Caches/LocalFileViewer) and the logs
#            (~/Library/Logs/LocalFileViewer). Without it, both stay for diagnosis.
#
# The script unloads the job (launchd then releases 127.0.0.1:47821), deletes the plist and deletes
# ~/Library/Application Support/LocalFileViewer. It uses no sudo and does not touch the project folder.
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/viewer.constants.sh
source "$SCRIPT_DIR/lib/viewer.constants.sh"
# shellcheck source=lib/install.utils.sh
source "$SCRIPT_DIR/lib/install.utils.sh"
trap 'report_unexpected_error "$?" "$LINENO" "$BASH_COMMAND"' ERR

# Set by parse_arguments: "true" when the cache and the logs are deleted too.
PURGE="false"

# Prints how to call the script, because --help and a wrong option both need it.
print_usage() {
  printf 'Usage: bash install/uninstall.sh [--purge]\n'
  printf '  --purge  also delete %s and %s\n' "$VIEWER_CACHE_DIR" "$VIEWER_LOG_DIR"
}

# Reads the options, so an unknown option stops the script before it deletes anything.
parse_arguments() {
  local option
  for option in "$@"; do
    case "$option" in
      --purge) PURGE="true" ;;
      -h | --help) print_usage; exit 0 ;;
      *) print_usage >&2; fail "unknown option: $option" ;;
    esac
  done
}

# Deletes the plist and the program folder, so launchd cannot load the job again at the next login.
remove_installed_files() {
  log_step "Removing the plist and the program folder"
  remove_owned_path "$VIEWER_PLIST"
  remove_owned_path "$VIEWER_INSTALL_ROOT"
}

# Deletes the cache and the logs only with --purge, because the logs help to diagnose a problem after removal.
remove_user_data() {
  if [[ "$PURGE" != "true" ]]; then
    log_step "Keeping the cache and the logs (use --purge to delete them)"
    log_info "cache: $VIEWER_CACHE_DIR"
    log_info "logs:  $VIEWER_LOG_DIR"
    return 0
  fi
  log_step "Deleting the cache and the logs (--purge)"
  remove_owned_path "$VIEWER_CACHE_DIR"
  remove_owned_path "$VIEWER_LOG_DIR"
}

# Stops with an error when launchd still lists the job, so the script never reports a removal that did not happen.
require_agent_removed() {
  log_step "Checking the result"
  ! is_agent_loaded || fail "launchd still lists $VIEWER_LAUNCHD_TARGET"
  [[ ! -e "$VIEWER_PLIST" ]] || fail "$VIEWER_PLIST still exists"
  [[ ! -e "$VIEWER_INSTALL_ROOT" ]] || fail "$VIEWER_INSTALL_ROOT still exists"
  log_info "the job is unloaded, and the plist and the program folder are gone"
}

# Runs the removal steps in order. Each step stops the script with a message when it fails.
main() {
  parse_arguments "$@"
  [[ "$(uname -s)" == "Darwin" ]] || fail "this script works only on macOS"
  unload_agent
  remove_installed_files
  remove_user_data
  require_agent_removed
  log_step "Uninstalled. To install again: bash \"$SCRIPT_DIR/install.sh\""
}

main "$@"
