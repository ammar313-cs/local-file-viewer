/**
 * @file Owns the folder tree on the left side of the page.
 */

import { describeError } from '../utils/logging/log.utils.js';
import { LIMITS } from '../types/viewer.types.js';
import { buildTreeNode, fillTreeChildren, setTreeNodeOpen, syncTreeChildren } from '../utils/folder/folder.utils.js';
import { createElement } from '../utils/dom/dom.utils.js';

/**
 * The folder tree. It loads the subfolders of a folder only when the folder opens.
 */
export class Sidebar {
  /**
   * @param {HTMLElement} element - the sidebar element.
   * @param {(path: string) => Promise<{entries: object[]}>} fetchList - reads a folder listing.
   * @param {import('../services/clientlogger.service.js').ClientLogger} logger - the page logger.
   */
  constructor(element, fetchList, logger) {
    /** The sidebar element. */
    this.element = element;
    /** Reads a folder listing. */
    this.fetchList = fetchList;
    /** The page logger. */
    this.logger = logger;
    /** The tree rows by folder path. */
    this.nodes = new Map();
    /** The root rows by root key. */
    this.rootRows = new Map();
  }

  /**
   * Draws the roots and connects the open buttons.
   *
   * @param {{key: string, label: string, path: string, theme: string}[]} roots - the roots from /api/roots.
   * @returns {number} the number of roots drawn.
   * @complexity O(r) time and space.
   */
  renderRoots(roots) {
    const rows = roots.map((root) => buildTreeNode({ name: root.label, path: root.path }, root.label));
    rows.forEach((row, index) => {
      row.classList.add('tree-root', `theme-${roots[index].theme}`);
      this.nodes.set(row.dataset.path, row);
      this.rootRows.set(roots[index].key, row);
    });
    this.element.replaceChildren(createElement('p', { class: 'sidebar-title', text: 'Libraries' }), createElement('ul', { class: 'tree' }, rows));
    this.element.addEventListener('click', (event) => {
      const twisty = event.target.closest('.twisty');
      if (twisty) {
        this.toggle(twisty.closest('.tree-node').dataset.path);
      }
    });
    return rows.length;
  }

  /**
   * Shows only the given roots and hides the other root rows.
   *
   * @param {{key: string}[]} shownRoots - the roots that the page may show now.
   * @returns {number} the number of root rows hidden.
   * @businessLogic An isolated root hides every other root, so its pages never link another root. A hidden row
   * is still in the page, so the next item of another root shows it again at once.
   * @complexity O(r) time, O(r) space in the roots.
   */
  limitRoots(shownRoots) {
    const shownKeys = new Set(shownRoots.map((root) => root.key));
    let hidden = 0;
    this.rootRows.forEach((row, key) => {
      row.hidden = !shownKeys.has(key);
      hidden += row.hidden ? 1 : 0;
    });
    return hidden;
  }

  /**
   * Opens or closes a folder row, and loads its subfolders the first time.
   *
   * @param {string} path - the folder path.
   * @returns {Promise<number>} the subfolders added. 0 when they were loaded before or the row was closed.
   * -1 when the load failed.
   * @businessLogic This is a click boundary: a load failure is logged, marked on the row, and not thrown,
   * so the tree stays usable.
   * @complexity O(n log n) time, O(n) space in the folder entries.
   */
  async toggle(path) {
    const node = this.nodes.get(path);
    try {
      const isOpen = node.querySelector(':scope > .tree-row > .twisty').getAttribute('aria-expanded') !== 'true';
      const added = isOpen && node.dataset.loaded !== 'true' ? fillTreeChildren(node, (await this.fetchList(path)).entries, this.nodes) : 0;
      setTreeNodeOpen(node, isOpen);
      this.logger.info('tree folder toggled', { isOpen, added });
      return added;
    } catch (error) {
      node?.classList.add('has-error');
      this.logger.error('Sidebar.toggle failed', { path, ...describeError(error) });
      return -1;
    }
  }

