/**
 * @file Owns every constant, limit and lookup table of the viewer page. It holds no behaviour.
 */

/** API routes of the viewer server. */
export const ROUTES = Object.freeze({
  view: '/view',
  raw: '/raw',
  info: '/api/info',
  list: '/api/list',
  roots: '/api/roots',
  search: '/api/search',
  archive: '/api/archive',
  convert: '/api/convert',
  presence: '/api/presence',
  log: '/api/log',
  open: '/api/open',
});

/** Paths of the files that the web build copies next to the bundles. */
export const ASSET_PATHS = Object.freeze({
  pdfWorker: '/assets/pdfjs/pdf.worker.mjs',
  pdfCMaps: '/assets/pdfjs/cmaps/',
  pdfStandardFonts: '/assets/pdfjs/standard_fonts/',
  pdfWasm: '/assets/pdfjs/wasm/',
  sqlWasm: '/assets/sql-wasm-browser.wasm',
});

/** Size and count limits. They keep the tab's memory small on very large files. */
export const LIMITS = Object.freeze({
  /** Text above this size is read only in part. */
  fullTextBytes: 5 * 1024 * 1024,
  /** The part of a large text file that is read. */
  partialTextBytes: 2 * 1024 * 1024,
  /** Text above this size shows without colours, because colouring is slow. */
  highlightBytes: 400 * 1024,
  /** Bytes shown in the hex view. */
  hexBytes: 64 * 1024,
  /** Rows read from each sheet. */
  sheetRows: 5000,
  /** Rows shown from each SQLite table. */
  sqliteRows: 200,
  /** SQLite files above this size are not loaded into the tab. */
  sqliteBytes: 300 * 1024 * 1024,
  /** Log lines kept before a send. */
  logBatchSize: 20,
  /** Milliseconds between log sends. */
  logFlushMs: 2000,
  /** Milliseconds before the first WebSocket reconnect. It doubles up to the maximum. */
  presenceRetryMs: 1000,
  presenceRetryMaxMs: 15000,
  /** Characters typed before the sidebar search asks the server. */
  searchMinChars: 2,
  /**
   * While the tab is visible, the shown folder or file is checked this often, so a new or changed file shows
   * without a reload. One small request each time; a hidden tab makes no requests.
   */
  liveCheckMs: 4000,
  /** At most this many open sidebar folders are listed again when the tab comes back or on Reload. */
  treeRefreshFolders: 12,
});

/** Theme of each root. The page sets html[data-theme] to one of these. */
export const THEMES = Object.freeze({ library: 'library', gold: 'gold' });

/** The Shiki colour theme for code. */
export const CODE_THEME = 'github-light';

/** Renderer keys. Each key has one renderer class in the renderer factory. */
export const RENDERERS = Object.freeze({
  markdown: 'markdown', mermaid: 'mermaid', code: 'code', notebook: 'notebook', pdf: 'pdf', office: 'office',
  docx: 'docx', sheet: 'sheet', image: 'image', convertedImage: 'convertedImage', video: 'video', audio: 'audio',
  convertedAudio: 'convertedAudio', html: 'html', email: 'email', sqlite: 'sqlite', archive: 'archive',
  font: 'font', secret: 'secret', hex: 'hex',
});

