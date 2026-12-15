/**
 * @file Owns the search results view.
 */

import { MESSAGES } from '../types/viewer.types.js';
import { createElement, createNotice } from '../utils/dom/dom.utils.js';
import { buildEntryCard } from '../utils/folder/folder.utils.js';
import { parentPath } from '../utils/format/format.utils.js';

/**
 * Lists the files and folders whose names match the search, with the folder of each result.
 */
export class SearchResults {
  /**
   * Draws the results.
   *
   * @param {HTMLElement} host - the view element.
   * @param {{query: string, path: string, results: object[], truncated: boolean, visited: number}} response - the
   *   reply from /api/search.
   * @returns {number} the number of results.
   * @complexity O(n) time and space in the results.
   */
  render(host, response) {
    const scope = response.path;
    const cards = response.results.map((entry) => buildEntryCard(entry, parentPath(entry.path).slice(scope.length) || '/'));
    host.append(
      createElement('p', { class: 'view-caption', text: `${response.results.length} results for "${response.query}" in ${scope} · ${response.visited.toLocaleString()} items checked` }),
      ...(response.truncated ? [createNotice(MESSAGES.searchCut, 'warn')] : []),
      cards.length > 0 ? createElement('div', { class: 'entry-grid layout-list' }, cards) : createElement('p', { class: 'empty-state', text: 'No names match.' }),
    );
    return cards.length;
  }
}
