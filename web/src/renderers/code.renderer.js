/**
 * @file Owns the view of code and any other text file.
 */

import { LIMITS, MESSAGES } from '../types/viewer.types.js';
import { fetchText } from '../utils/api/api.utils.js';
import { countLines, createCodeElement, formatMinifiedJson } from '../utils/code/code.utils.js';
import { createElement, createNotice } from '../utils/dom/dom.utils.js';
import { selectCodeLanguage } from '../utils/select/select.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows text with line numbers, and with colours when the file is not too large.
 */
export class CodeRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'code';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the language, line count and the degraded flags.
   * @businessLogic Above LIMITS.fullTextBytes only the first part is read. Above LIMITS.highlightBytes the
   * text shows without colours, because colouring a large file blocks the tab.
   * @complexity O(n) time and space in the shown text.
   */
  async renderInto(host, fileInfo) {
    const { text, isPartial } = await fetchText(fileInfo.path, fileInfo.size, LIMITS.fullTextBytes, LIMITS.partialTextBytes);
    const language = selectCodeLanguage(fileInfo.name, fileInfo.ext);
    const shown = formatMinifiedJson(text, language);
    const isHighlighted = shown.text.length <= LIMITS.highlightBytes;
    if (isPartial) {
      host.append(createNotice(MESSAGES.partialText, 'warn'));
      this.logger.warn('text cut to its first part', { ext: fileInfo.ext, bytes: fileInfo.size, shownBytes: LIMITS.partialTextBytes });
    }
    if (!isHighlighted) {
      host.append(createNotice(MESSAGES.plainText, 'info'));
      this.logger.warn('text too large for colours; plain text shown', { ext: fileInfo.ext, chars: shown.text.length });
    }
    const highlighted = isHighlighted ? await this.dependencies.highlighter.highlight(shown.text, language) : { html: null, language: 'text' };
    host.append(createElement('div', { class: 'code-view' }, [createCodeElement(highlighted.html, shown.text)]));
    return { language: highlighted.language, lines: countLines(shown.text), isPartial, isHighlighted, isReformatted: shown.isReformatted };
  }
}
