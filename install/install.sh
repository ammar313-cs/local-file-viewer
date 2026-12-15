#!/usr/bin/env bash
# Builds the Local File Viewer and installs it as a socket-activated launchd agent for the current user.
#
# Usage: bash install/install.sh [--skip-web]
#   --skip-web  Do not build the front end. Use the files already in server/internal/assets/dist/.
#
# Steps: check the tools, build the front end (unless --skip-web), make the signing key once, build the Go program and
# sign it with that key, write
# ~/Library/LaunchAgents/local.file-viewer.plist, load it with launchctl, and check
# http://127.0.0.1:47821/healthz. The script uses no sudo and changes only files of the current user.
# Running it again replaces the program and the plist (it unloads the old job first).
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
# shellcheck source=lib/viewer.constants.sh
source "$SCRIPT_DIR/lib/viewer.constants.sh"
# shellcheck source=lib/install.utils.sh
source "$SCRIPT_DIR/lib/install.utils.sh"
# shellcheck source=lib/signing.utils.sh
source "$SCRIPT_DIR/lib/signing.utils.sh"
trap 'report_unexpected_error "$?" "$LINENO" "$BASH_COMMAND"' ERR

# Set by parse_arguments: "true" when the front-end build is skipped.
SKIP_WEB="false"
# Set by resolve_sdk_root: the Xcode macOS SDK that links the program.
SDK_ROOT=""
# Set by render_plist: the rendered plist in a temporary folder, until install_agent moves it.
RENDERED_PLIST=""
# Set by sign_new_binary: "key" when the build has the viewer's own signature, else "ad-hoc".
SIGNATURE_KIND="ad-hoc"

# Prints how to call the script, because --help and a wrong option both need it.
print_usage() {
  printf 'Usage: bash install/install.sh [--skip-web]\n'
  printf '  --skip-web  use the front end already in %s/ (no npm build)\n' "${VIEWER_DIST_INDEX_RELATIVE%/*}"
}

# Reads the options, so an unknown option stops the script before it changes anything.
parse_arguments() {
  local option
  for option in "$@"; do
    case "$option" in
      --skip-web) SKIP_WEB="true" ;;
      -h | --help) print_usage; exit 0 ;;
      *) print_usage >&2; fail "unknown option: $option" ;;
    esac
  done
}

# Stops on other systems, because the program uses launchd and the macOS SDK.
require_macos() {
  log_step "Checking the operating system"
  [[ "$(uname -s)" == "Darwin" ]] || fail "this installer works only on macOS (uname -s is $(uname -s))"
  log_info "macOS $(sw_vers -productVersion), $(uname -m)"
}

# Stops when a needed command is missing, and names all missing commands at once.
require_commands() {
  local missing=""
  local command_name
  for command_name in "$@"; do
    command -v "$command_name" >/dev/null 2>&1 || missing="$missing $command_name"
  done
  [[ -z "$missing" ]] || fail "missing commands:$missing. Install them and run the installer again."
  log_info "found: $*"
}

# Checks every tool before the build starts, so the script does not fail half way.
require_build_tools() {
  log_step "Checking the build tools"
  # Word splitting of the command lists is intended: each list holds plain command names.
  # shellcheck disable=SC2086
  require_commands $VIEWER_REQUIRED_COMMANDS
  log_info "$(go version)"
  if [[ "$SKIP_WEB" == "true" ]]; then
    log_info "node and npm are not checked, because --skip-web skips the front-end build"
    return 0
  fi
  # shellcheck disable=SC2086
  require_commands $VIEWER_WEB_COMMANDS
  log_info "node $(node --version), npm $(npm --version)"
}

# Finds the Xcode macOS SDK, because the default Command Line Tools SDK cannot link the program.
resolve_sdk_root() {
  log_step "Finding the macOS SDK for the Go build"
  SDK_ROOT="$(xcrun --sdk macosx --show-sdk-path 2>/dev/null)" ||
    fail "xcrun found no macOS SDK. Install Xcode, then run: sudo xcode-select -s /Applications/Xcode.app"
  [[ -d "$SDK_ROOT" ]] || fail "the macOS SDK folder does not exist: $SDK_ROOT"
  log_info "SDKROOT=$SDK_ROOT"
}

