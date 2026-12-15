/**
 * @file Owns the steps that turn rendered Markdown HTML into a page part: front matter, links, headings,
 * task lists and code blocks. The functions keep no state.
 */

import { FRONT_MATTER_PATTERN, TASK_MARKER_PATTERN } from '../../types/viewer.types.js';
import { rawUrl } from '../api/api.utils.js';
import { isNonFileLink, linkPath, resolvePath } from '../format/format.utils.js';
import { viewHref } from '../route/route.utils.js';

/**
 * Splits the YAML front matter from the Markdown body.
 *
 * @param {string} text - the Markdown file text.
 * @returns {{frontMatter: string, body: string}} the front matter ("" when none) and the rest of the text.
 * @complexity O(n) time, O(n) space.
 */
export function splitFrontMatter(text) {
  const match = FRONT_MATTER_PATTERN.exec(text);
  return match ? { frontMatter: match[1], body: text.slice(match[0].length) } : { frontMatter: '', body: text };
}

/**
 * Points relative images to /raw and relative links to the viewer, so a document shows its neighbour files.
 *
 * @param {HTMLElement} article - the rendered document.
 * @param {string} folder - the absolute folder of the Markdown file.
 * @returns {{images: number, links: number}} the number of rewritten images and links.
 * @businessLogic Web links open in a new tab. "#anchor" links stay in the page.
 * @complexity O(e) time, O(1) extra space, where e is the number of links and images.
 */
export function rewriteDocumentLinks(article, folder) {
  const images = [...article.querySelectorAll('img[src]')].filter((image) => !isNonFileLink(image.getAttribute('src')));
  images.forEach((image) => image.setAttribute('src', rawUrl(resolvePath(folder, linkPath(image.getAttribute('src'))))));
  const anchors = [...article.querySelectorAll('a[href]')];
  const external = anchors.filter((anchor) => /^[a-z][a-z0-9+.-]*:/i.test(anchor.getAttribute('href')));
  external.forEach((anchor) => Object.assign(anchor, { target: '_blank', rel: 'noopener noreferrer' }));
  const local = anchors.filter((anchor) => !isNonFileLink(anchor.getAttribute('href')));
  local.forEach((anchor) => anchor.setAttribute('href', viewHref(resolvePath(folder, linkPath(anchor.getAttribute('href'))))));
  return { images: images.length, links: local.length };
}

/**
 * Gives each heading an id from its text, so "#section" links work.
 *
 * @param {HTMLElement} article - the rendered document.
 * @returns {number} the number of headings.
 * @complexity O(h) time, O(h) space in the headings.
 */
export function addHeadingIds(article) {
  const used = new Map();
  const headings = [...article.querySelectorAll('h1, h2, h3, h4, h5, h6')];
  headings.forEach((heading) => {
    const base = heading.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-') || 'section';
    const count = used.get(base) || 0;
    used.set(base, count + 1);
    heading.id ||= count === 0 ? base : `${base}-${count}`;
  });
  return headings.length;
}

/**
 * Turns "[ ] " and "[x] " at the start of list items into check boxes that cannot change.
 *
 * @param {HTMLElement} article - the rendered document.
 * @returns {number} the number of task items.
 * @complexity O(l) time, O(1) extra space in the list items.
 */
export function markTaskItems(article) {
  const listItems = [...article.querySelectorAll('li')].filter((listItem) => listItem.firstChild?.nodeType === Node.TEXT_NODE
    && TASK_MARKER_PATTERN.test(listItem.firstChild.textContent));
  listItems.forEach((listItem) => {
    const isDone = listItem.firstChild.textContent[1].toLowerCase() === 'x';
    listItem.firstChild.textContent = listItem.firstChild.textContent.replace(TASK_MARKER_PATTERN, '');
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: isDone, disabled: true });
    listItem.prepend(box);
    listItem.classList.add('task-listItem');
  });
  return listItems.length;
}

/**
 * Lists the fenced code blocks of a document with their language.
 *
 * @param {HTMLElement} article - the rendered document.
 * @returns {{pre: HTMLElement, code: string, language: string}[]} the blocks. language is "text" when none was given.
 * @businessLogic The front-matter block is left out, so it keeps its own quiet style and is not coloured as code.
 * @complexity O(b) time, O(b) space in the blocks.
 */
export function collectCodeBlocks(article) {
  return [...article.querySelectorAll('pre:not(.front-matter) > code')].map((element) => ({
    pre: element.parentElement,
    code: element.textContent,
    language: (/language-([\w+#.-]+)/.exec(element.className) || [])[1]?.toLowerCase() || 'text',
  }));
}