/** Renderer for each lower-case extension. Extensions not listed fall back to code (text) or hex (binary). */
export const RENDERER_BY_EXTENSION = Object.freeze({
  '.md': 'markdown', '.markdown': 'markdown', '.mdx': 'markdown', '.mdown': 'markdown', '.mkd': 'markdown',
  '.mmd': 'mermaid', '.mermaid': 'mermaid',
  '.ipynb': 'notebook',
  '.pdf': 'pdf',
  '.pptx': 'office', '.ppt': 'office', '.pps': 'office', '.ppsx': 'office', '.pptm': 'office', '.odp': 'office',
  '.doc': 'office', '.dot': 'office', '.rtf': 'office', '.odt': 'office', '.pages': 'office', '.wpd': 'office',
  '.numbers': 'office', '.odg': 'office', '.vsd': 'office', '.vsdx': 'office',
  '.docx': 'docx', '.docm': 'docx', '.dotx': 'docx',
  '.xlsx': 'sheet', '.xlsm': 'sheet', '.xls': 'sheet', '.ods': 'sheet', '.csv': 'sheet', '.tsv': 'sheet',
  '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.jfif': 'image', '.gif': 'image', '.webp': 'image',
  '.avif': 'image', '.bmp': 'image', '.ico': 'image', '.svg': 'image', '.apng': 'image',
  '.heic': 'convertedImage', '.heif': 'convertedImage', '.tif': 'convertedImage', '.tiff': 'convertedImage',
  '.psd': 'convertedImage',
  '.mp4': 'video', '.m4v': 'video', '.webm': 'video', '.mov': 'video', '.ogv': 'video',
  '.mp3': 'audio', '.wav': 'audio', '.m4a': 'audio', '.aac': 'audio', '.ogg': 'audio', '.oga': 'audio',
  '.opus': 'audio', '.flac': 'audio', '.weba': 'audio',
  '.aiff': 'convertedAudio', '.aif': 'convertedAudio', '.aifc': 'convertedAudio', '.caf': 'convertedAudio',
  '.html': 'html', '.htm': 'html', '.xhtml': 'html',
  '.msg': 'email', '.eml': 'email',
  '.db': 'sqlite', '.sqlite': 'sqlite', '.sqlite3': 'sqlite', '.db3': 'sqlite',
  '.zip': 'archive', '.whl': 'archive', '.jar': 'archive', '.vsix': 'archive', '.nupkg': 'archive',
  '.tar': 'archive', '.tgz': 'archive', '.gz': 'archive',
  '.ttf': 'font', '.otf': 'font', '.woff': 'font', '.woff2': 'font',
});

/** Extensions that hold keys or credentials. Their text stays hidden until a click. */
export const SECRET_EXTENSIONS = Object.freeze(new Set(['.pem', '.p8', '.ppk', '.asc', '.gpg']));

/**
 * ".key" is a private key when it is text and a Keynote file when it is binary.
 * The selection rule reads isText to choose between these two renderers.
 */
export const KEY_EXTENSION_RENDERERS = Object.freeze({ text: 'secret', binary: 'office' });

/**
 * Exact file names that hold login tokens (for example auth.json and credential files).
 * The server refuses their content (TokenFileNames in server/internal/types/secrets.types.go), so the page offers no
 * "Show the text" button for them. The names are lower case; the checks compare the lower-case file name.
 */
export const TOKEN_FILE_NAMES = Object.freeze(new Set(['auth.json', '.credentials.json', 'credentials.json']));

/** Name prefixes that hold credentials (.env, .env.local, id_rsa). */
export const SECRET_NAME_PREFIXES = Object.freeze(['.env', 'id_rsa', 'id_dsa', 'id_ed25519', 'id_ecdsa', 'id_xmss', '.npmrc', '.pypirc', '.netrc']);

/** Code language for files without an extension, by exact name. */
export const LANGUAGE_BY_NAME = Object.freeze({
  Dockerfile: 'dockerfile', Containerfile: 'dockerfile', Makefile: 'makefile', makefile: 'makefile',
  GNUmakefile: 'makefile', Vagrantfile: 'ruby', Gemfile: 'ruby', Rakefile: 'ruby', Podfile: 'ruby',
  Brewfile: 'ruby', Justfile: 'just', justfile: 'just', CMakeLists: 'cmake', Jenkinsfile: 'groovy',
  '.gitignore': 'text', '.dockerignore': 'text', '.editorconfig': 'ini', '.npmrc': 'ini', '.prettierrc': 'json',
  '.babelrc': 'json', '.eslintrc': 'json', '.gitattributes': 'text', '.gitmodules': 'ini', '.python-version': 'text',
  '.nvmrc': 'text', CODEOWNERS: 'codeowners', 'CMakeLists.txt': 'cmake',
});

