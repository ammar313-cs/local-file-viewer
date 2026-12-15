/**
 * @file Owns the view of Markdown files.
 */

import { LIMITS, MESSAGES } from '../types/viewer.types.js';
import { fetchText } from '../utils/api/api.utils.js';
import { createNotice } from '../utils/dom/dom.utils.js';
import { parentPath } from '../utils/format/format.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows Markdown as a document, with maths, coloured code, diagrams, and working relative links.
 */
export class MarkdownRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'markdown';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the block, diagram and failure counts.
   * @complexity O(n) time and space in the text.
   */
  async renderInto(host, fileInfo) {
    const { text, isPartial } = await fetchText(fileInfo.path, fileInfo.size, LIMITS.fullTextBytes, LIMITS.partialTextBytes);
    if (isPartial) {
      host.append(createNotice(MESSAGES.partialText, 'warn'));
      this.logger.warn('markdown cut to its first part', { bytes: fileInfo.size, shownBytes: LIMITS.partialTextBytes });
    }
    const { article, stats } = await this.dependencies.markdown.renderMarkdown(text, parentPath(fileInfo.path));
    host.append(article);
    return { ...stats, isPartial };
  }
}