# Installs the npm packages only when they are missing, because npm ci deletes and rewrites node_modules.
install_web_dependencies() {
  local web_dir="$PROJECT_ROOT/$VIEWER_WEB_RELATIVE"
  log_step "Checking the front-end packages in $web_dir"
  if [[ -d "$web_dir/node_modules" ]]; then
    log_info "node_modules exists, so npm ci is not run"
    return 0
  fi
  log_info "node_modules is missing; running npm ci"
  (cd "$web_dir" && npm ci --no-audit --no-fund) || fail "npm ci failed in $web_dir"
  log_info "npm ci finished"
}

# Builds the front end into server/internal/assets/dist/, because the Go program embeds those files.
build_web() {
  local web_dir="$PROJECT_ROOT/$VIEWER_WEB_RELATIVE"
  if [[ "$SKIP_WEB" == "true" ]]; then
    log_warn "--skip-web: the front end is not built; the program embeds the files already in server/internal/assets/dist/"
    return 0
  fi
  install_web_dependencies
  log_step "Building the front end (npm run build in $web_dir)"
  (cd "$web_dir" && npm run build) || fail "npm run build failed in $web_dir"
  log_info "front-end build finished"
}

# Stops when the embedded front end is missing, because the program refuses to start without index.html.
require_front_end_bundle() {
  local index_file="$PROJECT_ROOT/$VIEWER_DIST_INDEX_RELATIVE"
  local assets_dir="$PROJECT_ROOT/$VIEWER_DIST_ASSETS_RELATIVE"
  local asset_count
  log_step "Checking the front-end files that the program embeds"
  [[ -f "$index_file" ]] || fail "$index_file is missing. Run the installer without --skip-web to build the front end."
  [[ -d "$assets_dir" ]] || fail "$assets_dir is missing. Run the installer without --skip-web to build the front end."
  asset_count="$(find "$assets_dir" -type f ! -name '.*' | wc -l | tr -d ' ')"
  log_info "index.html: $(wc -c <"$index_file" | tr -d ' ') bytes; asset files: $asset_count"
  [[ "$asset_count" -gt 0 ]] || log_warn "dist/assets has no asset files; the viewer page will not work until the front end is built"
}

# Prints the code-directory hash (cdhash) of a program, because macOS ties its privacy grants of an ad-hoc signed program to it.
read_cdhash() {
  codesign -dvvv "$1" 2>&1 | awk -F= '$1 == "CDHash" { print $2 }'
}

# Puts the new build in place only when it differs, so an unchanged program keeps its cdhash and its macOS privacy grant.
replace_binary_if_changed() {
  local cdhash
  if [[ ! -e "$VIEWER_BINARY" ]]; then
    mv -f "$VIEWER_NEW_BINARY" "$VIEWER_BINARY" || fail "could not move $VIEWER_NEW_BINARY to $VIEWER_BINARY"
    log_info "branch: first install; installed the new program"
  elif cmp -s "$VIEWER_NEW_BINARY" "$VIEWER_BINARY"; then
    rm -f "$VIEWER_NEW_BINARY" || fail "could not delete $VIEWER_NEW_BINARY"
    log_info "branch: unchanged; the new build is byte-identical, so the installed program is kept as it is"
  else
    mv -f "$VIEWER_NEW_BINARY" "$VIEWER_BINARY" || fail "could not move $VIEWER_NEW_BINARY to $VIEWER_BINARY"
    if [[ "$SIGNATURE_KIND" == "key" ]]; then
      log_info "branch: changed; the program differs, but it has the viewer key's signature, so macOS keeps its grant"
    else
      log_warn "branch: changed; the program differs from the installed one, so macOS can ask again for access to Desktop or Documents"
    fi
  fi
  cdhash="$(read_cdhash "$VIEWER_BINARY")" || cdhash=""
  [[ -n "$cdhash" ]] || log_warn "codesign did not report a CDHash for $VIEWER_BINARY"
  log_info "program size: $(stat -f %z "$VIEWER_BINARY") bytes; CDHash: ${cdhash:-unknown}; signature: $SIGNATURE_KIND"
}

