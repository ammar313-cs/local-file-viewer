# Local File Viewer

Local File Viewer is a small program that shows the files in your folders in a web browser. It runs only on
your own computer. It listens on `127.0.0.1` and serves nothing to the network.

The program has two parts:

- A browser front end. It renders each file type: code with syntax colour, Markdown, Mermaid diagrams, PDF,
  spreadsheets, SQLite, e-mail, images, media and archives.
- A Go server. It reads files from the folders you allow, converts some types on request, and serves the
  front end. The build embeds the front end into the server, so the installed program is one binary.

On macOS the server runs as a `launchd` user agent with socket activation. `launchd` holds the port while no
process runs. The first request starts the program. The program exits when no browser tab uses it.

## Security model

- The server binds to `127.0.0.1` only. It accepts the `Host` names `127.0.0.1` and `localhost`, so a remote
  name cannot reach it (DNS-rebinding guard).
- API and raw-file requests must carry a trusted `Sec-Fetch-Site` value, so another web page cannot call the
  API from your browser.
- An HTML file opens in a sealed frame at an opaque origin. Its scripts run, but they cannot call the API or
  read other files.
- The server never sends the content of a login-token file (for example `auth.json` or a credentials file).
- The server refuses any path outside the configured roots.

## Roots

A "root" is a folder tree the viewer may serve. Each root has a key, a label, a home-relative path and a theme.
A root can be marked isolated: an isolated root hides every other root, so its pages never link another root.

The default roots are `Desktop` and `Documents`. To serve other folders, edit `DefaultRoots` in
`server/internal/types/config.types.go`, or pass your own roots to the server.

## Architecture

```mermaid
flowchart LR
    SRC["web/src<br/>front-end source"] -- "node web/build.mjs (esbuild)" --> DIST["server/internal/assets/dist<br/>bundle"]
    DIST -- "go:embed" --> BIN["file-viewer<br/>Go binary"]
    LAUNCHD["launchd user agent<br/>holds 127.0.0.1:47821"] -- "socket activation" --> BIN
    BROWSER["Browser"] -- "http on 127.0.0.1" --> BIN
    BIN -- "reads allowed roots" --> FILES["Your files"]
```

The front end is built first, because the Go server embeds the built bundle with `//go:embed`. A build with no
bundle present does not compile.

## Build

You need Node.js and Go.

1. Install the front-end packages: `npm --prefix web ci`
2. Build the front end into the server: `node web/build.mjs`
3. Build the server: `cd server && go build ./cmd/viewer`

## Test

1. Build the front end first (step 2 above), so the embedded bundle exists.
2. Go tests: `cd server && go test ./...`
3. Front-end tests: `npm --prefix web test`

## Install (macOS)

`install/install.sh` builds the program and installs it as a socket-activated `launchd` user agent for the
current user. It uses no `sudo` and changes only files of the current user. `install/uninstall.sh` removes it.

## Licences

Third-party licences are listed in `LICENSES.md`. The repository code is under the licence in `LICENSE`.
