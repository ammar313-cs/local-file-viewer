/**
 * @file Owns the view of Jupyter notebooks (.ipynb).
 */

import { LIMITS, SANITIZE_OPTIONS } from '../types/viewer.types.js';
import { fetchText } from '../utils/api/api.utils.js';
import { createCodeElement } from '../utils/code/code.utils.js';
import { createElement } from '../utils/dom/dom.utils.js';
import { parentPath } from '../utils/format/format.utils.js';
import { buildCellFrame, buildOutputElement, joinSource, notebookLanguage } from '../utils/notebook/notebook.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows the cells of a notebook: Markdown cells as documents, code cells with colours, and the saved outputs.
 * The notebook does not run.
 */
export class NotebookRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'notebook';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the cell and output counts.
   * @throws {SyntaxError} when the file is not valid JSON.
   * @complexity O(n) time and space in the notebook size. The cells render in parallel.
   */
  async renderInto(host, fileInfo) {
    const { text } = await fetchText(fileInfo.path, fileInfo.size, Number.MAX_SAFE_INTEGER, LIMITS.partialTextBytes);
    const notebook = JSON.parse(text);
    const language = notebookLanguage(notebook);
    const folder = parentPath(fileInfo.path);
    const purify = await this.dependencies.loaders.purify();
    const sanitize = (html) => purify.sanitize(html, SANITIZE_OPTIONS);
    const cells = notebook.cells || notebook.worksheets?.[0]?.cells || [];
    const elements = await Promise.all(cells.map(async (cell) => {
      const source = joinSource(cell.source || cell.input);
      const content = cell.cell_type === 'markdown'
        ? (await this.dependencies.markdown.renderMarkdown(source, folder)).article
        : createCodeElement((await this.dependencies.highlighter.highlight(source, cell.cell_type === 'code' ? language : 'text')).html, source);
      return buildCellFrame(cell, content, (cell.outputs || []).map((output) => buildOutputElement(output, sanitize)));
    }));
    host.append(createElement('div', { class: 'notebook-view' }, elements));
    const outputs = cells.reduce((sum, cell) => sum + (cell.outputs || []).length, 0);
    return { cells: cells.length, outputs, language };
  }
}