# Builds the program into a separate file first, because overwriting a signed program in place can make macOS kill it.
build_binary() {
  local server_dir="$PROJECT_ROOT/$VIEWER_SERVER_RELATIVE"
  log_step "Building the program into $VIEWER_BINARY"
  mkdir -p "$VIEWER_BIN_DIR" || fail "could not create $VIEWER_BIN_DIR"
  if ! env SDKROOT="$SDK_ROOT" CGO_ENABLED=1 go -C "$server_dir" build -trimpath -ldflags "$VIEWER_GO_LDFLAGS" \
    -o "$VIEWER_NEW_BINARY" "$VIEWER_MAIN_PACKAGE"; then
    rm -f "$VIEWER_NEW_BINARY"
    fail "go build failed in $server_dir (SDKROOT=$SDK_ROOT)"
  fi
  sign_new_binary
  replace_binary_if_changed
}

# Removes the temporary plist on exit, so a failed run leaves no stray file.
remove_rendered_plist() {
  [[ -z "$RENDERED_PLIST" || ! -e "$RENDERED_PLIST" ]] || rm -f "$RENDERED_PLIST"
}

# Stops when a value in the rendered plist differs from the expected one, so a wrong template cannot load.
require_plist_value() {
  local keypath="$1"
  local expected="$2"
  local actual
  actual="$(plutil -extract "$keypath" raw -o - "$RENDERED_PLIST" 2>/dev/null)" ||
    fail "the rendered plist has no value at $keypath"
  [[ "$actual" == "$expected" ]] || fail "the rendered plist has $keypath = '$actual', expected '$expected'"
}

# Writes the real paths into a copy of the template with plutil, because plutil escapes XML characters in paths.
render_plist() {
  local template="$PROJECT_ROOT/$VIEWER_TEMPLATE_RELATIVE"
  log_step "Rendering the launchd plist from $template"
  plutil -lint -s "$template" || fail "the plist template is not a valid property list: $template"
  RENDERED_PLIST="$(mktemp -t "$VIEWER_LABEL")" || fail "could not create a temporary file"
  trap remove_rendered_plist EXIT
  cp "$template" "$RENDERED_PLIST" || fail "could not copy $template"
  plutil -replace ProgramArguments -array "$RENDERED_PLIST" || fail "could not clear ProgramArguments"
  plutil -insert ProgramArguments -string "$VIEWER_BINARY" -append "$RENDERED_PLIST" || fail "could not set the program path"
  plutil -replace StandardErrorPath -string "$VIEWER_STDERR_LOG" "$RENDERED_PLIST" || fail "could not set StandardErrorPath"
  if grep -q -e '__BINARY__' -e '__STDERR__' "$RENDERED_PLIST"; then
    fail "a placeholder is still in the rendered plist"
  fi
  plutil -lint -s "$RENDERED_PLIST" || fail "the rendered plist is not valid"
  require_plist_value Label "$VIEWER_LABEL"
  require_plist_value ProgramArguments.0 "$VIEWER_BINARY"
  require_plist_value Sockets.Listeners.SockServiceName "$VIEWER_PORT"
  log_info "plutil -lint: OK; program: $VIEWER_BINARY; stderr: $VIEWER_STDERR_LOG"
}

# Stops when another program listens on the viewer port, because launchd could not then hold the socket.
require_port_free() {
  local listeners
  log_step "Checking that nothing listens on 127.0.0.1:$VIEWER_PORT"
  listeners="$(netstat -anv -p tcp | grep -E "[.:]$VIEWER_PORT[[:space:]].*LISTEN" || true)"
  [[ -z "$listeners" ]] ||
    fail "port $VIEWER_PORT is in use (for example by 'file-viewer -dev'). Stop that program and run the installer again. netstat: $listeners"
  log_info "port $VIEWER_PORT is free"
}

