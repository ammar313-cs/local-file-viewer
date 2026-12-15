/**
 * @file Owns the bar above the view: the item name, its details, the view switch and the actions.
 */

import { KIND_BY_RENDERER, MESSAGES, OPEN_ACTIONS, ROUTES, VIEW_LABELS } from '../types/viewer.types.js';
import { postJson, rawUrl } from '../utils/api/api.utils.js';
import { createBadge, createElement } from '../utils/dom/dom.utils.js';
import { badgeText, formatBytes, formatDate } from '../utils/format/format.utils.js';
import { describeError } from '../utils/logging/log.utils.js';
import { viewHref } from '../utils/route/route.utils.js';

/**
 * The bar above the view.
 */
export class Toolbar {
  /**
   * @param {HTMLElement} element - the bar element.
   * @param {{writeText: (text: string) => Promise<void>}} clipboard - the browser clipboard.
   * @param {import('./notifier.component.js').Notifier} notifier - shows short messages.
   * @param {import('../services/clientlogger.service.js').ClientLogger} logger - the page logger.
   */
  constructor(element, clipboard, notifier, logger) {
    /** The bar element. */
    this.element = element;
    /** The browser clipboard. */
    this.clipboard = clipboard;
    /** Shows short messages. */
    this.notifier = notifier;
    /** The page logger. */
    this.logger = logger;
  }

  /**
   * Draws the bar for a file.
   *
   * @param {object} itemInfo - the file info.
   * @param {{key: string, views: string[]}} selection - the shown view and the available views.
   * @returns {number} the number of views in the switch.
   * @complexity O(v) time and space in the views.
   */
  renderFile(itemInfo, selection) {
    const kind = KIND_BY_RENDERER[selection.key] || KIND_BY_RENDERER.hex;
    const views = selection.views.map((key) => createElement('a', {
      class: key === selection.key ? 'view-tab is-active' : 'view-tab', href: viewHref(itemInfo.path, key), text: VIEW_LABELS[key] || key,
    }));
    this.element.replaceChildren(
      createElement('div', { class: 'item-title' }, [createBadge(badgeText(itemInfo.ext), kind.group), createElement('h1', { text: itemInfo.name }),
        createElement('span', { class: 'item-meta', text: [kind.label, formatBytes(itemInfo.size), formatDate(itemInfo.modified)].filter(Boolean).join(' · ') })]),
      createElement('nav', { class: 'view-switch', 'aria-label': 'View as' }, views),
      this.buildActions(itemInfo, true),
    );
    return views.length;
  }

  /**
   * Draws the bar for a folder.
   *
   * @param {object} itemInfo - the folder info.
   * @param {string} summary - the counts line, for example "12 folders · 40 files · 3.1 MB".
   * @returns {void}
   * @complexity O(1) time, O(1) space.
   */
  renderFolder(itemInfo, summary) {
    this.element.replaceChildren(
      createElement('div', { class: 'item-title' }, [createElement('span', { class: 'folder-icon', 'aria-hidden': 'true' }), createElement('h1', { text: itemInfo.name }),
        createElement('span', { class: 'item-meta', text: summary })]),
      this.buildActions(itemInfo, false),
    );
  }

  /**
   * Builds the action buttons.
   *
   * @param {object} itemInfo - the item info.
   * @param {boolean} isFile - true adds "Open in app" and "Download".
   * @returns {HTMLElement} the button group.
   * @complexity O(1) time, O(1) space.
   */
  buildActions(itemInfo, isFile) {
    const button = (text, onClick, title) => createElement('button', { class: 'button', type: 'button', text, title, on: { click: onClick } });
    return createElement('div', { class: 'actions' }, [
      isFile ? button('Open in app', () => this.openOutside(itemInfo, OPEN_ACTIONS.app), 'Open with the default Mac app') : null,
      button('Show in Finder', () => this.openOutside(itemInfo, OPEN_ACTIONS.finder)),
      button('Copy path', () => this.copyPath(itemInfo)),
      isFile ? createElement('a', { class: 'button', href: `${rawUrl(itemInfo.path)}?download=1`, text: 'Download' }) : null,
    ]);
  }

  /**
   * Asks the server to open the item in its Mac app, or to show it in Finder.
   *
   * @param {object} itemInfo - the item info.
   * @param {string} action - a key of OPEN_ACTIONS.
   * @returns {Promise<boolean>} true when the server ran "open". False when it failed; the message shows on the page.
   * @businessLogic This is a click boundary, so a failure is logged and shown, not thrown.
   * @complexity O(1) time, O(1) space.
   */
  async openOutside(itemInfo, action) {
    try {
      await postJson(ROUTES.open, { path: itemInfo.path, action });
      this.logger.info('opened outside the browser', { action, ext: itemInfo.ext });
      return true;
    } catch (error) {
      this.logger.error('Toolbar.openOutside failed', { action, path: itemInfo.path, ...describeError(error) });
      this.notifier.show(`Could not open: ${describeError(error).error}`, 'error');
      return false;
    }
  }

  /**
   * Copies the item path to the clipboard.
   *
   * @param {object} itemInfo - the item info.
   * @returns {Promise<boolean>} true when the path was copied. False when the browser refused; the message shows.
   * @businessLogic This is a click boundary, so a failure is logged and shown, not thrown.
   * @complexity O(n) time, O(n) space in the path.
   */
  async copyPath(itemInfo) {
    try {
      await this.clipboard.writeText(itemInfo.path);
      this.notifier.show(MESSAGES.copied);
      this.logger.info('path copied', { ext: itemInfo.ext });
      return true;
    } catch (error) {
      this.logger.error('Toolbar.copyPath failed', describeError(error));
      this.notifier.show('The browser did not allow the copy.', 'error');
      return false;
    }
  }
}
