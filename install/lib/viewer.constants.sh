# shellcheck shell=bash
# Fixed names, paths and limits of the Local File Viewer install, in one place.
#
# Why: install.sh and uninstall.sh must agree on the job label and on every path they create or
# delete. Both scripts source this file, so a path cannot differ between them.
# This file only sets read-only values. It has no behaviour.
#
# The label, port, address and socket key must match server/internal/types/limits.types.go
# (LaunchdLabel, DefaultPort, BindAddress, LaunchdSocketName) and the plist template.

# Label of the launchd job. It is also the plist file name.
readonly VIEWER_LABEL="local.file-viewer"
# Loopback port that launchd holds for the viewer.
readonly VIEWER_PORT=47821
# Health URL. A request to it makes launchd start the viewer.
readonly VIEWER_HEALTH_URL="http://127.0.0.1:47821/healthz"
# Body that /healthz returns (without the line end).
readonly VIEWER_HEALTH_BODY="ok"

# launchd domain of the logged-in user, and the full service target of the job.
readonly VIEWER_LAUNCHD_DOMAIN="gui/$(id -u)"
readonly VIEWER_LAUNCHD_TARGET="$VIEWER_LAUNCHD_DOMAIN/$VIEWER_LABEL"

# Install folder. uninstall.sh deletes this whole folder.
readonly VIEWER_INSTALL_ROOT="$HOME/Library/Application Support/LocalFileViewer"
# Folder of the installed program.
readonly VIEWER_BIN_DIR="$VIEWER_INSTALL_ROOT/bin"
# The installed program. launchd starts this file.
readonly VIEWER_BINARY="$VIEWER_BIN_DIR/file-viewer"
# The fresh build. install.sh compares it with the installed program before it replaces the program.
readonly VIEWER_NEW_BINARY="$VIEWER_BINARY.new"
# Folder of per-user launchd agents.
readonly VIEWER_AGENT_DIR="$HOME/Library/LaunchAgents"
# The installed launchd plist.
readonly VIEWER_PLIST="$VIEWER_AGENT_DIR/$VIEWER_LABEL.plist"
# Log folder. The server writes viewer.log here; launchd writes the program's stderr here.
readonly VIEWER_LOG_DIR="$HOME/Library/Logs/LocalFileViewer"
# JSON log of the server.
readonly VIEWER_LOG_FILE="$VIEWER_LOG_DIR/viewer.log"
# stderr of the program (startup failures before the JSON log exists).
readonly VIEWER_STDERR_LOG="$VIEWER_LOG_DIR/launchd.err.log"
# Cache of converted files. Kept by uninstall.sh unless --purge is given.
readonly VIEWER_CACHE_DIR="$HOME/Library/Caches/LocalFileViewer"
# Every path that the install scripts may delete must start with this prefix.
readonly VIEWER_DELETE_PREFIX="$HOME/Library/"

# Paths inside the project folder, relative to the project root.
readonly VIEWER_TEMPLATE_RELATIVE="install/local.file-viewer.plist.template"
readonly VIEWER_WEB_RELATIVE="web"
readonly VIEWER_SERVER_RELATIVE="server"
readonly VIEWER_DIST_INDEX_RELATIVE="server/internal/assets/dist/index.html"
readonly VIEWER_DIST_ASSETS_RELATIVE="server/internal/assets/dist/assets"
# Go package of the program, relative to the server module.
readonly VIEWER_MAIN_PACKAGE="./cmd/viewer"
# Linker flags: strip the symbol table and DWARF data, so the program is smaller.
readonly VIEWER_GO_LDFLAGS="-s -w"

# Commands that every install needs.
readonly VIEWER_REQUIRED_COMMANDS="go xcrun plutil launchctl curl netstat cmp codesign openssl security"

# The viewer's own code-signing key. macOS ties the Desktop and Documents grant to the signature's designated
# requirement. A build signed with this key keeps the requirement (identifier + certificate), so a rebuild does not
# ask again. The folder is mode 700; uninstall.sh deletes it with the install folder.
readonly VIEWER_SIGNING_DIR="$VIEWER_INSTALL_ROOT/signing"
# The keychain that holds only the signing key. It is not in the keychain search list.
readonly VIEWER_SIGNING_KEYCHAIN="$VIEWER_SIGNING_DIR/viewer-signing.keychain-db"
# The random password of that keychain (mode 600), so an install can sign with no prompt.
readonly VIEWER_SIGNING_PASSWORD_FILE="$VIEWER_SIGNING_DIR/keychain-password"
# The SHA-1 hash of the signing certificate, which codesign takes as the identity.
readonly VIEWER_SIGNING_IDENTITY_FILE="$VIEWER_SIGNING_DIR/identity-sha1"
# The certificate name and lifetime. The certificate is self-signed and is not trusted by the system.
readonly VIEWER_SIGNING_COMMON_NAME="Local File Viewer Code Signing"
readonly VIEWER_SIGNING_DAYS=3650
# The OpenSSL extensions of a code-signing certificate, written to a temporary config file.
readonly VIEWER_SIGNING_OPENSSL_CONFIG="[req]
distinguished_name = dn
x509_extensions = codesign
prompt = no
[dn]
CN = $VIEWER_SIGNING_COMMON_NAME
[codesign]
basicConstraints = critical, CA:false
keyUsage = critical, digitalSignature
extendedKeyUsage = critical, codeSigning"
# Commands that only the front-end build needs.
readonly VIEWER_WEB_COMMANDS="node npm"

# Limits of the waits. Each wait is a bounded poll on a real condition.
# Checks (one per second) for launchd to forget the job after bootout.
readonly VIEWER_UNLOAD_CHECKS=10
# Attempts of the health check after bootstrap.
readonly VIEWER_HEALTH_ATTEMPTS=3
# Time limit of one health request, in seconds.
readonly VIEWER_HEALTH_TIMEOUT_SECONDS=10
