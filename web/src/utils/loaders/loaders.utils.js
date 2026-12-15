/**
 * @file Owns the on-demand loads of the large libraries. Each import() becomes its own bundle part, so the
 * tab downloads and holds a library only when a file of that type opens.
 */

import { ASSET_PATHS } from '../../types/viewer.types.js';

/**
 * Returns the default value of a CommonJS module that was loaded with import().
 *
 * @param {{default: any}} namespace - the module namespace.
 * @returns {any} exports.default for a module compiled from ES syntax (it sets __esModule), otherwise module.exports.
 * @businessLogic web/package.json has "type": "module", so esbuild puts module.exports on "default".
 * @complexity O(1) time, O(1) space.
 */
export function commonJsDefault(namespace) {
  const exported = namespace.default;
  return exported && exported.__esModule ? exported.default : exported;
}

/**
 * Loads pdf.js and its viewer parts, and points pdf.js to its worker in /assets.
 *
 * @returns {Promise<{pdfjs: object, viewerModule: object}>} the two modules.
 * @businessLogic pdf_viewer.mjs reads globalThis.pdfjsLib, so the core module must be set there first. The legacy
 * build is used because the modern build needs very new browser features (Map.getOrInsertComputed) and fails in
 * older Chrome, Safari and Firefox versions.
 * @complexity O(1) time, O(1) space, plus the download.
 */
export async function loadPdf() {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = ASSET_PATHS.pdfWorker;
  globalThis.pdfjsLib = pdfjs;
  const viewerModule = await import('pdfjs-dist/legacy/web/pdf_viewer.mjs');
  return { pdfjs, viewerModule };
}

/**
 * Loads docx-preview.
 *
 * @returns {Promise<{renderAsync: Function}>} the module.
 * @complexity O(1) time, O(1) space, plus the download.
 */
export async function loadDocx() {
  return import('docx-preview');
}

/**
 * Loads SheetJS.
 *
 * @returns {Promise<object>} the XLSX module.
 * @complexity O(1) time, O(1) space, plus the download.
 */
export async function loadSheet() {
  return import('xlsx');
}

/**
 * Loads sql.js and its WebAssembly file from /assets.
 *
 * @returns {Promise<{Database: Function}>} the initialised sql.js module.
 * @complexity O(1) time, O(1) space, plus the download.
 */
export async function loadSqlite() {
  const initSqlJs = commonJsDefault(await import('sql.js'));
  return initSqlJs({ locateFile: () => ASSET_PATHS.sqlWasm });
}

/**
 * Loads DOMPurify.
 *
 * @returns {Promise<{sanitize: Function}>} the sanitizer.
 * @complexity O(1) time, O(1) space, plus the download.
 */
export async function loadPurify() {
  return (await import('dompurify')).default;
}

/**
 * Loads Mermaid.
 *
 * @returns {Promise<{default: object}>} the module.
 * @complexity O(1) time, O(1) space, plus the download.
 */
export async function loadMermaid() {
  return import('mermaid');
}

/**
 * Loads the Shiki core, its JavaScript regular-expression engine, the language table and the light theme.
 *
 * @returns {Promise<{createHighlighterCore: Function, createJavaScriptRegexEngine: Function,
 *   bundledLanguages: Record<string, Function>, theme: object}>} the parts.
 * @businessLogic Only "github-light" is imported, so no other theme (some have a GPL licence) enters the bundle.
 * @complexity O(1) time, O(1) space, plus the download.
 */
export async function loadShiki() {
  const [core, engine, languages, theme] = await Promise.all([
    import('shiki/core'), import('shiki/engine/javascript'), import('shiki/langs'), import('@shikijs/themes/github-light'),
  ]);
  return {
    createHighlighterCore: core.createHighlighterCore, createJavaScriptRegexEngine: engine.createJavaScriptRegexEngine,
    bundledLanguages: languages.bundledLanguages, theme: theme.default,
  };
}

/**
 * Loads markdown-it, its KaTeX plugin and DOMPurify.
 *
 * @returns {Promise<{MarkdownIt: Function, katexPlugin: Function, purify: object}>} the parts.
 * @complexity O(1) time, O(1) space, plus the download.
 */
export async function loadMarkdownParts() {
  const [markdownIt, katex, purify] = await Promise.all([import('markdown-it'), import('@vscode/markdown-it-katex'), loadPurify()]);
  return { MarkdownIt: markdownIt.default, katexPlugin: commonJsDefault(katex), purify };
}

/**
 * Loads postal-mime, the .eml parser.
 *
 * @returns {Promise<object>} the PostalMime class.
 * @complexity O(1) time, O(1) space, plus the download.
 */
export async function loadPostalMime() {
  return (await import('postal-mime')).default;
}

/**
 * Loads msgreader, the Outlook .msg parser.
 *
 * @returns {Promise<Function>} the MsgReader class.
 * @complexity O(1) time, O(1) space, plus the download.
 */
export async function loadMsgReader() {
  return commonJsDefault(await import('@kenjiuno/msgreader'));
}
