/**
 * @file Owns the loading and error states of the main area, and the page theme. The functions keep no state.
 */

import { CONVERSION_MESSAGES, CONVERTING_RENDERERS, MESSAGES, UNREACHABLE_CODE } from '../../types/viewer.types.js';
import { createElement } from '../dom/dom.utils.js';
import { describeError } from '../logging/log.utils.js';
import { viewHref } from '../route/route.utils.js';

/**
 * Returns the loading text for a view.
 *
 * @param {string} key - the renderer key.
 * @param {{conversion?: string}} fileInfo - the file info.
 * @returns {string} the converter message for a view that waits for a conversion, otherwise "Opening…".
 * @complexity O(1) time, O(1) space.
 */
export function loadingMessage(key, fileInfo) {
  return CONVERTING_RENDERERS.has(key) ? CONVERSION_MESSAGES[fileInfo.conversion] || 'Converting…' : 'Opening…';
}

/**
 * Builds the loading overlay.
 *
 * @param {string} message - the text.
 * @returns {HTMLElement} the overlay with a spinner.
 * @complexity O(1) time, O(1) space.
 */
export function buildLoading(message) {
  return createElement('div', { class: 'loading', role: 'status' }, [createElement('span', { class: 'spinner', 'aria-hidden': 'true' }), createElement('span', { text: message })]);
}

/**
 * Builds the error panel of a view that failed.
 *
 * @param {unknown} error - the error.
 * @param {string} path - the path that failed, or "".
 * @returns {HTMLElement} the panel with the message and a link to the hex view of the same file.
 * @complexity O(1) time, O(1) space.
 */
export function buildErrorPanel(error, path) {
  const fields = describeError(error);
  const isNetwork = fields.code === UNREACHABLE_CODE;
  const message = isNetwork ? MESSAGES.serverUnreachable : fields.error;
  return createElement('div', { class: 'error-panel', role: 'alert' }, [
    createElement('h2', { text: 'This item could not show' }),
    createElement('p', { text: message }),
    fields.code ? createElement('p', { class: 'error-code', text: `Code: ${fields.code}` }) : null,
    path && !isNetwork ? createElement('a', { class: 'button', href: viewHref(path, 'hex'), text: 'View as hex bytes' }) : null,
  ]);
}

/**
 * Sets the page theme from the root of the shown item.
 *
 * @param {Document} page - the document.
 * @param {string} theme - "library" or "gold".
 * @returns {void}
 * @complexity O(1) time, O(1) space.
 */
export function applyTheme(page, theme) {
  page.documentElement.dataset.theme = theme;
}
