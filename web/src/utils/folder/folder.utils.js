/**
 * @file Owns the parts of the folder view, the search results and the sidebar tree. The functions keep no state.
 */

import { SORT_KEYS } from '../../types/viewer.types.js';
import { createBadge, createElement } from '../dom/dom.utils.js';
import { badgeText, formatBytes, formatDate } from '../format/format.utils.js';
import { viewHref } from '../route/route.utils.js';
import { entryKindGroup } from '../select/select.utils.js';

/**
 * Sorts entries with folders first.
 *
 * @param {object[]} entries - the list entries.
 * @param {string} sortKey - a key of SORT_KEYS.
 * @returns {object[]} a new sorted array. Size and time sort from large to small and new to old.
 * @complexity O(n log n) time, O(n) space.
 */
export function sortEntries(entries, sortKey) {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const compareByKey = {
    [SORT_KEYS.name]: (left, right) => collator.compare(left.name, right.name),
    [SORT_KEYS.size]: (left, right) => right.size - left.size || collator.compare(left.name, right.name),
    [SORT_KEYS.modified]: (left, right) => Date.parse(right.modified) - Date.parse(left.modified),
  }[sortKey] || ((left, right) => collator.compare(left.name, right.name));
  return [...entries].sort((left, right) => Number(right.isDir) - Number(left.isDir) || compareByKey(left, right));
}

/**
 * Builds the link card of one entry for the grid or the list layout.
 *
 * @param {{name: string, path: string, isDir: boolean, size: number, modified: string, ext: string}} entry - the entry.
 * @param {string} [detail] - a line under the name. The default is the size and the time.
 * @returns {HTMLAnchorElement} the card. It is a real link, so a middle click opens a new tab.
 * @complexity O(1) time, O(1) space.
 */
export function buildEntryCard(entry, detail) {
  const group = entryKindGroup(entry);
  const meta = detail ?? [entry.isDir ? 'Folder' : formatBytes(entry.size), formatDate(entry.modified)].filter(Boolean).join(' · ');
  return createElement('a', { class: `entry-card kind-${group}`, href: viewHref(entry.path), title: entry.name }, [
    entry.isDir ? createElement('span', { class: 'folder-icon', 'aria-hidden': 'true' }) : createBadge(badgeText(entry.ext), group),
    createElement('span', { class: 'entry-name', text: entry.name }),
    createElement('span', { class: 'entry-meta', text: meta }),
  ]);
}

/**
 * Builds one row of the sidebar tree. The children list fills when the row opens.
 *
 * @param {{name: string, path: string}} folder - the folder.
 * @param {string} [label] - the shown name. The default is the folder name.
 * @returns {HTMLLIElement} the row, with data-path set and an empty, hidden children list.
 * @complexity O(1) time, O(1) space.
 */
export function buildTreeNode(folder, label) {
  return createElement('li', { class: 'tree-node', dataset: { path: folder.path } }, [
    createElement('div', { class: 'tree-row' }, [
      createElement('button', { class: 'twisty', type: 'button', 'aria-expanded': 'false', 'aria-label': `Open ${folder.name}` }),
      createElement('a', { class: 'tree-link', href: viewHref(folder.path), text: label || folder.name, title: folder.path }),
    ]),
    createElement('ul', { class: 'tree-children', hidden: true }),
  ]);
}

/**
 * Fills the children list of a tree row with its subfolders, once.
 *
 * @param {HTMLLIElement} node - the tree row.
 * @param {object[]} entries - the folder entries from /api/list.
 * @param {Map<string, HTMLLIElement>} nodes - the path index of all rows. New rows are added to it.
 * @returns {number} the number of subfolder rows added. 0 when the row was filled before.
 * @complexity O(n log n) time for the sort, O(n) space.
 */
export function fillTreeChildren(node, entries, nodes) {
  if (node.dataset.loaded === 'true') {
    return 0;
  }
  const folders = sortEntries(entries.filter((entry) => entry.isDir), SORT_KEYS.name);
  const children = folders.map((folder) => buildTreeNode(folder));
  children.forEach((child) => nodes.set(child.dataset.path, child));
  node.querySelector(':scope > .tree-children').append(...children);
  node.dataset.loaded = 'true';
  node.classList.toggle('is-leaf', folders.length === 0);
  return folders.length;
}

/**
 * Makes the children list of a loaded tree row match a new listing. Rows that stay keep their open state.
 *
 * @param {HTMLLIElement} node - the tree row; it must have been filled before.
 * @param {object[]} entries - the new folder entries from /api/list.
 * @param {Map<string, HTMLLIElement>} nodes - the path index of all rows. New rows are added; removed rows and their
 * subrows are deleted from it.
 * @returns {{added: number, removed: number}} the subfolder rows added and removed. Both 0 when nothing changed.
 * @businessLogic The sidebar loads a folder once, so a folder made later shows only after this sync.
 * @complexity O(n log n) time for the sort plus O(r) for removed subtrees, O(n) space.
 */
export function syncTreeChildren(node, entries, nodes) {
  const list = node.querySelector(':scope > .tree-children');
  const existing = new Map([...list.children].map((child) => [child.dataset.path, child]));
  const folders = sortEntries(entries.filter((entry) => entry.isDir), SORT_KEYS.name);
  const kept = new Set(folders.map((folder) => folder.path));
  const removedRows = [...existing.values()].filter((child) => !kept.has(child.dataset.path));
  const rows = folders.map((folder) => existing.get(folder.path) || buildTreeNode(folder));
  const added = rows.filter((row) => !existing.has(row.dataset.path));
  removedRows.flatMap((row) => [row, ...row.querySelectorAll('.tree-node')]).forEach((row) => nodes.delete(row.dataset.path));
  added.forEach((row) => nodes.set(row.dataset.path, row));
  if (added.length > 0 || removedRows.length > 0) {
    list.replaceChildren(...rows);
    node.classList.toggle('is-leaf', rows.length === 0);
  }
  return { added: added.length, removed: removedRows.length };
}

/**
 * Opens or closes a tree row.
 *
 * @param {HTMLLIElement} node - the tree row.
 * @param {boolean} isOpen - true to open.
 * @returns {void}
 * @complexity O(1) time, O(1) space.
 */
export function setTreeNodeOpen(node, isOpen) {
  node.querySelector(':scope > .tree-children').hidden = !isOpen;
  node.querySelector(':scope > .tree-row > .twisty').setAttribute('aria-expanded', String(isOpen));
}

/**
 * Counts the folders, the files and the bytes of a listing.
 *
 * @param {object[]} entries - the entries.
 * @returns {{folders: number, files: number, bytes: number}} the counts.
 * @complexity O(n) time, O(1) space.
 */
export function summariseEntries(entries) {
  return entries.reduce((sum, entry) => ({
    folders: sum.folders + Number(entry.isDir), files: sum.files + Number(!entry.isDir), bytes: sum.bytes + (entry.isDir ? 0 : entry.size),
  }), { folders: 0, files: 0, bytes: 0 });
}
