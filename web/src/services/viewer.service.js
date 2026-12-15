/**
 * @file Owns the page controller: it reads the address, asks the server for the item, and shows a folder,
 * a file view, search results or the start page.
 */

import { LIMITS, NOT_FOUND_CODE, ROUTES, TITLE_SUFFIX } from '../types/viewer.types.js';
import { apiUrl, fetchJson } from '../utils/api/api.utils.js';
import { createElement } from '../utils/dom/dom.utils.js';
import { summariseEntries } from '../utils/folder/folder.utils.js';
import { formatBytes, parentPath } from '../utils/format/format.utils.js';
import { describeError } from '../utils/logging/log.utils.js';
import { internalViewLink, readRoute, viewHref } from '../utils/route/route.utils.js';
import { selectRenderer } from '../utils/select/select.utils.js';
import { fileSignature, listingSignature } from '../utils/refresh/refresh.utils.js';
import { visibleRoots } from '../utils/roots/roots.utils.js';
import { applyTheme, buildErrorPanel, buildLoading, loadingMessage } from '../utils/stage/stage.utils.js';

/**
 * The page controller. Each show call gets a ticket; a slower, older call stops when a newer one started.
 */
export class ViewerApp {
  /**
   * @param {object} parts - the page parts.
   * @param {Window} parts.window - the browser window.
   * @param {HTMLElement} parts.stage - the main area.
   * @param {import('./clientlogger.service.js').ClientLogger} parts.logger - the page logger.
   * @param {import('./presence.service.js').PresenceChannel} parts.presence - the tab presence socket.
   * @param {import('../components/header.component.js').HeaderBar} parts.header - the top bar.
   * @param {import('../components/sidebar.component.js').Sidebar} parts.sidebar - the folder tree.
   * @param {import('../components/toolbar.component.js').Toolbar} parts.toolbar - the bar above the view.
   * @param {import('../components/folderview.component.js').FolderView} parts.folderView - the folder view.
   * @param {import('../components/searchresults.component.js').SearchResults} parts.searchResults - the results view.
   * @param {(key: string) => import('../renderers/base.renderer.js').BaseRenderer} parts.createRenderer - makes a view.
   */
  constructor(parts) {
    /** The page parts. */
    this.parts = parts;
    this.isIndexFrame = parts.window.location?.pathname === '/ifs-frame';
    /** The page logger. */
    this.logger = parts.logger;
    /** The number of the newest show call. */
    this.ticket = 0;
    /** The open file view, or null. */
    this.current = null;
    /** The shown item info, or null on the start page. */
    this.currentInfo = null;
    /** The roots from the server. */
    this.roots = [];
    /**
     * The root of the first item that this tab showed, or null before the first item.
     * Why: a tab opened from an isolated root stays in that root, so even its start page never lists other roots.
     */
    this.tabRoot = null;
    /** The change signature of the shown folder or file; "" on the start page, the search view or an error. */
    this.shownSignature = null;
    /** True while a live check runs, so two checks never overlap. */
    this.isChecking = false;
    /** The search text of the shown results; "" while a folder, a file or the start page shows. Reload uses it. */
    this.shownQuery = '';
  }

  /**
   * Starts the page: presence socket, link and history handling, roots, and the first view.
   *
   * @returns {Promise<string>} the outcome of the first view: "folder", "file", "start", "stale" or "error".
   * @businessLogic This is the page boundary, so a failure is logged and shown, not thrown.
   * @complexity O(r) time and space in the roots, plus the first view.
   */
  async start() {
    const { window: page } = this.parts;
    try {
      this.parts.presence.connect();
      page.document.addEventListener('click', (event) => this.followLink(event));
      page.addEventListener('popstate', () => this.show(readRoute(page.location)));
      page.addEventListener('pagehide', () => this.logger.flush());
      this.parts.header.bindSearch((query) => this.search(query), page.document);
      this.parts.header.bindNavigation(page, () => this.reloadShown());
      page.document.addEventListener('visibilitychange', () => this.checkOnReturn());
      page.setInterval(() => this.checkShownItem(), LIMITS.liveCheckMs);
      this.roots = (await fetchJson(ROUTES.roots)).roots;
      this.parts.sidebar.renderRoots(this.roots);
      const outcome = await this.show(readRoute(page.location));
      this.logger.info('viewer page started', { roots: this.roots.length, outcome });
      return outcome;
    } catch (error) {
      this.logger.error('ViewerApp.start failed', describeError(error));
      this.parts.stage.replaceChildren(buildErrorPanel(error, ''));
      return 'error';
    }
  }