/** Code language for each lower-case extension. Unknown languages show as plain text. */
export const LANGUAGE_BY_EXTENSION = Object.freeze({
  '.py': 'python', '.pyi': 'python', '.pyw': 'python', '.ts': 'typescript', '.mts': 'typescript', '.cts': 'typescript',
  '.tsx': 'tsx', '.js': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript', '.jsx': 'jsx', '.go': 'go',
  '.rs': 'rust', '.dart': 'dart', '.swift': 'swift', '.m': 'objective-c', '.mm': 'objective-cpp', '.h': 'c',
  '.c': 'c', '.cc': 'cpp', '.cpp': 'cpp', '.cxx': 'cpp', '.hpp': 'cpp', '.hh': 'cpp', '.lua': 'lua', '.sh': 'shellscript',
  '.bash': 'shellscript', '.zsh': 'shellscript', '.fish': 'fish', '.ps1': 'powershell', '.psm1': 'powershell',
  '.bat': 'bat', '.cmd': 'bat', '.awk': 'awk', '.sql': 'sql', '.graphql': 'graphql', '.gql': 'graphql',
  '.prisma': 'prisma', '.proto': 'proto', '.tf': 'terraform', '.tfvars': 'terraform', '.hcl': 'hcl', '.nomad': 'hcl',
  '.yaml': 'yaml', '.yml': 'yaml', '.toml': 'toml', '.ini': 'ini', '.cfg': 'ini', '.conf': 'ini', '.properties': 'properties',
  '.xml': 'xml', '.plist': 'xml', '.xib': 'xml', '.storyboard': 'xml', '.xcscheme': 'xml', '.xcworkspacedata': 'xml',
  '.entitlements': 'xml', '.iml': 'xml', '.rdf': 'xml', '.svg': 'xml', '.xsd': 'xml', '.xsl': 'xsl', '.wsdl': 'xml',
  '.css': 'css', '.scss': 'scss', '.sass': 'sass', '.less': 'less', '.json': 'json', '.jsonc': 'jsonc', '.json5': 'json5',
  '.jsonl': 'jsonl', '.ndjson': 'jsonl', '.har': 'json', '.map': 'json', '.tsbuildinfo': 'json', '.geojson': 'json',
  '.dockerfile': 'dockerfile', '.mk': 'makefile', '.cmake': 'cmake', '.rb': 'ruby', '.diff': 'diff', '.patch': 'diff',
  '.jinja': 'jinja', '.jinja2': 'jinja', '.j2': 'jinja', '.hbs': 'handlebars', '.handlebars': 'handlebars',
  '.mako': 'html', '.tpl': 'html', '.tmpl': 'html', '.frag': 'glsl', '.vert': 'glsl', '.glsl': 'glsl', '.wgsl': 'wgsl',
  '.env': 'dotenv', '.example': 'dotenv', '.local': 'dotenv', '.prod': 'dotenv', '.http': 'http', '.rest': 'http',
  '.cypher': 'cypher', '.cql': 'cypher', '.groovy': 'groovy', '.gradle': 'groovy', '.kt': 'kotlin', '.kts': 'kotlin',
  '.java': 'java', '.php': 'php', '.r': 'r', '.pl': 'perl', '.pm': 'perl', '.hs': 'haskell', '.ex': 'elixir',
  '.exs': 'elixir', '.erl': 'erlang', '.zig': 'zig', '.nix': 'nix', '.scala': 'scala', '.vim': 'vim', '.tex': 'latex',
  '.bib': 'bibtex', '.jl': 'julia', '.sol': 'solidity', '.cs': 'csharp', '.fs': 'fsharp', '.vb': 'vb', '.vue': 'vue',
  '.svelte': 'svelte', '.astro': 'astro', '.rst': 'rst', '.adoc': 'asciidoc', '.org': 'org', '.coffee': 'coffee',
  '.clj': 'clojure', '.lisp': 'lisp', '.scm': 'scheme', '.f90': 'fortran-free-form', '.nim': 'nim', '.v': 'v',
  '.cr': 'crystal', '.gleam': 'gleam', '.tcl': 'tcl', '.sv': 'verilog', '.vhd': 'vhdl', '.service': 'ini',
  '.timer': 'ini', '.socket': 'ini', '.lock': 'text', '.sum': 'text', '.mod': 'go', '.spec': 'text', '.csproj': 'xml',
  '.pbxproj': 'text', '.xcconfig': 'ini', '.modulemap': 'text', '.pch': 'c', '.mdc': 'markdown', '.alloy': 'hcl',
  '.nft': 'shellscript', '.iss': 'ini', '.rc': 'shellscript', '.txt': 'text', '.log': 'log', '.out': 'log',
  '.err': 'log', '.srt': 'text', '.vtt': 'text', '.csv': 'csv', '.tsv': 'tsv', '.typ': 'typst', '.kdl': 'kdl',
});

