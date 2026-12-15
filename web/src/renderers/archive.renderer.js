/**
 * @file Owns the view of archives: zip, wheel, jar, tar and tar.gz.
 */

import { MESSAGES, ROUTES } from '../types/viewer.types.js';
import { apiUrl, fetchJson } from '../utils/api/api.utils.js';
import { createElement, createNotice } from '../utils/dom/dom.utils.js';
import { formatBytes, formatDate } from '../utils/format/format.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Lists the entries of an archive. The server reads only the archive index; nothing is unpacked.
 */
export class ArchiveRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'archive';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the entry count and the cut flag.
   * @throws {import('../utils/api/api.utils.js').ViewerRequestError} when the server cannot read the archive.
   * @complexity O(e) time and space in the listed entries.
   */
  async renderInto(host, fileInfo) {
    const listing = await fetchJson(apiUrl(ROUTES.archive, { path: fileInfo.path }));
    if (listing.truncated) {
      host.append(createNotice(MESSAGES.archiveCut, 'warn'));
      this.logger.warn('archive listing cut at limit', { entries: listing.entries.length });
    }
    const files = listing.entries.filter((entry) => !entry.isDir);
    const total = files.reduce((sum, entry) => sum + entry.size, 0);
    const rows = listing.entries.map((entry) => createElement('tr', { class: entry.isDir ? 'is-dir' : '' }, [
      createElement('td', { class: 'archive-name', style: `padding-left: ${0.75 + (entry.name.split('/').filter(Boolean).length - 1) * 1.1}rem`, text: entry.name }),
      createElement('td', { class: 'num', text: entry.isDir ? '' : formatBytes(entry.size) }),
      createElement('td', { text: formatDate(entry.modified) }),
    ]));
    host.append(
      createElement('p', { class: 'view-caption', text: `${listing.format} · ${files.length} files · ${formatBytes(total)} unpacked` }),
      createElement('div', { class: 'table-scroll' }, [createElement('table', { class: 'data-table' }, [
        createElement('thead', {}, [createElement('tr', {}, ['Name', 'Size', 'Modified'].map((label) => createElement('th', { text: label })))]),
        createElement('tbody', {}, rows),
      ])]),
    );
    return { entries: listing.entries.length, isCut: listing.truncated };
  }
}
