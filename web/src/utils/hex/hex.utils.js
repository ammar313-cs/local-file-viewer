/**
 * @file Owns the hex dump text of binary bytes. All functions are pure.
 */

import { HEX_BYTES_PER_ROW as BYTES_PER_ROW } from '../../types/viewer.types.js';

/**
 * Formats bytes as a hex dump: offset, 16 bytes in hex, and their printable ASCII characters.
 *
 * @param {Uint8Array} bytes - the bytes.
 * @returns {string} one line for each 16 bytes.
 * @complexity O(n) time, O(n) space.
 */
export function formatHexDump(bytes) {
  const lines = [];
  for (let offset = 0; offset < bytes.length; offset += BYTES_PER_ROW) {
    const row = bytes.subarray(offset, offset + BYTES_PER_ROW);
    const hex = Array.from(row, (byte) => byte.toString(16).padStart(2, '0')).join(' ').padEnd(BYTES_PER_ROW * 3 - 1);
    const ascii = Array.from(row, (byte) => (byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : '.')).join('');
    lines.push(`${offset.toString(16).padStart(8, '0')}  ${hex}  ${ascii}`);
  }
  return lines.join('\n');
}
