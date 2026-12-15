/**
 * @file Owns the licence check of the web build: which packages are in the bundle, their licences, and the
 * reports. The functions keep no state.
 */

import fs from 'node:fs';
import path from 'node:path';
import { LICENCE_FILE_PATTERN, NODE_MODULES, PERMISSIVE_LICENCES, VERIFIED_PACKAGE_LICENCES } from './build.types.mjs';

/**
 * Returns the package name of a bundled file path.
 *
 * @param {string} inputPath - a path from the esbuild metafile, relative to the web folder.
 * @returns {string | null} the package name, for example "@shikijs/core". Null for project source files.
 * @complexity O(n) time, O(n) space in the path length.
 */
export function packageOfInput(inputPath) {
  const parts = inputPath.split(/[\\/]/);
  const index = parts.lastIndexOf('node_modules');
  if (index === -1) {
    return null;
  }
  return parts[index + 1].startsWith('@') ? `${parts[index + 1]}/${parts[index + 2]}` : parts[index + 1];
}

/**
 * Reads the licence expression of a package.
 *
 * @param {object} manifest - the package.json content.
 * @returns {string} the SPDX expression, or "UNKNOWN".
 * @complexity O(1) time, O(1) space.
 */
export function licenceOfManifest(manifest) {
  const declared = manifest.license ?? manifest.licenses;
  if (typeof declared === 'string') {
    return declared;
  }
  const list = Array.isArray(declared) ? declared : [declared].filter(Boolean);
  return list.map((entry) => entry.type || entry).join(' OR ') || 'UNKNOWN';
}

/**
 * Uses the licence file of a package when its package.json declares no licence.
 *
 * @param {string} name - the package name.
 * @param {string} declared - the licence from package.json, or "UNKNOWN".
 * @param {string[]} texts - the licence file texts of the package.
 * @returns {string} the declared licence; or the verified licence when the declared one is "UNKNOWN" and a licence
 * file matches the verified pattern; otherwise "UNKNOWN", which stops the build.
 * @businessLogic Only packages in VERIFIED_PACKAGE_LICENCES get this treatment, and only while their file text
 * still matches. A package that changes its licence file stops the build again.
 * @complexity O(t) time in the licence texts, O(1) space.
 */
export function licenceFromFiles(name, declared, texts) {
  const verified = VERIFIED_PACKAGE_LICENCES.get(name);
  if (declared !== 'UNKNOWN' || !verified) {
    return declared;
  }
  return texts.some((text) => verified.textPattern.test(text)) ? verified.licence : declared;
}

/**
 * Chooses a permissive licence from an SPDX expression.
 *
 * @param {string} expression - for example "(MIT OR GPL-3.0-or-later)" or "Apache-2.0".
 * @returns {string | null} the permissive choice, or null when the expression has none. An "AND" expression
 * passes only when every part is permissive; then the whole expression is returned.
 * @complexity O(n) time, O(n) space in the expression.
 */
export function permissiveChoice(expression) {
  const plain = expression.replace(/[()]/g, '').trim();
  if (/\sAND\s/.test(plain)) {
    return plain.split(/\s+AND\s+/).every((part) => PERMISSIVE_LICENCES.has(part)) ? plain : null;
  }
  return plain.split(/\s+OR\s+/).find((part) => PERMISSIVE_LICENCES.has(part)) || null;
}

/**
 * Reads the name, version, licence and licence texts of each package.
 *
 * @param {string[]} names - the package names.
 * @returns {{name: string, version: string, expression: string, choice: string | null, texts: string[]}[]} the
 * packages, sorted by name.
 * @complexity O(p) file reads, O(total licence text) space.
 */
export function describePackages(names) {
  return [...new Set(names)].sort().map((name) => {
    const folder = path.join(NODE_MODULES, name);
    const manifest = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
    const texts = fs.readdirSync(folder).filter((file) => LICENCE_FILE_PATTERN.test(file))
      .map((file) => fs.readFileSync(path.join(folder, file), 'utf8'));
    const expression = licenceFromFiles(name, licenceOfManifest(manifest), texts);
    return { name, version: manifest.version, expression, choice: permissiveChoice(expression), texts };
  });
}

/**
 * Builds the Markdown licence report.
 *
 * @param {ReturnType<typeof describePackages>} packages - the packages.
 * @param {string[]} excludedGrammars - the grammars that the build replaced, with their licence.
 * @returns {string} the report text.
 * @complexity O(p + g) time and space.
 */
export function buildLicenceReport(packages, excludedGrammars) {
  const rows = packages.map((described) => `| ${described.name} | ${described.version} | ${described.expression} | ${described.choice} |`);
  return [
    '# Licences of the Local File Viewer', '',
    'The web build writes this file. Do not edit it by hand. Run `npm run build` in `web/` to make it again.', '',
    'The build stops when a bundled package has no permissive licence choice.', '',
    '## Server', '',
    'The Go server uses only the Go standard library (BSD-3-Clause). `server/go.mod` has no `require` lines.', '',
    '## Browser packages in the bundle', '',
    '| Package | Version | Declared licence | Licence used |', '| --- | --- | --- | --- |', ...rows, '',
    '## Code grammars left out of the build', '',
    'These Shiki grammars have a GPL, MPL or unknown licence. Their files show as plain text.', '',
    ...excludedGrammars.map((entry) => `- ${entry}`), '',
    '## Other parts left out', '',
    '- `elkjs` (EPL-2.0 OR GPL-3.0-or-later), the optional ELK layout of Mermaid. A stub replaces it.',
    '- All Shiki colour themes except `github-light` (MIT).', '',
  ].join('\n');
}

/**
 * Builds the third-party notice text with the full licence texts.
 *
 * @param {ReturnType<typeof describePackages>} packages - the packages.
 * @returns {string} the notice text.
 * @complexity O(total licence text) time and space.
 */
export function buildNoticeText(packages) {
  return packages.map((described) => [`==== ${described.name} ${described.version} (${described.choice}) ====`, ...(described.texts.length ? described.texts : ['(no licence file in the package)'])].join('\n\n')).join('\n\n');
}
