/**
 * @file Owns the choice of renderer and code language for a file. All functions are pure.
 */

import {
  ALTERNATIVE_RENDERERS, KEY_EXTENSION_RENDERERS, KIND_BY_RENDERER, LANGUAGE_BY_EXTENSION, LANGUAGE_BY_NAME, RENDERER_BY_EXTENSION,
  RENDERERS, SECRET_EXTENSIONS, TOKEN_FILE_NAMES, SECRET_NAME_PREFIXES,
} from '../../types/viewer.types.js';

/**
 * Reports whether a file can hold keys or passwords.
 *
 * @param {{name: string, ext: string, isText: boolean}} fileInfo - the file info.
 * @returns {boolean} true for ".env*", SSH keys, ".pem" and similar names, and for a ".key" text file.
 * @complexity O(p) time, O(1) space, where p is the number of secret name prefixes.
 */
export function isSecretFile(fileInfo) {
  const hasSecretName = TOKEN_FILE_NAMES.has(fileInfo.name.toLowerCase()) || SECRET_NAME_PREFIXES.some((prefix) => fileInfo.name.startsWith(prefix));
  const isTextKey = fileInfo.ext === '.key' && fileInfo.isText;
  return hasSecretName || isTextKey || SECRET_EXTENSIONS.has(fileInfo.ext);
}

/**
 * Returns the default renderer of a file.
 *
 * @param {{name: string, ext: string, isText: boolean}} fileInfo - the file info.
 * @returns {string} a key of RENDERERS.
 * @businessLogic Secret files come first, so a ".env" file never shows its text by default. Then the extension
 * table decides. A file with an unknown extension shows as code when it is text, and as hex bytes when not.
 * @complexity O(p) time, O(1) space.
 */
export function selectDefaultRenderer(fileInfo) {
  if (isSecretFile(fileInfo)) {
    return RENDERERS.secret;
  }
  if (fileInfo.ext === '.key') {
    return fileInfo.isText ? KEY_EXTENSION_RENDERERS.text : KEY_EXTENSION_RENDERERS.binary;
  }
  const byExtension = RENDERER_BY_EXTENSION[fileInfo.ext];
  if (byExtension) {
    return byExtension;
  }
  return fileInfo.isText ? RENDERERS.code : RENDERERS.hex;
}

/**
 * Reports whether a view can show a file.
 *
 * @param {string} key - a renderer key.
 * @param {{isText: boolean, conversion?: string}} fileInfo - the file info.
 * @returns {boolean} false for "code" on a binary file and for "office" when the server has no PDF conversion.
 * @complexity O(1) time, O(1) space.
 */
export function isViewAvailable(key, fileInfo) {
  const requirements = { code: fileInfo.isText, office: fileInfo.conversion === 'pdf' };
  return requirements[key] ?? true;
}

/**
 * Lists the views that the "View as" menu offers for a file.
 *
 * @param {object} fileInfo - the file info.
 * @param {string} defaultKey - the default renderer of the file.
 * @returns {string[]} the default view first, then the other available views, then "hex".
 * @complexity O(a) time, O(a) space, where a is the number of alternatives.
 */
export function listViews(fileInfo, defaultKey) {
  const alternatives = (ALTERNATIVE_RENDERERS[defaultKey] || []).filter((key) => isViewAvailable(key, fileInfo));
  const views = [defaultKey, ...alternatives];
  return defaultKey === RENDERERS.hex ? views : [...views, RENDERERS.hex];
}

/**
 * Returns the renderer for a file and an optional requested view.
 *
 * @param {object} fileInfo - the file info.
 * @param {string} viewAs - the requested view key from the address. Empty for the default.
 * @returns {{key: string, views: string[], isRequestIgnored: boolean}} the renderer key, the menu views, and
 * true when the requested view was not available, so the default shows.
 * @complexity O(a + p) time, O(a) space.
 */
export function selectRenderer(fileInfo, viewAs) {
  const defaultKey = selectDefaultRenderer(fileInfo);
  const views = listViews(fileInfo, defaultKey);
  const isRequestValid = viewAs !== '' && views.includes(viewAs);
  return { key: isRequestValid ? viewAs : defaultKey, views, isRequestIgnored: viewAs !== '' && !isRequestValid };
}

/**
 * Returns the code language of a file.
 *
 * @param {string} name - the file name.
 * @param {string} ext - the lower-case extension.
 * @returns {string} a Shiki language id, or "text" when no language is known.
 * @complexity O(1) time, O(1) space.
 */
export function selectCodeLanguage(name, ext) {
  if (name.startsWith('.env')) {
    return 'dotenv';
  }
  return LANGUAGE_BY_NAME[name] || LANGUAGE_BY_EXTENSION[ext] || 'text';
}

/**
 * Returns the badge colour group of a folder entry from its name alone, without reading the file.
 *
 * @param {{name: string, ext: string, isDir: boolean}} entry - the list entry.
 * @returns {string} a group of KIND_BY_RENDERER, "code" for known code names, or "file" when unknown.
 * @complexity O(p) time, O(1) space.
 */
export function entryKindGroup(entry) {
  if (entry.isDir) {
    return KIND_BY_RENDERER.folder.group;
  }
  if (isSecretFile({ ...entry, isText: entry.ext === '.key' })) {
    return KIND_BY_RENDERER.secret.group;
  }
  const renderer = RENDERER_BY_EXTENSION[entry.ext];
  if (renderer) {
    return KIND_BY_RENDERER[renderer].group;
  }
  return LANGUAGE_BY_EXTENSION[entry.ext] || LANGUAGE_BY_NAME[entry.name] ? KIND_BY_RENDERER.code.group : 'file';
}
