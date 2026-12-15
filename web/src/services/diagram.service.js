/**
 * @file Owns the Mermaid diagrams. It loads Mermaid once, when the first diagram shows.
 */

import { describeError } from '../utils/logging/log.utils.js';

/**
 * Renders Mermaid text to SVG text in strict security mode.
 */
export class DiagramService {
  /**
   * @param {() => Promise<{default: object}>} loadMermaid - loads the Mermaid module.
   * @param {object} mermaidConfig - the Mermaid initialize options.
   * @param {import('./clientlogger.service.js').ClientLogger} logger - the page logger.
   */
  constructor(loadMermaid, mermaidConfig, logger) {
    /** Loads the Mermaid module. */
    this.loadMermaid = loadMermaid;
    /** The Mermaid initialize options. */
    this.mermaidConfig = mermaidConfig;
    /** The page logger. */
    this.logger = logger;
    /** The initialised Mermaid object, made at the first call. */
    this.ready = null;
    /** A counter for unique SVG element ids. */
    this.count = 0;
  }

  /**
   * Renders one diagram.
   *
   * @param {string} source - the Mermaid text.
   * @returns {Promise<string>} the SVG text.
   * @throws {Error} with the Mermaid parse message when the text is not a valid diagram.
   * @businessLogic securityLevel "strict" makes Mermaid clean the labels and turn off click actions.
   * The page CSP also blocks inline scripts.
   * @complexity O(n) time and space in the diagram size, plus one Mermaid load.
   */
  async renderDiagram(source) {
    try {
      this.ready ??= this.loadMermaid().then((module) => {
        module.default.initialize(this.mermaidConfig);
        return module.default;
      });
      const mermaid = await this.ready;
      this.count += 1;
      const { svg } = await mermaid.render(`lfv-diagram-${this.count}`, source);
      return svg;
    } catch (error) {
      this.logger.error('DiagramService.renderDiagram failed', { chars: source.length, ...describeError(error) });
      throw error instanceof Error ? error : new Error(String(error));
    }
  }
}
