/**
 * @file Owns the view of Mermaid diagram files (.mmd, .mermaid).
 */

import { LIMITS } from '../types/viewer.types.js';
import { fetchText } from '../utils/api/api.utils.js';
import { createElement } from '../utils/dom/dom.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows a Mermaid file as a diagram. A click on the diagram switches between "fit to width" and actual size.
 */
export class MermaidRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'mermaid';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the source length.
   * @throws {Error} with the Mermaid message when the text is not a valid diagram.
   * @complexity O(n) time and space in the diagram.
   */
  async renderInto(host, fileInfo) {
    const { text } = await fetchText(fileInfo.path, fileInfo.size, LIMITS.fullTextBytes, LIMITS.partialTextBytes);
    const svg = await this.dependencies.diagrams.renderDiagram(text);
    const holder = createElement('div', { class: 'diagram diagram-file is-fit', title: 'Click to switch between fit and actual size' });
    holder.innerHTML = svg;
    holder.addEventListener('click', () => holder.classList.toggle('is-fit'));
    host.append(holder);
    return { chars: text.length };
  }
}