  /**
   * Opens a path in this tab and adds it to the browser history.
   *
   * @param {string} path - the absolute path.
   * @param {string} [viewAs] - a view key, or "" for the default view.
   * @returns {Promise<string>} the outcome of show.
   * @complexity O(1) time, O(1) space, plus the view.
   */
  async navigate(path, viewAs = '') {
    this.parts.window.history.pushState({}, '', viewHref(path, viewAs));
    this.parts.header.clearSearch();
    return this.show({ path, viewAs });
  }

  /**
   * Opens a /view link of this server without a page reload. Other links keep their normal action.
   *
   * @param {MouseEvent} event - the click.
   * @returns {boolean} true when the click was taken over.
   * @complexity O(n) time, O(n) space in the link length.
   */
  followLink(event) {
    const url = internalViewLink(event, event.target.closest?.('a[href]') || null, this.parts.window.location);
    if (!url) {
      return false;
    }
    event.preventDefault();
    const route = readRoute(url);
    this.navigate(route.path, route.viewAs);
    return true;
  }

  /**
   * Shows the item of a route: the start page, a folder or a file.
   *
   * @param {{path: string, viewAs: string}} route - the route.
   * @returns {Promise<string>} "start", "folder", "file", "stale" (a newer call took over) or "error".
   * @businessLogic This is the view boundary: a failure is logged and shown as an error panel, not thrown.
   * @complexity O(1) requests, plus the view.
   */
  async show(route) {
    this.ticket += 1;
    const ticket = this.ticket;
    this.current?.dispose();
    this.current = null;
    this.shownSignature = null;
    this.shownQuery = '';
    try {
      if (!route.path) {
        return this.showStart();
      }
      this.parts.stage.replaceChildren(buildLoading('Opening…'));
      const itemInfo = await fetchJson(apiUrl(ROUTES.info, { path: route.path }));
      if (ticket !== this.ticket) {
        return 'stale';
      }
      this.currentInfo = itemInfo;
      this.reportIndexSelection({path:itemInfo.path,kind:itemInfo.isDir?'folder':'file'});
      this.shownSignature = itemInfo.isDir ? null : fileSignature(itemInfo);
      applyTheme(this.parts.window.document, itemInfo.root.theme);
      this.tabRoot = this.tabRoot || itemInfo.root;
      this.parts.sidebar.limitRoots(visibleRoots(this.roots, this.tabRoot));
      this.parts.window.document.title = `${itemInfo.name} · ${TITLE_SUFFIX}`;
      this.parts.header.renderCrumbs(itemInfo.crumbs, itemInfo.root);
      this.parts.sidebar.revealPath(itemInfo);
      return itemInfo.isDir ? await this.showFolder(itemInfo, ticket) : await this.showFile(itemInfo, route.viewAs);
    } catch (error) {
      this.logger.error('ViewerApp.show failed', { path: route.path, viewAs: route.viewAs, ...describeError(error) });
      this.parts.stage.replaceChildren(buildErrorPanel(error, route.path));
      return 'error';
    }
  }

  /**
   * Shows the start page with the roots.
   *
   * @returns {string} "start".
   * @complexity O(r) time and space.
   */
  showStart() {
    const host = createElement('div', { class: 'view view-start' });
    this.currentInfo = null;
    this.reportIndexSelection(null);
    const shownRoots = visibleRoots(this.roots, this.tabRoot);
    this.parts.sidebar.limitRoots(shownRoots);
    this.parts.toolbar.renderFolder({ name: TITLE_SUFFIX, path: '' }, `${shownRoots.length} libraries`);
    this.parts.stage.replaceChildren(host);
    this.parts.folderView.renderRoots(host, shownRoots);
    this.logger.info('start page shown', { roots: shownRoots.length, tabRoot: this.tabRoot?.key || 'none' });
    return 'start';
  }

