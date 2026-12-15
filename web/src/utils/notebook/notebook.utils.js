/**
 * @file Owns the reading of Jupyter notebooks and the drawing of cell outputs. The functions keep no state.
 */

import { createElement } from '../dom/dom.utils.js';
import { stripAnsi } from '../code/code.utils.js';

/**
 * Joins a notebook text field, which can be a string or a list of lines.
 *
 * @param {string | string[] | undefined} source - the field.
 * @returns {string} the text.
 * @complexity O(n) time, O(n) space.
 */
export function joinSource(source) {
  return Array.isArray(source) ? source.join('') : source || '';
}

/**
 * Reads the code language of a notebook.
 *
 * @param {object} notebook - the parsed notebook.
 * @returns {string} the kernel language, or "python" when the file does not say.
 * @complexity O(1) time, O(1) space.
 */
export function notebookLanguage(notebook) {
  const metadata = notebook.metadata || {};
  return (metadata.kernelspec?.language || metadata.language_info?.name || 'python').toLowerCase();
}

/**
 * Builds the element of one cell output.
 *
 * @param {object} output - a Jupyter output: stream, display_data, execute_result or error.
 * @param {(html: string) => string} sanitize - removes scripts and event attributes from HTML outputs.
 * @returns {HTMLElement} the output element. An output type that has no view shows its MIME types.
 * @businessLogic Order of choice: image, HTML, plain text. HTML is cleaned first.
 * @complexity O(n) time and space in the output size.
 */
export function buildOutputElement(output, sanitize) {
  if (output.output_type === 'stream') {
    return createElement('pre', { class: `nb-output nb-${output.name || 'stdout'}`, text: stripAnsi(joinSource(output.text)) });
  }
  if (output.output_type === 'error') {
    return createElement('pre', { class: 'nb-output nb-error', text: stripAnsi((output.traceback || [`${output.ename}: ${output.evalue}`]).join('\n')) });
  }
  const mimeBundle = output.data || {};
  const image = ['image/png', 'image/jpeg', 'image/gif'].find((type) => mimeBundle[type]);
  if (image) {
    return createElement('img', { class: 'nb-output nb-image', src: `data:${image};base64,${joinSource(mimeBundle[image]).replace(/\s/g, '')}`, alt: 'Cell output' });
  }
  if (mimeBundle['image/svg+xml'] || mimeBundle['text/html']) {
    const holder = createElement('div', { class: 'nb-output nb-html' });
    holder.innerHTML = sanitize(joinSource(mimeBundle['text/html'] || mimeBundle['image/svg+xml']));
    return holder;
  }
  const text = mimeBundle['text/plain'] ? joinSource(mimeBundle['text/plain']) : `[output: ${Object.keys(mimeBundle).join(', ') || 'empty'}]`;
  return createElement('pre', { class: 'nb-output', text: stripAnsi(text) });
}

/**
 * Builds the frame of one cell with its prompt number.
 *
 * @param {object} cell - the cell.
 * @param {HTMLElement} content - the rendered source.
 * @param {HTMLElement[]} outputs - the output elements.
 * @returns {HTMLElement} the cell element.
 * @complexity O(o) time and space in the outputs.
 */
export function buildCellFrame(cell, content, outputs) {
  const prompt = cell.cell_type === 'code' ? `[${cell.execution_count ?? ' '}]` : '';
  return createElement('section', { class: `nb-cell nb-${cell.cell_type}` }, [
    createElement('div', { class: 'nb-prompt', text: prompt }),
    createElement('div', { class: 'nb-body' }, [content, ...outputs]),
  ]);
}
