/**
 * @file Owns the view of binary files as hex bytes.
 */

import { LIMITS, MESSAGES } from '../types/viewer.types.js';
import { fetchBytes, rawUrl } from '../utils/api/api.utils.js';
import { createElement, createNotice } from '../utils/dom/dom.utils.js';
import { formatHexDump } from '../utils/hex/hex.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows the first bytes of a file as offset, hex and ASCII columns.
 */
export class HexRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'hex';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the bytes shown.
   * @complexity O(LIMITS.hexBytes) time and space.
   */
  async renderInto(host, fileInfo) {
    const bytes = new Uint8Array(await fetchBytes(rawUrl(fileInfo.path), Math.min(LIMITS.hexBytes, Math.max(fileInfo.size, 1))));
    host.append(createNotice(MESSAGES.hexNote, 'info'));
    host.append(createElement('pre', { class: 'hex-view', text: formatHexDump(bytes) }));
    return { bytesShown: bytes.length };
  }
}