  /** Tell only the dedicated index parent which validated native file or folder is active. */
  reportIndexSelection(selection) {
    const page=this.parts.window;
    if (page.parent && page.parent!==page && this.isIndexFrame) {
      page.parent.postMessage({type:'ifs-index-selection',selection},'*');
    }
  }

  /**
   * Shows a folder listing.
   *
   * @param {object} itemInfo - the folder info.
   * @param {number} ticket - the ticket of the show call.
   * @returns {Promise<string>} "folder", or "stale" when a newer call took over.
   * @throws {Error} when the listing fails; show logs and displays it.
   * @complexity O(n log n) time, O(n) space in the entries.
   */
  async showFolder(itemInfo, ticket) {
    const listing = await fetchJson(apiUrl(ROUTES.list, { path: itemInfo.path }));
    if (ticket !== this.ticket) {
      return 'stale';
    }
    this.shownSignature = listingSignature(listing.entries);
    const counts = summariseEntries(listing.entries);
    this.parts.toolbar.renderFolder(itemInfo, `${counts.folders} folders · ${counts.files} files · ${formatBytes(counts.bytes)}`);
    const host = createElement('div', { class: 'view view-folder' });
    this.parts.stage.replaceChildren(host);
    this.parts.folderView.render(host, listing);
    if (listing.truncated || listing.skipped > 0) {
      this.logger.warn('folder listing incomplete', { entries: listing.entries.length, truncated: listing.truncated, skipped: listing.skipped });
    }
    this.logger.info('folder shown', { root: itemInfo.root.key, folders: counts.folders, files: counts.files });
    return 'folder';
  }

  /**
   * Shows a file in its view.
   *
   * @param {object} itemInfo - the file info.
   * @param {string} viewAs - the requested view, or "".
   * @returns {Promise<string>} "file".
   * @throws {Error} when the view fails; show logs and displays it.
   * @complexity O(1) time and space, plus the view.
   */
  async showFile(itemInfo, viewAs) {
    const selection = selectRenderer(itemInfo, viewAs);
    if (selection.isRequestIgnored) {
      this.logger.warn('requested view not available; default view shown', { viewAs, ext: itemInfo.ext, shown: selection.key });
    }
    this.parts.toolbar.renderFile(itemInfo, selection);
    const renderer = this.parts.createRenderer(selection.key);
    this.current = renderer;
    const host = createElement('div', { class: `view view-${selection.key}` });
    const loading = buildLoading(loadingMessage(selection.key, itemInfo));
    this.parts.stage.replaceChildren(loading, host);
    await renderer.mount(host, itemInfo);
    loading.remove();
    return 'file';
  }

  /**
   * Checks whether the shown folder or file changed on disk, and shows it again when it did.
   *
   * @returns {Promise<string>} "skipped" (hidden tab, no shown item, or a check already running), "unchanged",
   * "refreshed", "stale" (the user moved on) or "failed".
   * @businessLogic It runs every LIMITS.liveCheckMs while the tab is visible, so a new, removed or changed file shows
   * without a reload. A hidden tab makes no requests. When the shown item was deleted, the page shows the
   * not-found panel, which ends the checks. Any other failure is degraded, not fatal: it is logged as a warning and
   * the shown view stays.
   * @complexity O(1) requests; O(n) time and space for a folder of n entries.
   */
  async checkShownItem() {
    const itemInfo = this.currentInfo;
    const isVisible = this.parts.window.document.visibilityState === 'visible';
    if (!isVisible || !itemInfo || this.shownSignature === null || this.isChecking) {
      return 'skipped';
    }
    this.isChecking = true;
    const ticket = this.ticket;
    try {
      const route = itemInfo.isDir ? ROUTES.list : ROUTES.info;
      const answer = await fetchJson(apiUrl(route, { path: itemInfo.path }));
      const signature = itemInfo.isDir ? listingSignature(answer.entries) : fileSignature(answer);
      if (ticket !== this.ticket) {
        return 'stale';
      }
      if (signature === this.shownSignature) {
        return 'unchanged';
      }
      this.logger.info('shown item changed on disk; updating the view', { isDir: itemInfo.isDir, root: itemInfo.root.key });
      if (itemInfo.isDir && this.parts.folderView.update(itemInfo.path, answer)) {
        this.shownSignature = signature;
        const counts = summariseEntries(answer.entries);
        this.parts.toolbar.renderFolder(itemInfo, `${counts.folders} folders · ${counts.files} files · ${formatBytes(counts.bytes)}`);
        this.parts.sidebar.applyListing(itemInfo.path, answer.entries);
        return 'refreshed';
      }
      await this.show(readRoute(this.parts.window.location));
      return 'refreshed';
    } catch (error) {
      if (ticket !== this.ticket) return 'stale';
      if (error.code === NOT_FOUND_CODE) {
        this.logger.warn('shown item was deleted; showing the not-found panel', { isDir: itemInfo.isDir });
        await this.show(readRoute(this.parts.window.location));
        return 'refreshed';
      }
      this.logger.warn('live check failed; the shown view stays', { isDir: itemInfo.isDir, ...describeError(error) });
      return 'failed';
    } finally {
      this.isChecking = false;
    }
  }

