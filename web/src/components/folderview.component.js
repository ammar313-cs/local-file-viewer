/**
 * @file Owns the folder view in the main area: a filter, sort and layout bar, and a card for each entry.
 */

import { FOLDER_LAYOUTS, FOLDER_RENDER_BATCH, MESSAGES, SORT_KEYS, STORAGE_KEYS } from '../types/viewer.types.js';
import { createElement, createNotice } from '../utils/dom/dom.utils.js';
import { buildEntryCard, sortEntries } from '../utils/folder/folder.utils.js';

/**
 * The folder view. The filter, sort and layout choices stay in browser storage for the next visit.
 */
export class FolderView {
  /**
   * @param {Storage} storage - the browser local storage.
   */
  constructor(storage) {
    /** The browser local storage. */
    this.storage = storage;
    this.active = null;
  }

  /**
   * Draws a folder listing.
   *
   * @param {HTMLElement} host - the view element.
   * @param {{entries: object[], truncated: boolean}} listing - the listing from /api/list.
   * @returns {number} the number of entries.
   * @businessLogic The first FOLDER_RENDER_BATCH entries draw at once; "Show more" adds the next batch, so a
   * folder of thousands of files opens fast.
   * @complexity O(n log n) time for the sort, O(batch) DOM nodes for each step.
   */
  render(host, listing) {
    const state = {
      sort: this.storage.getItem(STORAGE_KEYS.folderSort) || SORT_KEYS.name,
      layout: this.storage.getItem(STORAGE_KEYS.folderLayout) || FOLDER_LAYOUTS.grid,
      filter: '', shown: FOLDER_RENDER_BATCH,
    };
    const grid = createElement('div', { class: `entry-grid layout-${state.layout}` });
    const more = createElement('button', { class: 'button show-more', type: 'button', text: 'Show more' });
    const draw = () => {
      const needle = state.filter.toLowerCase();
      const matching = sortEntries(listing.entries, state.sort).filter((entry) => entry.name.toLowerCase().includes(needle));
      grid.replaceChildren(...matching.slice(0, state.shown).map((entry) => buildEntryCard(entry)));
      grid.className = `entry-grid layout-${state.layout}`;
      more.hidden = matching.length <= state.shown;
      empty.hidden = matching.length > 0;
    };
    const empty = createElement('p', { class: 'empty-state', text: 'Nothing here matches.', hidden: true });
    const filter = createElement('input', { class: 'folder-filter', type: 'search', placeholder: 'Filter this folder', 'aria-label': 'Filter this folder',
      on: { input: (event) => { state.filter = event.target.value; state.shown = FOLDER_RENDER_BATCH; draw(); } } });
    const sort = createElement('select', { class: 'folder-sort', 'aria-label': 'Sort by', on: { change: (event) => {
      state.sort = event.target.value; this.storage.setItem(STORAGE_KEYS.folderSort, state.sort); draw();
    } } }, Object.values(SORT_KEYS).map((key) => createElement('option', { value: key, text: `Sort: ${key}`, selected: key === state.sort })));
    const layouts = Object.values(FOLDER_LAYOUTS).map((layout) => createElement('button', {
      class: 'button layout-toggle', type: 'button', text: layout === FOLDER_LAYOUTS.grid ? 'Grid' : 'List', 'aria-pressed': String(layout === state.layout),
      on: { click: (event) => {
        state.layout = layout; this.storage.setItem(STORAGE_KEYS.folderLayout, layout);
        layouts.forEach((button) => button.setAttribute('aria-pressed', String(button === event.currentTarget)));
        draw();
      } },
    }));
    more.addEventListener('click', () => { state.shown += FOLDER_RENDER_BATCH; draw(); });
    const limit = createNotice(MESSAGES.listCut, 'warn');
    limit.hidden = !listing.truncated;
    this.active = { path:listing.path, host, replace(next) {
      listing = next;
      limit.hidden = !next.truncated;
      draw();
    } };
    host.append(
      createElement('div', { class: 'folder-bar' }, [filter, sort, createElement('div', { class: 'segmented' }, layouts)]),
      limit,
      grid, empty, more,
    );
    draw();
    return listing.entries.length;
  }

  /**
   * Refresh the open folder while preserving its filter, sort, list mode and expanded result count.
   * @param {string} path - the directory whose listing changed.
   * @param {object} listing - the latest server response.
   * @returns {boolean} whether the same directory is still on screen.
   * @complexity O(n log n) time to sort the refreshed entries.
   */
  update(path, listing) {
    if (!this.active?.host.isConnected || this.active.path !== path) return false;
    this.active.replace(listing);
    return true;
  }

  /**
   * Draws the start page with a card for each root.
   *
   * @param {HTMLElement} host - the view element.
   * @param {{label: string, path: string, theme: string}[]} roots - the roots.
   * @returns {number} the number of roots.
   * @complexity O(r) time and space.
   */
  renderRoots(host, roots) {
    host.append(
      createElement('p', { class: 'welcome-text', text: MESSAGES.noPath }),
      createElement('div', { class: 'entry-grid layout-grid roots-grid' }, roots.map((root) => buildEntryCard(
        { name: root.label, path: root.path, isDir: true, size: 0, modified: '', ext: '' }, root.path,
      ))),
    );
    return roots.length;
  }
}
