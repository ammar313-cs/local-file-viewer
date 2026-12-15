/**
 * @file Owns the rendering of Markdown text to a page part, with maths, coloured code and Mermaid diagrams.
 */

import { MARKDOWN_OPTIONS, MAX_MARKDOWN_BLOCKS, SANITIZE_OPTIONS } from '../types/viewer.types.js';
import { createElement, createNotice } from '../utils/dom/dom.utils.js';
import { describeError } from '../utils/logging/log.utils.js';
import {
  addHeadingIds, collectCodeBlocks, markTaskItems, rewriteDocumentLinks, splitFrontMatter,
} from '../utils/markdown/markdown.utils.js';

/**
 * Renders Markdown for the Markdown view and for the text cells of notebooks.
 */
export class MarkdownService {
  /**
   * @param {() => Promise<{MarkdownIt: Function, katexPlugin: Function, purify: {sanitize: Function}}>} loadParts -
   *   loads markdown-it, the KaTeX plugin and DOMPurify.
   * @param {import('./highlighter.service.js').HighlighterService} highlighter - colours code blocks.
   * @param {import('./diagram.service.js').DiagramService} diagrams - renders "mermaid" code blocks.
   * @param {import('./clientlogger.service.js').ClientLogger} logger - the page logger.
   */
  constructor(loadParts, highlighter, diagrams, logger) {
    /** Loads the Markdown parts. */
    this.loadParts = loadParts;
    /** Colours code blocks. */
    this.highlighter = highlighter;
    /** Renders Mermaid blocks. */
    this.diagrams = diagrams;
    /** The page logger. */
    this.logger = logger;
    /** The parser and the sanitizer, made at the first call. */
    this.ready = null;
  }

  /**
   * Renders Markdown text to an article element.
   *
   * @param {string} text - the Markdown text.
   * @param {string} folder - the absolute folder of the file, for relative links and images.
   * @returns {Promise<{article: HTMLElement, stats: {blocks: number, diagrams: number, failedBlocks: number}}>} the
   * article and its counts. A block that fails shows as plain text with a notice; it does not fail the article.
   * @throws {Error} when the Markdown parts fail to load.
   * @complexity O(n) time and space in the text, plus the code blocks.
   */
  async renderMarkdown(text, folder) {
    try {
      this.ready ??= this.loadParts().then(({ MarkdownIt, katexPlugin, purify }) => ({
        parser: new MarkdownIt(MARKDOWN_OPTIONS).use(katexPlugin, { throwOnError: false }), purify,
      }));
      const { parser, purify } = await this.ready;
      const { frontMatter, body } = splitFrontMatter(text);
      const article = createElement('article', { class: 'markdown-body' });
      article.innerHTML = purify.sanitize(parser.render(body), SANITIZE_OPTIONS);
      const frontBlock = frontMatter ? createElement('pre', { class: 'front-matter' }, [createElement('code', { class: 'language-yaml', text: frontMatter })]) : null;
      article.prepend(...(frontBlock ? [frontBlock] : []));
      rewriteDocumentLinks(article, folder);
      addHeadingIds(article);
      markTaskItems(article);
      const blocks = collectCodeBlocks(article);
      if (blocks.length > MAX_MARKDOWN_BLOCKS) {
        this.logger.warn('too many code blocks; later blocks stay plain', { blocks: blocks.length, limit: MAX_MARKDOWN_BLOCKS });
      }
      const results = await Promise.allSettled(blocks.slice(0, MAX_MARKDOWN_BLOCKS).map((block) => this.renderBlock(block)));
      const failed = results.filter((outcome) => outcome.status === 'rejected');
      if (failed.length > 0) {
        this.logger.warn('some code blocks failed; plain text shown', { failed: failed.length, blocks: blocks.length });
      }
      const diagrams = blocks.filter((block) => block.language === 'mermaid').length;
      return { article, stats: { blocks: blocks.length, diagrams, failedBlocks: failed.length } };
    } catch (error) {
      this.logger.error('MarkdownService.renderMarkdown failed', { chars: text.length, ...describeError(error) });
      throw error instanceof Error ? error : new Error(String(error));
    }
  }

  /**
   * Replaces one code block with a diagram or with coloured code.
   *
   * @param {{pre: HTMLElement, code: string, language: string}} block - the block.
   * @returns {Promise<string>} the language used.
   * @throws {Error} when the diagram or the colouring fails. The block then gets a notice and stays plain.
   * @complexity O(n) time and space in the block size.
   */
  async renderBlock(block) {
    try {
      const isDiagram = block.language === 'mermaid';
      const html = isDiagram ? await this.diagrams.renderDiagram(block.code) : (await this.highlighter.highlight(block.code, block.language)).html;
      const holder = createElement('div', { class: isDiagram ? 'diagram' : 'code-block' });
      holder.innerHTML = html;
      block.pre.replaceWith(holder);
      return block.language;
    } catch (error) {
      this.logger.error('MarkdownService.renderBlock failed', { language: block.language, chars: block.code.length, ...describeError(error) });
      block.pre.before(createNotice(`This ${block.language} block could not show: ${describeError(error).error}`, 'warn'));
      throw error instanceof Error ? error : new Error(String(error));
    }
  }
}
