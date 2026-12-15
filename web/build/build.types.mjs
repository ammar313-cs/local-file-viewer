/**
 * @file Owns the constants of the web build: paths, the licence rules and the files copied next to the bundles.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The web folder. */
export const WEB_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The project root folder. */
export const PROJECT_DIR = path.resolve(WEB_DIR, '..');

/** The folder that the Go server embeds. */
export const DIST_DIR = path.join(PROJECT_DIR, 'server', 'internal', 'assets', 'dist');

/**
 * The folder where the build writes first. It replaces DIST_DIR only after every step passes, so a failed web
 * build never leaves DIST_DIR empty and never breaks the Go build.
 */
export const STAGING_DIR = path.join(PROJECT_DIR, 'server', 'internal', 'assets', 'dist-staging');

/** The folder of the bundles inside STAGING_DIR. After the swap the server serves it at /assets/. */
export const ASSETS_DIR = path.join(STAGING_DIR, 'assets');

/** The installed packages. */
export const NODE_MODULES = path.join(WEB_DIR, 'node_modules');

/** Package licences that are permissive. An "OR" expression passes when one choice is here. */
export const PERMISSIVE_LICENCES = new Set([
  'MIT', 'MIT-0', 'ISC', '0BSD', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'Unlicense', 'CC0-1.0', 'Zlib', 'BlueOak-1.0.0',
]);

/** Grammar licences that are permissive. */
export const PERMISSIVE_GRAMMAR_LICENCES = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC']);

/**
 * Grammars without an SPDX licence in the tm-grammars data whose source states a permissive grant.
 * Evidence: the README of each textmate/<name>.tmbundle repository (read on 7 December 2026) says
 * "Permission to copy, use, modify, sell and distribute this software is granted."
 */
export const VERIFIED_GRAMMAR_GRANTS = new Map([
  ['yaml', 'textmate/yaml.tmbundle README grant'], ['toml', 'textmate/toml.tmbundle README grant'],
  ['ssh-config', 'textmate/ssh-config.tmbundle README grant'], ['applescript', 'textmate/applescript.tmbundle README grant'],
  ['po', 'textmate/gettext.tmbundle README grant'],
]);

/** The grammar licence data file. */
export const GRAMMAR_LICENCES_FILE = path.join(WEB_DIR, 'licences', 'grammar-licences.json');

/** The Shiki grammar files. The stub plugin reads paths that match this pattern. */
export const GRAMMAR_FILE_PATTERN = /[\\/]@shikijs[\\/]langs[\\/]dist[\\/]([^\\/]+)\.mjs$/;

/** The ELK layout import of Mermaid. ELK has an EPL-2.0 OR GPL-3.0 licence, so the build replaces it. */
export const ELK_IMPORT_PATTERN = /^elkjs(\/.*)?$/;

/** The replacement module of ELK. A diagram with "layout: elk" fails with this clear message. */
export const ELK_STUB_SOURCE = `export default class ElkNotIncluded {
  layout() { return Promise.reject(new Error('The ELK layout is not in this build because of its EPL/GPL licence. Remove "layout: elk" to use the default layout.')); }
}`;

/** Files copied from node_modules into ASSETS_DIR: [source below node_modules, target below ASSETS_DIR]. */
export const COPIED_ASSETS = [
  ['pdfjs-dist/legacy/build/pdf.worker.mjs', 'pdfjs/pdf.worker.mjs'],
  ['pdfjs-dist/cmaps', 'pdfjs/cmaps'],
  ['pdfjs-dist/standard_fonts', 'pdfjs/standard_fonts'],
  ['pdfjs-dist/wasm', 'pdfjs/wasm'],
  ['sql.js/dist/sql-wasm-browser.wasm', 'sql-wasm-browser.wasm'],
];

/** Packages whose files are copied, not bundled. The licence check adds them to the report. */
export const COPIED_PACKAGES = ['pdfjs-dist', 'sql.js'];

/** Licence files in a package folder. */
export const LICENCE_FILE_PATTERN = /^(licen[cs]e|copying|notice)(\..*)?$/i;

/** The esbuild options that do not depend on paths. */
export const ESBUILD_OPTIONS = {
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'browser',
  minify: true,
  legalComments: 'none',
  target: ['es2022', 'chrome120', 'safari17', 'firefox121'],
  loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file', '.svg': 'file', '.png': 'file', '.gif': 'file' },
  entryNames: '[name]',
  chunkNames: 'chunks/[name]-[hash]',
  assetNames: 'files/[name]-[hash]',
  define: { 'process.env.NODE_ENV': '"production"' },
  // jszip's package main is its Node build; its browser build has no Node stream code.
  alias: { jszip: 'jszip/dist/jszip.min.js' },
  // Class names stay in the bundle, so log lines say "PdfRenderer.mount failed", not "_e.mount failed".
  keepNames: true,
  metafile: true,
  logLevel: 'warning',
};

/** The module that gives browser code the Node Buffer global. */
export const BUFFER_SHIM = path.join(WEB_DIR, 'build', 'buffer-shim.mjs');

/**
 * Packages whose package.json has no licence field, with the licence that their bundled licence file states.
 * The build uses the entry only when the licence file matches the pattern, so a changed file stops the build.
 * khroma 2.1.0 (a Mermaid dependency) ships "license" with the text "The MIT License (MIT)".
 */
export const VERIFIED_PACKAGE_LICENCES = new Map([
  ['khroma', { licence: 'MIT', textPattern: /^The MIT License/ }],
]);