# Puts the plist in LaunchAgents and loads it, so launchd holds the port from now on and at each login.
install_agent() {
  log_step "Loading the launchd job from $VIEWER_PLIST"
  mkdir -p "$VIEWER_AGENT_DIR" "$VIEWER_LOG_DIR" || fail "could not create $VIEWER_AGENT_DIR or $VIEWER_LOG_DIR"
  mv -f "$RENDERED_PLIST" "$VIEWER_PLIST" || fail "could not write $VIEWER_PLIST"
  RENDERED_PLIST=""
  chmod 644 "$VIEWER_PLIST" || fail "could not set the permissions of $VIEWER_PLIST"
  launchctl bootstrap "$VIEWER_LAUNCHD_DOMAIN" "$VIEWER_PLIST" ||
    fail "launchctl bootstrap failed. Details: log show --last 2m --predicate 'subsystem == \"com.apple.xpc.launchd\"'"
  is_agent_loaded || fail "launchctl bootstrap returned success, but launchd does not list $VIEWER_LAUNCHD_TARGET"
  log_info "launchd lists $VIEWER_LAUNCHD_TARGET"
}

# Prints the PID that launchd reports for the job; empty output means no process runs.
# It fails (non-zero) when launchd does not list the job. awk reads all lines, so launchctl never gets SIGPIPE.
read_agent_pid() {
  launchctl print "$VIEWER_LAUNCHD_TARGET" 2>/dev/null | awk '!found && $1 == "pid" && $2 == "=" { print $3; found = 1 }'
}

# Calls /healthz, because this first connection makes launchd start the program and proves the whole path works.
smoke_check() {
  local attempt
  local body=""
  local pid
  log_step "Checking $VIEWER_HEALTH_URL (this connection makes launchd start the program)"
  for ((attempt = 1; attempt <= VIEWER_HEALTH_ATTEMPTS; attempt++)); do
    if body="$(curl -fsS --max-time "$VIEWER_HEALTH_TIMEOUT_SECONDS" "$VIEWER_HEALTH_URL")"; then
      break
    fi
    log_warn "health check attempt $attempt of $VIEWER_HEALTH_ATTEMPTS failed"
    sleep 1
  done
  [[ "$body" == "$VIEWER_HEALTH_BODY" ]] ||
    fail "the health check did not answer '$VIEWER_HEALTH_BODY'. See $VIEWER_STDERR_LOG and $VIEWER_LOG_FILE"
  pid="$(read_agent_pid)" || fail "launchctl print failed for $VIEWER_LAUNCHD_TARGET after the health check"
  [[ -n "$pid" ]] || log_warn "launchd shows no running process; the program may have stopped already"
  log_info "healthz answered '$body' on attempt $attempt; launchd started PID ${pid:-none}"
}

# Prints where the logs are and how to remove the install, because the program runs with no window.
print_summary() {
  log_step "Installed"
  log_info "program:     $VIEWER_BINARY"
  log_info "launchd job: $VIEWER_PLIST"
  log_info "viewer log:  $VIEWER_LOG_FILE"
  log_info "stderr log:  $VIEWER_STDERR_LOG"
  log_info "launchd starts the program on a connection to 127.0.0.1:$VIEWER_PORT. It stops 30 s after"
  log_info "start when no tab opens, and 10 s after the last viewer tab closes."
  log_info "uninstall:   bash \"$SCRIPT_DIR/uninstall.sh\"  (add --purge to also delete the cache and logs)"
}

# Runs the install steps in order. Each step stops the script with a message when it fails.
main() {
  parse_arguments "$@"
  require_macos
  require_build_tools
  resolve_sdk_root
  build_web
  require_front_end_bundle
  ensure_signing_key
  build_binary
  render_plist
  unload_agent
  require_port_free
  install_agent
  smoke_check
  print_summary
}

# Runs main only when the file is executed. A test can source the file and call one step, with no launchd change.
[[ "${BASH_SOURCE[0]}" != "$0" ]] || main "$@"
