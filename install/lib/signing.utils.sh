# shellcheck shell=bash
# The viewer's own code-signing key: make it once, and sign each new build with it.
#
# Why: the Go linker signs each build ad hoc. macOS then ties the Desktop and Documents grant to that one build
# (its cdhash), so it asks again after each changed install. A build signed with this key has the designated
# requirement 'identifier "local.file-viewer" and certificate leaf = H"<hash>"', which stays the same across
# rebuilds. This signing identity is intentional, with a known cost: a program under the user's account that reads the
# key folder could sign itself with the key and get the same grant with no prompt.
# Source viewer.constants.sh and install.utils.sh before this file. This file only defines functions.

# Reports whether the signing key is ready: the keychain, its password and the identity hash all exist.
signing_key_exists() {
  [[ -f "$VIEWER_SIGNING_KEYCHAIN" && -s "$VIEWER_SIGNING_PASSWORD_FILE" && -s "$VIEWER_SIGNING_IDENTITY_FILE" ]]
}

# Writes the certificate and its private key as a PKCS#12 file in a work folder.
# The 3DES and SHA-1 MAC settings are the ones that "security import" reads, with OpenSSL 3 and with LibreSSL.
write_signing_identity_file() {
  local work_dir="$1"
  local password="$2"
  printf '%s\n' "$VIEWER_SIGNING_OPENSSL_CONFIG" >"$work_dir/openssl.cnf"
  openssl req -x509 -newkey rsa:3072 -sha256 -days "$VIEWER_SIGNING_DAYS" -nodes -config "$work_dir/openssl.cnf" \
    -keyout "$work_dir/key.pem" -out "$work_dir/cert.pem" 2>/dev/null || fail "openssl could not make the signing certificate"
  openssl pkcs12 -export -inkey "$work_dir/key.pem" -in "$work_dir/cert.pem" -out "$work_dir/identity.p12" \
    -name "$VIEWER_SIGNING_COMMON_NAME" -passout "pass:$password" -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1 ||
    fail "openssl could not write the signing identity file"
  log_info "made a self-signed code-signing certificate ($VIEWER_SIGNING_DAYS days)"
}

# Makes the keychain, imports the identity, lets codesign use the key with no prompt, and records the identity hash.
# The keychain is not added to the search list, so other apps do not see it.
import_signing_identity() {
  local work_dir="$1"
  local password="$2"
  local identity
  security create-keychain -p "$password" "$VIEWER_SIGNING_KEYCHAIN" >/dev/null || fail "security could not make $VIEWER_SIGNING_KEYCHAIN"
  security unlock-keychain -p "$password" "$VIEWER_SIGNING_KEYCHAIN" || fail "security could not unlock the signing keychain"
  security import "$work_dir/identity.p12" -k "$VIEWER_SIGNING_KEYCHAIN" -P "$password" -T /usr/bin/codesign >/dev/null ||
    fail "security could not import the signing identity"
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$VIEWER_SIGNING_KEYCHAIN" >/dev/null ||
    fail "security could not let codesign use the signing key"
  identity="$(security find-identity -p codesigning "$VIEWER_SIGNING_KEYCHAIN" | awk '/\)/ { print $2; exit }')"
  [[ "$identity" =~ ^[0-9A-F]{40}$ ]] || fail "the signing keychain shows no code-signing identity"
  printf '%s\n' "$identity" >"$VIEWER_SIGNING_IDENTITY_FILE" || fail "could not write $VIEWER_SIGNING_IDENTITY_FILE"
  log_info "signing identity $identity is in $VIEWER_SIGNING_KEYCHAIN"
}

# Makes the signing key once. Later installs reuse it, so macOS keeps its grant.
# A half-made key folder (for example after a failed run) is removed and made again.
ensure_signing_key() {
  local work_dir
  local password
  log_step "Checking the viewer's signing key"
  if signing_key_exists; then
    log_info "signing key found: $(<"$VIEWER_SIGNING_IDENTITY_FILE")"
    return 0
  fi
  if [[ -e "$VIEWER_SIGNING_DIR" ]]; then
    log_warn "the signing folder is incomplete; making the key again (macOS asks once more for access)"
    security delete-keychain "$VIEWER_SIGNING_KEYCHAIN" 2>/dev/null || true
    remove_owned_path "$VIEWER_SIGNING_DIR"
  fi
  mkdir -p -m 700 "$VIEWER_SIGNING_DIR" || fail "could not create $VIEWER_SIGNING_DIR"
  password="$(openssl rand -hex 32)" || fail "openssl could not make the keychain password"
  (umask 077 && printf '%s\n' "$password" >"$VIEWER_SIGNING_PASSWORD_FILE") || fail "could not write $VIEWER_SIGNING_PASSWORD_FILE"
  work_dir="$(mktemp -d "$VIEWER_SIGNING_DIR/.work.XXXXXX")" || fail "could not make a work folder in $VIEWER_SIGNING_DIR"
  write_signing_identity_file "$work_dir" "$password"
  import_signing_identity "$work_dir" "$password"
  rm -rf "$work_dir" || log_warn "could not delete the work folder $work_dir; it holds a copy of the private key"
  log_info "the private key is now only in the signing keychain"
}

# Signs the new build with the viewer's key. Without the key, the build keeps its ad-hoc signature.
# Sets SIGNATURE_KIND (declared in install.sh) to "key" or "ad-hoc", so the next step can say whether macOS asks again.
sign_new_binary() {
  local identity
  local password
  SIGNATURE_KIND="ad-hoc"
  if ! signing_key_exists; then
    log_warn "no signing key; the build keeps its ad-hoc signature, so macOS asks again after a changed install"
    return 0
  fi
  identity="$(<"$VIEWER_SIGNING_IDENTITY_FILE")"
  password="$(<"$VIEWER_SIGNING_PASSWORD_FILE")"
  security unlock-keychain -p "$password" "$VIEWER_SIGNING_KEYCHAIN" || fail "security could not unlock the signing keychain"
  codesign --force --keychain "$VIEWER_SIGNING_KEYCHAIN" --sign "$identity" --identifier "$VIEWER_LABEL" "$VIEWER_NEW_BINARY" 2>/dev/null ||
    fail "codesign could not sign $VIEWER_NEW_BINARY with identity $identity"
  SIGNATURE_KIND="key"
  log_info "signed with the viewer key $identity, identifier $VIEWER_LABEL"
}
