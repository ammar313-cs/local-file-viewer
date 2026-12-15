/**
 * @file Owns the HTTP calls from the page to the viewer server. The functions throw ViewerRequestError;
 * the calling service logs the outcome, because it knows which file and which view the call was for.
 */

import { MESSAGES, ROUTES, UNREACHABLE_CODE } from '../../types/viewer.types.js';

/**
 * An HTTP failure from the viewer server, with the server error code.
 */
export class ViewerRequestError extends Error {
  /**
   * @param {string} message - the server message, or the HTTP status text.
   * @param {number} status - the HTTP status.
   * @param {string} code - the server error code, for example "outside_roots". Empty when the body had none.
   */
  constructor(message, status, code) {
    super(message);
    /** The class name, for logs. */
    this.name = 'ViewerRequestError';
    /** The HTTP status. */
    this.status = status;
    /** The server error code. */
    this.code = code;
  }
}

/**
 * Builds the /raw URL of a file. Each path part is encoded, so names with "#", "?" or spaces work.
 *
 * @param {string} path - the absolute file path.
 * @returns {string} the URL path, for example "/raw/Users/me/a%20b.md".
 * @complexity O(n) time, O(n) space in the path length.
 */
export function rawUrl(path) {
  return ROUTES.raw + path.split('/').map(encodeURIComponent).join('/');
}

/**
 * Builds the URL of an API route with query parameters.
 *
 * @param {string} route - a route from ROUTES.
 * @param {Record<string, string>} params - the query parameters.
 * @returns {string} the URL path and query.
 * @complexity O(n) time, O(n) space in the parameter length.
 */
export function apiUrl(route, params) {
  return `${route}?${new URLSearchParams(params).toString()}`;
}

/**
 * Builds the URL of the converted copy of a file (PDF, JPEG or M4A).
 *
 * @param {string} path - the absolute file path.
 * @returns {string} the URL of /api/convert for the file.
 * @complexity O(n) time, O(n) space.
 */
export function convertUrl(path) {
  return apiUrl(ROUTES.convert, { path });
}

/**
 * Reads the server error of a failed response.
 *
 * @param {Response} response - a response with a status of 400 or more.
 * @returns {Promise<ViewerRequestError>} the error. The message is the status text when the body is not JSON.
 * @complexity O(body) time, O(body) space.
 */
export async function readRequestError(response) {
  const body = await response.json().catch(() => ({}));
  return new ViewerRequestError(body.error || response.statusText || `HTTP ${response.status}`, response.status, body.code || '');
}

/**
 * Sends a request and checks its status.
 *
 * @param {string} url - the URL.
 * @param {RequestInit} [init] - the fetch options.
 * @returns {Promise<Response>} the response with a status below 400.
 * @throws {ViewerRequestError} when the status is 400 or more.
 * @throws {ViewerRequestError} with code UNREACHABLE_CODE and status 0 when the network fails, for example when
 * the server stopped. A code bug in the page is not this error, so the page shows its real message.
 * @complexity O(1) time, O(1) space, plus the network.
 */
export async function fetchChecked(url, init) {
  const response = await fetch(url, init).catch((networkError) => {
    throw new ViewerRequestError(`${MESSAGES.serverUnreachable} (${networkError.message})`, 0, UNREACHABLE_CODE);
  });
  if (!response.ok) {
    throw await readRequestError(response);
  }
  return response;
}

/**
 * Reads a JSON response.
 *
 * @param {string} url - the URL.
 * @returns {Promise<any>} the parsed body.
 * @throws {ViewerRequestError} when the status is 400 or more.
 * @complexity O(body) time, O(body) space.
 */
export async function fetchJson(url) {
  const response = await fetchChecked(url);
  return response.json();
}

/**
 * Reads the text of a file, or only its first bytes when the file is large.
 *
 * @param {string} path - the absolute file path.
 * @param {number} size - the file size in bytes.
 * @param {number} fullLimit - files up to this size are read in full.
 * @param {number} partialBytes - the bytes read from a larger file.
 * @returns {Promise<{text: string, isPartial: boolean}>} the text. isPartial is true when the file was cut.
 * @throws {ViewerRequestError} when the status is 400 or more.
 * @businessLogic A Range request keeps the tab memory small on logs of many megabytes.
 * @complexity O(min(size, partialBytes)) time and space.
 */
export async function fetchText(path, size, fullLimit, partialBytes) {
  const isPartial = size > fullLimit;
  const headers = isPartial ? { Range: `bytes=0-${partialBytes - 1}` } : {};
  const response = await fetchChecked(rawUrl(path), { headers });
  return { text: await response.text(), isPartial };
}

/**
 * Reads the bytes of a URL.
 *
 * @param {string} url - the URL.
 * @param {number} [maxBytes] - when set, only the first maxBytes are asked for.
 * @returns {Promise<ArrayBuffer>} the bytes.
 * @throws {ViewerRequestError} when the status is 400 or more.
 * @complexity O(bytes) time and space.
 */
export async function fetchBytes(url, maxBytes) {
  const headers = maxBytes ? { Range: `bytes=0-${maxBytes - 1}` } : {};
  const response = await fetchChecked(url, { headers });
  return response.arrayBuffer();
}

/**
 * Sends a JSON body with POST.
 *
 * @param {string} route - a route from ROUTES.
 * @param {object} body - the body.
 * @param {boolean} [isKeepAlive] - true lets the request finish after the tab closes.
 * @returns {Promise<Response>} the response with a status below 400.
 * @throws {ViewerRequestError} when the status is 400 or more.
 * @complexity O(body) time and space.
 */
export async function postJson(route, body, isKeepAlive = false) {
  return fetchChecked(route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: isKeepAlive,
  });
}
