/**
 * @file Owns the page address: /view?path=<absolute path>&as=<view>. All functions are pure.
 */

import { ROUTES, VIEW_AS_PARAM } from '../../types/viewer.types.js';

/**
 * Reads the file path and the requested view from a page address.
 *
 * @param {Location | URL} location - the page address.
 * @returns {{path: string, viewAs: string}} the path ("" when none) and the view key ("" for the default view).
 * @complexity O(n) time, O(n) space in the address length.
 */
export function readRoute(location) {
  const params = new URLSearchParams(location.search);
  return { path: params.get('path') || '', viewAs: params.get(VIEW_AS_PARAM) || '' };
}

/**
 * Builds the page address of a file or a folder.
 *
 * @param {string} path - the absolute path.
 * @param {string} [viewAs] - a view key. Empty for the default view.
 * @returns {string} for example "/view?path=%2FUsers%2Fme%2Fa.md".
 * @complexity O(n) time, O(n) space.
 */
export function viewHref(path, viewAs = '') {
  const params = new URLSearchParams({ path });
  if (viewAs) {
    params.set(VIEW_AS_PARAM, viewAs);
  }
  return `${ROUTES.view}?${params.toString()}`;
}

/**
 * Reports whether a click on a link should open the link inside this page, without a reload.
 *
 * @param {MouseEvent} event - the click.
 * @param {HTMLAnchorElement | null} anchor - the clicked link, or null.
 * @param {Location} location - the page address.
 * @returns {URL | null} the link address when it is a plain left click on a /view link of this server. Null for
 * other links, modified clicks (new tab), "target" links and download links; the browser handles those.
 * @complexity O(n) time, O(n) space in the link length.
 */
export function internalViewLink(event, anchor, location) {
  const isPlainClick = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  if (!anchor || event.defaultPrevented || !isPlainClick || anchor.target || anchor.hasAttribute('download')) {
    return null;
  }
  const url = new URL(anchor.href, location.href);
  return url.origin === location.origin && url.pathname === ROUTES.view ? url : null;
}