/** Kind label and badge colour group for each renderer key. */
export const KIND_BY_RENDERER = Object.freeze({
  markdown: { label: 'Markdown', group: 'doc' }, mermaid: { label: 'Mermaid diagram', group: 'doc' },
  code: { label: 'Code / text', group: 'code' }, notebook: { label: 'Jupyter notebook', group: 'code' },
  pdf: { label: 'PDF', group: 'pdf' }, office: { label: 'Office document', group: 'office' },
  docx: { label: 'Word document', group: 'office' }, sheet: { label: 'Spreadsheet', group: 'sheet' },
  image: { label: 'Image', group: 'image' }, convertedImage: { label: 'Image', group: 'image' },
  video: { label: 'Video', group: 'media' }, audio: { label: 'Audio', group: 'media' },
  convertedAudio: { label: 'Audio', group: 'media' }, html: { label: 'Web page', group: 'doc' },
  email: { label: 'Email', group: 'doc' }, sqlite: { label: 'SQLite database', group: 'data' },
  archive: { label: 'Archive', group: 'archive' }, font: { label: 'Font', group: 'image' },
  secret: { label: 'Secret / key', group: 'secret' }, hex: { label: 'Binary file', group: 'binary' },
  folder: { label: 'Folder', group: 'folder' },
});

/** Text shown while a converter works, by the server conversion target. */
export const CONVERSION_MESSAGES = Object.freeze({
  pdf: 'LibreOffice is making a PDF copy. The first open of a file takes a few seconds.',
  jpeg: 'macOS is making a JPEG copy of the image.',
  m4a: 'macOS is making an M4A copy of the audio.',
});

/** Actions of the "open outside the browser" buttons. The server accepts only these keys. */
export const OPEN_ACTIONS = Object.freeze({ app: 'app', finder: 'finder' });

/** Log levels that the server accepts. */
export const LOG_LEVELS = Object.freeze({ info: 'info', warn: 'warn', error: 'error' });

/** Byte units for file sizes. */
export const BYTE_UNITS = Object.freeze(['B', 'KB', 'MB', 'GB', 'TB']);

/** The magic bytes at the start of every SQLite 3 file. */
export const SQLITE_MAGIC = 'SQLite format 3';

/** Sort keys of the folder view. */
export const SORT_KEYS = Object.freeze({ name: 'name', size: 'size', modified: 'modified' });

/** The query parameter that asks for a different view of the same file, for example "as=code". */
export const VIEW_AS_PARAM = 'as';

/** The other views that the toolbar offers for each default renderer. "hex" is offered for every file. */
export const ALTERNATIVE_RENDERERS = Object.freeze({
  markdown: ['code'], mermaid: ['code'], notebook: ['code'], docx: ['office'], sheet: ['office', 'code'],
  html: ['code'], email: ['code'], image: ['code'], secret: ['code'], office: [], code: [], pdf: [],
});

