/**
 * @file Owns the view of Word documents (.docx) in the tab, without LibreOffice.
 */

import { DOCX_OPTIONS } from '../types/viewer.types.js';
import { fetchBytes, rawUrl } from '../utils/api/api.utils.js';
import { createElement } from '../utils/dom/dom.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows a Word document as pages with docx-preview. "View as: PDF (LibreOffice)" gives the exact print layout.
 */
export class DocxRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'docx';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the page count.
   * @throws {Error} when the file is not a valid Word document.
   * @complexity O(document size) time and space.
   */
  async renderInto(host, fileInfo) {
    const { renderAsync } = await this.dependencies.loaders.docx();
    const bytes = await fetchBytes(rawUrl(fileInfo.path));
    const pages = createElement('div', { class: 'docx-host' });
    host.append(pages);
    await renderAsync(bytes, pages, pages, DOCX_OPTIONS);
    return { pages: pages.querySelectorAll('section.docx').length };
  }
}
