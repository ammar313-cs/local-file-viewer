/**
 * @file Owns the text formats of sizes, dates and paths. All functions are pure.
 */

import { BYTE_UNITS } from '../../types/viewer.types.js';

/**
 * Formats a byte count for people, for example "1.4 MB".
 *
 * @param {number} bytes - the byte count.
 * @returns {string} the size with one decimal above 1 KB.
 * @complexity O(1) time, O(1) space.
 */
export function formatBytes(bytes) {
  const unit = Math.min(BYTE_UNITS.length - 1, Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)));
  const scaled = bytes / 1024 ** unit;
  return unit === 0 ? `${bytes} B` : `${scaled.toFixed(1)} ${BYTE_UNITS[unit]}`;
}

/**
 * Formats a time for people, in the local time zone.
 *
 * @param {string} isoTime - an ISO 8601 time from the server.
 * @returns {string} for example "7 Dec 2026, 04:02". Empty for a zero or bad time.
 * @complexity O(1) time, O(1) space.
 */
export function formatDate(isoTime) {
  const date = new Date(isoTime);
  if (Number.isNaN(date.getTime()) || date.getFullYear() < 1980) {
    return '';
  }
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * Returns the folder of a path.
 *
 * @param {string} path - an absolute path.
 * @returns {string} the parent folder, or "/" for a top-level path.
 * @complexity O(n) time, O(n) space.
 */
export function parentPath(path) {
  const index = path.lastIndexOf('/');
  return index <= 0 ? '/' : path.slice(0, index);
}

/**
 * Resolves a relative link against a folder, as a browser does.
 *
 * @param {string} folder - the absolute folder path.
 * @param {string} relative - the link, for example "../img/a.png". A link that starts with "/" is absolute.
 * @returns {string} the absolute, normalised path.
 * @complexity O(n) time, O(n) space in the path length.
 */
export function resolvePath(folder, relative) {
  const parts = (relative.startsWith('/') ? relative : `${folder}/${relative}`).split('/');
  const resolved = [];
  for (const part of parts) {
    if (part === '..') {
      resolved.pop();
      continue;
    }
    if (part !== '' && part !== '.') {
      resolved.push(part);
    }
  }
  return `/${resolved.join('/')}`;
}

/**
 * Reports whether a link leaves the computer or is a page anchor.
 *
 * @param {string} href - the link.
 * @returns {boolean} true for "http:", "https:", "mailto:" and other schemes, and for "#anchor" links.
 * @complexity O(1) time, O(1) space.
 */
export function isNonFileLink(href) {
  return href.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(href);
}

/**
 * Removes the query and the anchor from a relative link, and decodes it.
 *
 * @param {string} href - the link.
 * @returns {string} the decoded path part. The link itself when it cannot be decoded.
 * @complexity O(n) time, O(n) space.
 */
export function linkPath(href) {
  const pathPart = href.split(/[?#]/, 1)[0];
  try {
    return decodeURIComponent(pathPart);
  } catch {
    return pathPart;
  }
}

/**
 * Returns the short label of an extension for a badge.
 *
 * @param {string} ext - the lower-case extension with its dot, or "".
 * @returns {string} for example "MD". "FILE" when there is no extension.
 * @complexity O(1) time, O(1) space.
 */
export function badgeText(ext) {
  return ext ? ext.slice(1, 5).toUpperCase() : 'FILE';
}