/** Labels of the views in the "View as" menu. */
export const VIEW_LABELS = Object.freeze({
  markdown: 'Rendered', code: 'Source text', office: 'PDF (LibreOffice)', docx: 'Document', sheet: 'Cells',
  hex: 'Hex bytes', html: 'Page', image: 'Image', mermaid: 'Diagram', notebook: 'Notebook', email: 'Email',
  pdf: 'PDF', secret: 'Hidden', convertedImage: 'Image', video: 'Video', audio: 'Audio',
  convertedAudio: 'Audio', sqlite: 'Tables', archive: 'Contents', font: 'Specimen',
});

/** Email parsers by extension. The renderer factory maps each key to a parse function. */
export const EMAIL_FORMATS = Object.freeze({ '.eml': 'eml', '.msg': 'msg' });

/** Text of the font specimen. */
export const FONT_SPECIMEN = Object.freeze({
  pangram: 'The quick brown fox jumps over the lazy dog.',
  sizes: [12, 16, 24, 36, 56],
  glyphs: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 .,;:!?\'"()[]{}<>@#$%&*+-=/\\|~^_',
});

/** Folder view layouts. */
export const FOLDER_LAYOUTS = Object.freeze({ grid: 'grid', list: 'list' });

/** Keys of the browser storage entries that keep the folder view choices. */
export const STORAGE_KEYS = Object.freeze({ folderLayout: 'lfv.folderLayout', folderSort: 'lfv.folderSort' });

/** Milliseconds to wait after a key press before the search runs. */
export const SEARCH_DEBOUNCE_MS = 250;

/** Text of the page messages. */
export const MESSAGES = Object.freeze({
  serverUnreachable: 'The viewer server did not answer. Reload the page to start it again.',
  noPath: 'Open a file or a folder from an index page, or choose a folder on the left.',
  partialText: 'This file is large. The first part shows here. Use Download or Open in app for the full file.',
  plainText: 'This file is large, so it shows without colours.',
  sheetRowsCut: 'Only the first rows of each sheet show here.',
  archiveCut: 'The archive has more entries than show here.',
  listCut: 'This folder has more entries than show here.',
  searchCut: 'The search stopped at its limit. Type more of the name to narrow it.',
  secret: 'This file can hold keys or passwords. Its text is hidden until you show it.',
  tokenFile: 'This file holds a login token. The viewer does not show its text. Open it in an editor if you must read it.',
  hexNote: 'This file is not text. The first 64 KB show as bytes.',
  sqliteTooLarge: 'This database is too large to open in the tab. Use Open in app.',
  notSqlite: 'This file is not a SQLite 3 database. Use "View as: Hex bytes" to see its bytes.',
  htmlPage: 'This page runs in a sealed frame. Its scripts work, but they cannot use the viewer or fetch the text of your other files.',
  htmlPageMissing: 'The server sent no page address for this HTML file.',
  copied: 'Path copied.',
});

/**
 * The frame that runs an HTML page. The sandbox has no "allow-same-origin", so the page gets an opaque origin, like a
 * page opened from file://: its scripts run, but it cannot call the viewer API or read the content of other files.
 * Popups may leave the sandbox, so a link to a web site opens normally. "fullscreen" lets a deck fill the screen.
 */
export const PAGE_FRAME = Object.freeze({
  sandbox: 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals allow-downloads',
  allow: 'fullscreen',
});

/**
 * The DOM event that the HTML renderer sends when a link inside the page loads another page in the frame. The header
 * then keeps Back and Forward enabled, because that history entry is not visible to the viewer's Navigation API.
 */
export const PAGE_FRAME_NAVIGATED_EVENT = 'viewer:page-frame-navigated';

/** Number of entries that the folder view adds to the page in one step. */
export const FOLDER_RENDER_BATCH = 400;