  /**
   * Checks the shown item and the open sidebar folders when the tab becomes visible again.
   *
   * @returns {Promise<string>} "hidden" when the tab became hidden; otherwise the outcome of checkShownItem.
   * @complexity O(f) requests for f open sidebar folders, plus one check.
   */
  async checkOnReturn() {
    if (this.parts.window.document.visibilityState !== 'visible') {
      return 'hidden';
    }
    this.parts.sidebar.reloadOpenFolders();
    return this.checkShownItem();
  }

  /**
   * Shows the shown folder, file or search again with fresh data, and lists the open sidebar folders again.
   *
   * @returns {Promise<string>} the outcome of show or search.
   * @businessLogic This is the Reload button. It never reloads the page, so the history and the tab stay.
   * @complexity O(f) requests for f open sidebar folders, plus the view.
   */
  async reloadShown() {
    const query = this.shownQuery;
    this.parts.sidebar.reloadOpenFolders();
    const outcome = query ? await this.search(query) : await this.show(readRoute(this.parts.window.location));
    if (outcome === 'error') this.parts.notifier.show('Refresh failed.', 'error');
    if (['folder', 'file', 'start', 'results'].includes(outcome)) this.parts.notifier.show('View refreshed.');
    this.logger.info('reload button used', { outcome, isSearch: Boolean(query) });
    return outcome;
  }

  /**
   * Searches names below the shown folder, or below the folder of the shown file.
   *
   * @param {string} query - the search text. "" returns to the shown item.
   * @returns {Promise<string>} "results", "short" (too few characters), "stale", "error", or the outcome of show.
   * @businessLogic This is an input boundary, so a failure is logged and shown, not thrown.
   * @complexity O(1) requests; the server bounds the walk.
   */
  async search(query) {
    if (!query) {
      return this.show(readRoute(this.parts.window.location));
    }
    if (query.length < LIMITS.searchMinChars) {
      return 'short';
    }
    this.ticket += 1;
    const ticket = this.ticket;
    const itemInfo = this.currentInfo;
    const scope = itemInfo ? (itemInfo.isDir ? itemInfo.path : parentPath(itemInfo.path)) : this.roots[0]?.path || '';
    try {
      const response = await fetchJson(apiUrl(ROUTES.search, { q: query, path: scope }));
      if (ticket !== this.ticket) {
        return 'stale';
      }
      this.current?.dispose();
      this.current = null;
      this.shownSignature = null;
      const host = createElement('div', { class: 'view view-search' });
      this.parts.stage.replaceChildren(host);
      const count = this.parts.searchResults.render(host, response);
      this.shownQuery = query;
      if (response.truncated) {
        this.logger.warn('search stopped at its limit', { results: count, visited: response.visited });
      }
      this.logger.info('search shown', { results: count, visited: response.visited, chars: query.length });
      return 'results';
    } catch (error) {
      this.logger.error('ViewerApp.search failed', { scope, chars: query.length, ...describeError(error) });
      this.parts.stage.replaceChildren(buildErrorPanel(error, ''));
      return 'error';
    }
  }
}

