/**
 * @file Owns the text steps of the code view. All functions are pure, except createCodeElement, which only builds elements.
 */

import { createElement } from '../dom/dom.utils.js';

/**
 * Formats JSON with indents when the file is on one or two lines, for example a minified API reply.
 *
 * @param {string} text - the file text.
 * @param {string} language - the code language.
 * @returns {{text: string, isReformatted: boolean}} the text to show, and true when it was reformatted.
 * A text that is not valid JSON stays as it is.
 * @complexity O(n) time, O(n) space.
 */
export function formatMinifiedJson(text, language) {
  const isJson = language === 'json' || language === 'jsonc';
  if (!isJson || countLines(text) > 2) {
    return { text, isReformatted: false };
  }
  try {
    return { text: JSON.stringify(JSON.parse(text), null, 2), isReformatted: true };
  } catch {
    return { text, isReformatted: false };
  }
}

/**
 * Counts the lines of a text.
 *
 * @param {string} text - the text.
 * @returns {number} the line count. 1 for an empty text.
 * @complexity O(n) time, O(1) space.
 */
export function countLines(text) {
  let lines = 1;
  for (let index = text.indexOf('\n'); index !== -1; index = text.indexOf('\n', index + 1)) {
    lines += 1;
  }
  return lines;
}

/**
 * Builds the code element from coloured HTML, or from plain text when there is no HTML.
 *
 * @param {string | null} html - the Shiki HTML, or null for plain text.
 * @param {string} text - the plain text, used when html is null.
 * @returns {HTMLElement} the code element.
 * @complexity O(n) time, O(n) space.
 */
export function createCodeElement(html, text) {
  if (html === null) {
    return createElement('pre', { class: 'code-plain' }, [createElement('code', { text })]);
  }
  const holder = createElement('div', { class: 'code-block' });
  holder.innerHTML = html;
  return holder;
}

/**
 * Removes ANSI colour codes from terminal text, for notebook errors and logs.
 *
 * @param {string} text - the text.
 * @returns {string} the text without escape codes.
 * @complexity O(n) time, O(n) space.
 */
export function stripAnsi(text) {
  return text.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');
}