/** ARIA and DOM ids of the page parts. */
export const ELEMENT_IDS = Object.freeze({
  brand: 'brand', sidebar: 'sidebar', crumbs: 'crumbs', search: 'search', toolbar: 'toolbar', stage: 'stage', notice: 'notice',
  navBack: 'nav-back', navForward: 'nav-forward', navReload: 'nav-reload',
});

/** The error code of a request that got no answer, because the server stopped or the network failed. */
export const UNREACHABLE_CODE = 'server_unreachable';

/** The error code of the server when a file or folder does not exist (any more). */
export const NOT_FOUND_CODE = 'not_found';

/** Bytes in one row of the hex view. */
export const HEX_BYTES_PER_ROW = 16;

/**
 * Mermaid options. "strict" cleans labels and turns off click actions. Errors return to the page, not into the SVG.
 * Mermaid 12 makes "elk" the default layout, but ELK (EPL/GPL) is not in this build, so the default is "dagre"
 * (MIT). A diagram that asks for "layout: elk" itself gets the stub's clear message.
 */
export const MERMAID_CONFIG = Object.freeze({
  startOnLoad: false,
  layout: 'dagre',
  securityLevel: 'strict',
  theme: 'neutral',
  suppressErrorRendering: true,
  fontFamily: 'ui-sans-serif, -apple-system, "Segoe UI", sans-serif',
});

/** markdown-it options. HTML in Markdown is kept, then cleaned by DOMPurify. */
export const MARKDOWN_OPTIONS = Object.freeze({ html: true, linkify: true, typographer: false, breaks: false });

/** The front matter block at the start of a Markdown file. */
export const FRONT_MATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/** The task-list marker at the start of a list item: "[ ] " or "[x] ". */
export const TASK_MARKER_PATTERN = /^\[([ xX])\]\s/;

/** The most code blocks in one Markdown file that get colours or diagrams. Later blocks show as plain text. */
export const MAX_MARKDOWN_BLOCKS = 300;

/** DOMPurify options for Markdown and notebook HTML. MathML from KaTeX is kept. */
export const SANITIZE_OPTIONS = Object.freeze({ USE_PROFILES: { html: true, svg: true, mathMl: true }, FORBID_TAGS: ['style', 'form'] });

/** docx-preview options. Images become data URLs, which the page CSP allows. Comments stay hidden. */
export const DOCX_OPTIONS = Object.freeze({
  className: 'docx', inWrapper: true, ignoreWidth: false, ignoreHeight: false, breakPages: true,
  ignoreLastRenderedPageBreak: true, useBase64URL: true, renderHeaders: true, renderFooters: true,
  renderFootnotes: true, renderEndnotes: true, renderComments: false, experimental: false,
});

/** SheetJS read options for each source kind. "sheetRows" keeps the tab memory small on large sheets. */
export const SHEET_READ_OPTIONS = Object.freeze({ dense: true, cellDates: true, sheetRows: LIMITS.sheetRows + 1 });

/** The field separator of text tables by extension. */
export const SHEET_SEPARATORS = Object.freeze({ '.csv': ',', '.tsv': '\t' });

/** DOMPurify options for email bodies. Style tags stay, because the body shows in its own sandboxed frame. */
export const EMAIL_SANITIZE_OPTIONS = Object.freeze({ WHOLE_DOCUMENT: true, USE_PROFILES: { html: true } });

/** The SQL that lists the tables and views of a SQLite database, without the internal tables. */
export const SQLITE_LIST_TABLES = "SELECT name, type, sql FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY name LIMIT 500";

/** Renderers that wait for a server conversion. The loading text names the converter for them. */
export const CONVERTING_RENDERERS = Object.freeze(new Set(['office', 'convertedImage', 'convertedAudio']));

/** Milliseconds that a short message stays on screen. */
export const TOAST_MS = 3200;

/** The suffix of the browser tab title. */
export const TITLE_SUFFIX = 'File Viewer';
