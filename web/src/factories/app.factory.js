/**
 * @file Owns the wiring of the page. It constructs every service and component and connects them.
 */

import { HeaderBar } from '../components/header.component.js';
import { FolderView } from '../components/folderview.component.js';
import { Notifier } from '../components/notifier.component.js';
import { SearchResults } from '../components/searchresults.component.js';
import { Sidebar } from '../components/sidebar.component.js';
import { Toolbar } from '../components/toolbar.component.js';
import { ClientLogger } from '../services/clientlogger.service.js';
import { DiagramService } from '../services/diagram.service.js';
import { HighlighterService } from '../services/highlighter.service.js';
import { MarkdownService } from '../services/markdown.service.js';
import { PresenceChannel } from '../services/presence.service.js';
import { ViewerApp } from '../services/viewer.service.js';
import { ELEMENT_IDS, MERMAID_CONFIG, ROUTES, TOAST_MS } from '../types/viewer.types.js';
import { apiUrl, fetchJson } from '../utils/api/api.utils.js';
import { parseEmlMessage, parseMsgMessage } from '../utils/email/email.utils.js';
import {
  loadDocx, loadMarkdownParts, loadMermaid, loadMsgReader, loadPdf, loadPostalMime, loadPurify, loadSheet, loadShiki, loadSqlite,
} from '../utils/loaders/loaders.utils.js';
import { sendLogEntries } from '../utils/logging/log.utils.js';
import { buildRendererMaker } from './renderer.factory.js';

/**
 * Builds the page controller.
 *
 * @param {Window} page - the browser window.
 * @returns {ViewerApp} the controller, not started.
 * @complexity O(1) time, O(1) space.
 */
export function buildViewerApp(page) {
  const element = (id) => page.document.getElementById(id);
  const timers = { setTimeout: page.setTimeout.bind(page), clearTimeout: page.clearTimeout.bind(page) };
  const logger = new ClientLogger(sendLogEntries, timers);
  const highlighter = new HighlighterService(loadShiki, logger);
  const diagrams = new DiagramService(loadMermaid, MERMAID_CONFIG, logger);
  const notifier = new Notifier(element(ELEMENT_IDS.notice), timers, TOAST_MS);
  const fetchList = (path) => fetchJson(apiUrl(ROUTES.list, { path }));
  const dependencies = {
    logger, highlighter, diagrams,
    markdown: new MarkdownService(loadMarkdownParts, highlighter, diagrams, logger),
    loaders: { pdf: loadPdf, docx: loadDocx, sheet: loadSheet, sqlite: loadSqlite, purify: loadPurify },
    emailParsers: {
      eml: async (bytes) => parseEmlMessage(await loadPostalMime(), bytes),
      msg: async (bytes) => parseMsgMessage(await loadMsgReader(), bytes),
    },
    navigate: (path, viewAs) => app.navigate(path, viewAs),
  };
  const app = new ViewerApp({
    window: page, stage: element(ELEMENT_IDS.stage), logger, notifier,
    presence: new PresenceChannel((url) => new page.WebSocket(url), page.location.host, timers, logger),
    header: new HeaderBar({
      brand: element(ELEMENT_IDS.brand), crumbs: element(ELEMENT_IDS.crumbs), search: element(ELEMENT_IDS.search),
      navBack: element(ELEMENT_IDS.navBack), navForward: element(ELEMENT_IDS.navForward), navReload: element(ELEMENT_IDS.navReload),
    }, timers),
    sidebar: new Sidebar(element(ELEMENT_IDS.sidebar), fetchList, logger),
    toolbar: new Toolbar(element(ELEMENT_IDS.toolbar), page.navigator.clipboard, notifier, logger),
    folderView: new FolderView(page.localStorage),
    searchResults: new SearchResults(),
    createRenderer: buildRendererMaker(dependencies),
  });
  return app;
}
