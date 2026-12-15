package secretguard

import (
	"errors"
	"testing"

	"localfileviewer/internal/types"
)

// TestRefuseTokenFile checks that token files are refused and other files pass.
func TestRefuseTokenFile(t *testing.T) {
	for _, path := range []string{"/home/me/.tools/auth.json", "/home/me/.app/.credentials.json", "/home/me/.tools/AUTH.JSON", "/home/me/.tools/Auth.Json"} {
		if err := RefuseTokenFile(path); !errors.Is(err, types.ErrTokenFile) {
			t.Fatalf("RefuseTokenFile(%q) = %v, want ErrTokenFile", path, err)
		}
	}
	for _, path := range []string{"/home/me/.tools/config.toml", "/home/me/auth.json.md", "/home/me/.env"} {
		if err := RefuseTokenFile(path); err != nil {
			t.Fatalf("RefuseTokenFile(%q) = %v, want nil", path, err)
		}
	}
}
