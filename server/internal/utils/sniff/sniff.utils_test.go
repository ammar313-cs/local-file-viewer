package sniff

import "testing"

func TestLooksLikeText(t *testing.T) {
	cases := map[string]struct {
		head []byte
		want bool
	}{
		"empty":             {nil, true},
		"ascii code":        {[]byte("package main\n\nfunc main() {}\n"), true},
		"utf8 urdu":         {[]byte("سلام دنیا\n"), true},
		"utf16 bom":         {[]byte{0xFF, 0xFE, 'a', 0}, true},
		"nul byte":          {[]byte("PK\x03\x04\x00\x00"), false},
		"latin1 text":       {[]byte("caf\xe9 au lait, cr\xe8me br\xfbl\xe9e\n"), true},
		"control bytes":     {[]byte("\x01\x02\x03\x04\x05\x06\x07\x08\x0e\x0f"), false},
		"cut multibyte end": {append([]byte("hello "), 0xD8), true},
	}
	for name, testCase := range cases {
		if got := LooksLikeText(testCase.head); got != testCase.want {
			t.Errorf("%s: got %v, want %v", name, got, testCase.want)
		}
	}
}
