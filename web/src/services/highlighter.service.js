/**
 * @file Owns the code colouring. It loads Shiki once, and each language only when a file needs it.
 */

import { CODE_THEME } from '../types/viewer.types.js';
import { describeError } from '../utils/logging/log.utils.js';

/**
 * Colours code with Shiki and its JavaScript regular-expression engine (no WebAssembly).
 */
export class HighlighterService {
  /**
   * @param {() => Promise<{createHighlighterCore: Function, createJavaScriptRegexEngine: Function,
   *   bundledLanguages: Record<string, Function>, theme: object}>} loadShiki - loads the Shiki parts.
   * @param {import('./clientlogger.service.js').ClientLogger} logger - the page logger.
   */
  constructor(loadShiki, logger) {
    /** Loads the Shiki parts. */
    this.loadShiki = loadShiki;
    /** The page logger. */
    this.logger = logger;
    /** The highlighter and the language table, made at the first call. */
    this.ready = null;
  }

  /**
   * Returns the HTML of coloured code. Each line is a span.line element, which the page numbers with CSS.
   *
   * @param {string} code - the code.
   * @param {string} language - a Shiki language id. "text" shows the code without colours.
   * @returns {Promise<{html: string, language: string}>} the HTML, and the language used. The language is "text"
   * when the requested one is not in the build (for example a grammar with a non-permissive licence).
   * @throws {Error} when Shiki fails to load.
   * @complexity O(n) time, O(n) space in the code length, plus one language load per new language.
   */
  async highlight(code, language) {
    try {
      this.ready ??= this.loadShiki().then(async (shiki) => ({
        shiki,
        highlighter: await shiki.createHighlighterCore({
          themes: [shiki.theme], langs: [], engine: shiki.createJavaScriptRegexEngine({ forgiving: true }),
        }),
      }));
      const { shiki, highlighter } = await this.ready;
      const loader = shiki.bundledLanguages[language];
      if (loader && !highlighter.getLoadedLanguages().includes(language)) {
        await highlighter.loadLanguage(loader);
      }
      const isLoaded = highlighter.getLoadedLanguages().includes(language);
      if (language !== 'text' && !isLoaded) {
        this.logger.warn('language not in build; plain text shown', { language });
      }
      const used = isLoaded ? language : 'text';
      return { html: highlighter.codeToHtml(code, { lang: used, theme: CODE_THEME }), language: used };
    } catch (error) {
      this.logger.error('HighlighterService.highlight failed', { language, chars: code.length, ...describeError(error) });
      throw error instanceof Error ? error : new Error(String(error));
    }
  }
}
