/**
 * @file Owns the renderer template: one mount with timing, logs and errors, and one dispose that frees memory.
 */

import { describeError } from '../utils/logging/log.utils.js';

/**
 * @typedef {object} RendererDependencies
 * @property {import('../services/clientlogger.service.js').ClientLogger} logger - the page logger.
 * @property {import('../services/highlighter.service.js').HighlighterService} highlighter - colours code.
 * @property {import('../services/diagram.service.js').DiagramService} diagrams - renders Mermaid.
 * @property {import('../services/markdown.service.js').MarkdownService} markdown - renders Markdown.
 * @property {Record<string, () => Promise<any>>} loaders - load the large libraries on first use.
 * @property {Record<string, (bytes: ArrayBuffer) => Promise<object>>} emailParsers - parse ".eml" and ".msg".
 * @property {(path: string, viewAs?: string) => void} navigate - opens a path in this tab.
 */

/**
 * The base of every file view.
 *
 * Why: each view gets the same timing, success log, error log and memory release. A subclass writes only
 * renderInto and, when it holds resources, adds release functions to this.cleanups.
 */
export class BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. Each subclass sets its own. */
  static key = 'base';

  /**
   * @param {RendererDependencies} dependencies - the shared services.
   */
  constructor(dependencies) {
    /** The shared services. */
    this.dependencies = dependencies;
    /** The page logger. */
    this.logger = dependencies.logger;
    /** Functions that free memory when the view closes: object URLs, PDF documents, databases, fonts. */
    this.cleanups = [];
  }

  /**
   * Shows a file in a host element.
   *
   * @param {HTMLElement} host - the element of the view. It is in the page, so a view can measure its size.
   * @param {object} fileInfo - the file info from /api/info.
   * @returns {Promise<object>} the counts that the view reports, for example the page count.
   * @throws {Error} the view error, after it is logged. The caller shows it in the page.
   * @complexity O(1) time, O(1) space, plus renderInto.
   */
  async mount(host, fileInfo) {
    const startedAt = performance.now();
    const renderer = this.constructor.key;
    try {
      const details = (await this.renderInto(host, fileInfo)) || {};
      this.logger.info('file shown', { renderer, ext: fileInfo.ext, bytes: fileInfo.size, ms: Math.round(performance.now() - startedAt), ...details });
      return details;
    } catch (error) {
      this.logger.error(`${this.constructor.name}.mount failed`, { renderer, ext: fileInfo.ext, bytes: fileInfo.size, path: fileInfo.path, ...describeError(error) });
      throw error instanceof Error ? error : new Error(String(error));
    }
  }

  /**
   * Draws the file. Each subclass writes this hook; mount owns its error handling and its logs.
   *
   * @param {HTMLElement} host - the element of the view.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object | void>} the counts for the success log.
   * @throws {Error} always in the base class, because a subclass must write this hook.
   * @complexity Set by the subclass.
   */
  async renderInto(host, fileInfo) {
    throw new Error(`${this.constructor.name} must write renderInto for ${fileInfo.ext}`);
  }

  /**
   * Frees the memory of the view. The viewer calls it before it shows the next file.
   *
   * @returns {number} the number of release functions that ran.
   * @businessLogic A release that fails is logged as a warning, so one bad release does not stop the others.
   * @complexity O(c) time, O(1) space in the cleanups.
   */
  dispose() {
    const cleanups = this.cleanups.splice(0, this.cleanups.length);
    const failures = cleanups.map((cleanup) => Promise.resolve().then(cleanup)).map((outcome) => outcome.catch((error) => {
      this.logger.warn('view release failed', { renderer: this.constructor.key, ...describeError(error) });
    }));
    return failures.length;
  }
}
