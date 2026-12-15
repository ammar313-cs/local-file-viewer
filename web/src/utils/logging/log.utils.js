/**
 * @file Owns the transport of page log lines to the server log. The page never writes to the browser
 * console; the server writes these lines to its JSON log with source=web.
 */

import { ROUTES } from '../../types/viewer.types.js';

/**
 * Sends log lines to the server.
 *
 * @param {{level: string, message: string, fields: object}[]} entries - the lines.
 * @returns {Promise<boolean>} true when the server took the lines. False when the server could not take them,
 * because a log failure must not break the page and there is no other place to report it.
 * @complexity O(n) time, O(n) space in the entry size.
 */
export async function sendLogEntries(entries) {
  try {
    const response = await fetch(ROUTES.log, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entries), keepalive: true,
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Turns an error into log fields.
 *
 * @param {unknown} error - the error.
 * @returns {{error: string, errorName: string, status?: number, code?: string}} the fields, without a stack.
 * @complexity O(1) time, O(1) space.
 */
export function describeError(error) {
  const known = error instanceof Error ? error : new Error(String(error));
  return { error: known.message, errorName: known.name, status: known.status, code: known.code };
}