  /**
   * Apply the main folder's fresh listing to its sidebar node without another network request.
   * @param {string} path - the folder already measured by the server.
   * @param {object[]} entries - the current direct entries.
   * @returns {void}
   * @complexity O(n log n) time, O(n) space.
   */
  applyListing(path, entries) {
    const node = this.nodes.get(path);
    if (node) syncTreeChildren(node, entries, this.nodes);
  }

  /**
   * Lists the open folders of the tree again, so folders that were made or removed since show at once.
   *
   * @returns {Promise<{folders: number, added: number, removed: number}>} the folders listed again and the rows
   * added and removed. folders is -1 when a listing failed.
   * @businessLogic Only open, loaded rows are listed again, at most LIMITS.treeRefreshFolders of them, in parallel.
   * The page does not wait for this call, so a failure is logged and not thrown.
   * @complexity O(f) requests in parallel for f open folders; O(total entries log n) time, O(total entries) space.
   */
  async reloadOpenFolders() {
    try {
      const open = [...this.nodes.values()].filter((node) => node.dataset.loaded === 'true' && !node.closest('[hidden]')
        && node.querySelector(':scope > .tree-row > .twisty').getAttribute('aria-expanded') === 'true');
      const chosen = open.slice(0, LIMITS.treeRefreshFolders);
      if (open.length > chosen.length) {
        this.logger.warn('tree reload limited', { open: open.length, reloaded: chosen.length });
      }
      const listings = await Promise.all(chosen.map(async (node) => [node, (await this.fetchList(node.dataset.path)).entries]));
      const changes = listings.map(([node, entries]) => syncTreeChildren(node, entries, this.nodes));
      const added = changes.reduce((sum, change) => sum + change.added, 0);
      const removed = changes.reduce((sum, change) => sum + change.removed, 0);
      this.logger.info('tree folders reloaded', { folders: chosen.length, added, removed });
      return { folders: chosen.length, added, removed };
    } catch (error) {
      this.logger.error('Sidebar.reloadOpenFolders failed', describeError(error));
      return { folders: -1, added: 0, removed: 0 };
    }
  }

  /**
   * Opens the tree down to the folder of a file, and marks that folder.
   *
   * @param {{path: string, isDir: boolean, crumbs: {path: string}[]}} itemInfo - the shown file or folder.
   * @returns {Promise<number>} the number of folders opened. -1 when a listing failed.
   * @businessLogic The listings of all parent folders load in parallel, then fill from the top down.
   * The viewer does not wait for this call, so a failure is logged and not thrown.
   * @complexity O(d) requests in parallel, where d is the folder depth; O(total entries) time and space.
   */
  async revealPath(itemInfo) {
    try {
      const folders = (itemInfo.isDir ? itemInfo.crumbs : itemInfo.crumbs.slice(0, -1)).map((crumb) => crumb.path);
      const pending = folders.filter((path) => this.nodes.get(path)?.dataset.loaded !== 'true');
      const listings = new Map(await Promise.all(pending.map(async (path) => [path, (await this.fetchList(path)).entries])));
      folders.forEach((path) => {
        const node = this.nodes.get(path);
        if (!node) return;
        fillTreeChildren(node, listings.get(path) || [], this.nodes);
        setTreeNodeOpen(node, true);
      });
      this.element.querySelectorAll('.tree-row.is-current').forEach((row) => row.classList.remove('is-current'));
      const current = this.nodes.get(folders[folders.length - 1]);
      current?.querySelector(':scope > .tree-row').classList.add('is-current');
      current?.scrollIntoView({ block: 'nearest' });
      this.logger.info('tree revealed path', { depth: folders.length, loaded: pending.length });
      return folders.length;
    } catch (error) {
      this.logger.error('Sidebar.revealPath failed', { path: itemInfo.path, ...describeError(error) });
      return -1;
    }
  }
}
