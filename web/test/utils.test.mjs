/**
 * @file Unit tests of the pure browser utilities: renderer choice, paths, routes, hex, sheets, code text,
 * Markdown front matter and the build licence rule.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { licenceFromFiles, permissiveChoice, packageOfInput } from '../build/licence.utils.mjs';
import { rawUrl } from '../src/utils/api/api.utils.js';
import { countLines, formatMinifiedJson, stripAnsi } from '../src/utils/code/code.utils.js';
import { sortEntries, summariseEntries } from '../src/utils/folder/folder.utils.js';
import { formatBytes, isNonFileLink, linkPath, parentPath, resolvePath } from '../src/utils/format/format.utils.js';
import { formatHexDump } from '../src/utils/hex/hex.utils.js';
import { splitFrontMatter } from '../src/utils/markdown/markdown.utils.js';
import { readRoute, viewHref } from '../src/utils/route/route.utils.js';
import { entryKindGroup, isSecretFile, listViews, selectCodeLanguage, selectDefaultRenderer, selectRenderer } from '../src/utils/select/select.utils.js';
import { columnName, formatCell } from '../src/utils/sheet/sheet.utils.js';
import { visibleRoots } from '../src/utils/roots/roots.utils.js';
import { fileSignature, listingSignature } from '../src/utils/refresh/refresh.utils.js';

const file = (name, isText, conversion) => ({ name, ext: name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '', isText, conversion });

describe('renderer choice', () => {
  it('hides secret files first', () => {
    assert.equal(selectDefaultRenderer(file('.env.local', true)), 'secret');
    assert.equal(selectDefaultRenderer(file('id_rsa', true)), 'secret');
    assert.equal(selectDefaultRenderer(file('server.pem', true)), 'secret');
    assert.equal(selectDefaultRenderer(file('id_dsa', true)), 'secret');
    assert.equal(selectDefaultRenderer(file('id_ed25519_sk.pub', true)), 'secret');
    assert.equal(isSecretFile(file('notes.md', true)), false);
    assert.equal(selectDefaultRenderer(file('auth.json', true)), 'secret');
    assert.equal(selectDefaultRenderer(file('AUTH.JSON', true)), 'secret');
    assert.equal(selectDefaultRenderer(file('config.json', true)), 'code');
  });
  it('treats a text .key as a secret and a binary .key as Keynote', () => {
    assert.equal(selectDefaultRenderer(file('private.key', true)), 'secret');
    assert.equal(selectDefaultRenderer(file('Talk.key', false)), 'office');
  });
  it('uses the extension table, then text or hex', () => {
    assert.equal(selectDefaultRenderer(file('README.md', true)), 'markdown');
    assert.equal(selectDefaultRenderer(file('deck.pptx', false)), 'office');
    assert.equal(selectDefaultRenderer(file('main.ts', true)), 'code');
    assert.equal(selectDefaultRenderer(file('LICENSE', true)), 'code');
    assert.equal(selectDefaultRenderer(file('blob.bin', false)), 'hex');
  });
  it('offers the LibreOffice view only when the server converts to PDF', () => {
    assert.deepEqual(listViews(file('letter.docx', false, 'pdf'), 'docx'), ['docx', 'office', 'hex']);
    assert.deepEqual(listViews(file('letter.docx', false, ''), 'docx'), ['docx', 'hex']);
    assert.deepEqual(listViews(file('blob.bin', false), 'hex'), ['hex']);
  });
  it('ignores a requested view that the file does not have', () => {
    const picked = selectRenderer(file('photo.png', false), 'code');
    assert.equal(picked.key, 'image');
    assert.equal(picked.isRequestIgnored, true);
    assert.equal(selectRenderer(file('README.md', true), 'code').key, 'code');
  });
  it('chooses code languages by name and extension', () => {
    assert.equal(selectCodeLanguage('Dockerfile', ''), 'dockerfile');
    assert.equal(selectCodeLanguage('.env.production', '.production'), 'dotenv');
    assert.equal(selectCodeLanguage('app.tsx', '.tsx'), 'tsx');
    assert.equal(selectCodeLanguage('notes.unknownext', '.unknownext'), 'text');
  });
  it('colours folder entries by kind', () => {
    assert.equal(entryKindGroup({ name: 'a', ext: '', isDir: true }), 'folder');
    assert.equal(entryKindGroup({ name: 'a.pdf', ext: '.pdf', isDir: false }), 'pdf');
    assert.equal(entryKindGroup({ name: 'a.go', ext: '.go', isDir: false }), 'code');
    assert.equal(entryKindGroup({ name: 'a.qqq', ext: '.qqq', isDir: false }), 'file');
  });
});

describe('root reach', () => {
  const roots = [{ key: 'desktop' }, { key: 'private', isIsolated: true }, { key: 'documents' }];
  it('shows only the isolated root in a tab opened from it', () => {
    assert.deepEqual(visibleRoots(roots, roots[1]).map((root) => root.key), ['private']);
  });
  it('shows every root in a tab opened from a non-isolated root or on the start page', () => {
    assert.deepEqual(visibleRoots(roots, roots[0]).map((root) => root.key), ['desktop', 'private', 'documents']);
    assert.deepEqual(visibleRoots(roots, null).map((root) => root.key), ['desktop', 'private', 'documents']);
  });
});

describe('paths and routes', () => {
  it('resolves relative links like a browser', () => {
    assert.equal(resolvePath('/a/b', '../c/d.png'), '/a/c/d.png');
    assert.equal(resolvePath('/a/b', './x.md'), '/a/b/x.md');
    assert.equal(resolvePath('/a/b', '/abs/y.md'), '/abs/y.md');
    assert.equal(resolvePath('/a', '../../../z'), '/z');
  });
  it('separates file links from web links and anchors', () => {
    assert.equal(isNonFileLink('https://example.com'), true);
    assert.equal(isNonFileLink('mailto:a@b.c'), true);
    assert.equal(isNonFileLink('#top'), true);
    assert.equal(isNonFileLink('docs/a.md'), false);
    assert.equal(linkPath('my%20file.md#part'), 'my file.md');
    assert.equal(linkPath('bad%zz.md'), 'bad%zz.md');
  });
  it('round-trips paths with spaces, # and ? through the address', () => {
    const path = '/Users/me/My Folder/a #1?.md';
    assert.deepEqual(readRoute(new URL(`http://127.0.0.1:47821${viewHref(path, 'code')}`)), { path, viewAs: 'code' });
    assert.equal(rawUrl('/a b/c#d.md'), '/raw/a%20b/c%23d.md');
    assert.equal(parentPath('/a/b/c.md'), '/a/b');
    assert.equal(parentPath('/a'), '/');
  });
});

describe('formats', () => {
  it('formats sizes', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(1023), '1023 B');
    assert.equal(formatBytes(1536), '1.5 KB');
    assert.equal(formatBytes(5 * 1024 ** 3), '5.0 GB');
  });
  it('writes a hex dump with offset, hex and ASCII', () => {
    const dump = formatHexDump(new Uint8Array([0x48, 0x69, 0x00, 0xff]));
    assert.equal(dump, `00000000  48 69 00 ff${' '.repeat(36)}  Hi..`);
  });
  it('names spreadsheet columns', () => {
    assert.deepEqual([0, 25, 26, 701, 702].map(columnName), ['A', 'Z', 'AA', 'ZZ', 'AAA']);
    assert.equal(formatCell(null), '');
    assert.equal(formatCell(new Date('2026-12-07T00:00:00.000Z')), '2026-12-07');
    assert.equal(formatCell(new Uint8Array(3)), '[3 bytes]');
  });
  it('reformats only minified JSON', () => {
    assert.equal(formatMinifiedJson('{"a":1}', 'json').isReformatted, true);
    assert.equal(formatMinifiedJson('{"a":1}', 'yaml').isReformatted, false);
    assert.equal(formatMinifiedJson('{bad', 'json').isReformatted, false);
    assert.equal(countLines('a\nb\nc'), 3);
    assert.equal(countLines(''), 1);
    assert.equal(stripAnsi('\u001b[31mred\u001b[0m'), 'red');
  });
  it('splits Markdown front matter', () => {
    assert.deepEqual(splitFrontMatter('---\ntitle: X\n---\n# Body'), { frontMatter: 'title: X', body: '# Body' });
    assert.deepEqual(splitFrontMatter('# No front matter'), { frontMatter: '', body: '# No front matter' });
  });
  it('sorts folders first and counts entries', () => {
    const entries = [
      { name: 'b.md', isDir: false, size: 5, modified: '2026-01-02T00:00:00Z' },
      { name: 'A', isDir: true, size: 0, modified: '2026-01-01T00:00:00Z' },
      { name: 'a10.md', isDir: false, size: 50, modified: '2026-01-03T00:00:00Z' },
      { name: 'a9.md', isDir: false, size: 7, modified: '2026-01-01T00:00:00Z' },
    ];
    assert.deepEqual(sortEntries(entries, 'name').map((entry) => entry.name), ['A', 'a9.md', 'a10.md', 'b.md']);
    assert.deepEqual(sortEntries(entries, 'size').map((entry) => entry.name), ['A', 'a10.md', 'a9.md', 'b.md']);
    assert.deepEqual(summariseEntries(entries), { folders: 1, files: 3, bytes: 62 });
  });
});

describe('build licence rule', () => {
  it('takes the permissive choice of an OR licence', () => {
    assert.equal(permissiveChoice('(MIT OR GPL-3.0-or-later)'), 'MIT');
    assert.equal(permissiveChoice('(MPL-2.0 OR Apache-2.0)'), 'Apache-2.0');
    assert.equal(permissiveChoice('EPL-2.0 OR GPL-3.0-or-later'), null);
    assert.equal(permissiveChoice('GPL-3.0'), null);
    assert.equal(permissiveChoice('MIT AND ISC'), 'MIT AND ISC');
    assert.equal(permissiveChoice('MIT AND GPL-2.0'), null);
  });
  it('uses a verified licence file only when package.json has no licence', () => {
    assert.equal(licenceFromFiles('khroma', 'UNKNOWN', ['The MIT License (MIT)\n...']), 'MIT');
    assert.equal(licenceFromFiles('khroma', 'UNKNOWN', ['GNU GENERAL PUBLIC LICENSE']), 'UNKNOWN');
    assert.equal(licenceFromFiles('other', 'UNKNOWN', ['The MIT License (MIT)']), 'UNKNOWN');
    assert.equal(licenceFromFiles('khroma', 'Apache-2.0', []), 'Apache-2.0');
  });
  it('finds the package of a bundled path', () => {
    assert.equal(packageOfInput('node_modules/@shikijs/core/dist/index.mjs'), '@shikijs/core');
    assert.equal(packageOfInput('node_modules/a/node_modules/b/x.js'), 'b');
    assert.equal(packageOfInput('src/main.js'), null);
  });
});

describe('live check signatures', () => {
  const entries = [{ name: 'a.md', size: 5, modified: '2026-12-07T00:00:00Z' }];
  it('changes when a folder gets a new entry or an entry changes', () => {
    const before = listingSignature(entries);
    assert.equal(listingSignature([...entries]), before);
    assert.notEqual(listingSignature([...entries, { name: 'b.md', size: 1, modified: '2026-12-07T00:00:01Z' }]), before);
    assert.notEqual(listingSignature([{ ...entries[0], size: 6 }]), before);
    assert.equal(listingSignature([]), '');
  });
  it('changes when a file changes', () => {
    assert.notEqual(fileSignature({ size: 5, modified: 'x' }), fileSignature({ size: 5, modified: 'y' }));
    assert.equal(fileSignature({ size: 5, modified: 'x' }), fileSignature({ size: 5, modified: 'x' }));
  });
});
