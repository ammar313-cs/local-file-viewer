package types

// TokenFileNames are the exact file names that hold login tokens. The server never sends their content.
//
// Why: a served folder may hold live login tokens in files such as auth.json or a credentials file. Other secret
// files (.env, keys) are hidden only in the page and show after a click; a login token has no reason to show at
// all. Keep this list in step with TOKEN_FILE_NAMES in web/src/types/viewer.types.js.
// The keys are lower case; secretguard compares the lower-case file name.
var TokenFileNames = map[string]struct{}{
	"auth.json":         {},
	".credentials.json": {},
	"credentials.json":  {},
}
