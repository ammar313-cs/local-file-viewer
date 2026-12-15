/**
 * @file Owns the creation of page elements. Text goes in through textContent, never through innerHTML,
 * so file names and file text cannot add markup to the page.
 */

/**
 * Creates an element.
 *
 * @param {string} tag - the tag name.
 * @param {Record<string, any>} [props] - properties. "class" sets className, "text" sets textContent,
 * "dataset" sets data attributes, "on" adds event listeners, other keys set attributes.
 * @param {(Node | string | null | undefined)[]} [children] - child nodes. Strings become text nodes. Empty values are skipped.
 * @returns {HTMLElement} the element.
 * @complexity O(p + c) time, O(1) extra space.
 */
export function createElement(tag, props = {}, children = []) {
  const element = document.createElement(tag);
  const { class: className, text, dataset, on, ...attributes } = props;
  if (className) element.className = className;
  if (text !== undefined) element.textContent = String(text);
  Object.assign(element.dataset, dataset || {});
  Object.entries(on || {}).forEach(([event, listener]) => element.addEventListener(event, listener));
  Object.entries(attributes).filter(([, value]) => value !== undefined && value !== false)
    .forEach(([name, value]) => element.setAttribute(name, value === true ? '' : String(value)));
  element.append(...children.filter((child) => child !== null && child !== undefined));
  return element;
}

/**
 * Creates a notice box for a degraded view, for example a cut file.
 *
 * @param {string} message - the text.
 * @param {'info' | 'warn' | 'error'} [tone] - the colour of the box.
 * @returns {HTMLElement} the box.
 * @complexity O(1) time, O(1) space.
 */
export function createNotice(message, tone = 'info') {
  return createElement('div', { class: `notice notice-${tone}`, role: tone === 'error' ? 'alert' : 'note', text: message });
}

/**
 * Creates the extension badge of a file or a folder.
 *
 * @param {string} text - the badge text, for example "PDF".
 * @param {string} group - the colour group, for example "pdf" or "code".
 * @returns {HTMLElement} the badge.
 * @complexity O(1) time, O(1) space.
 */
export function createBadge(text, group) {
  return createElement('span', { class: `badge badge-${group}`, text });
}

/**
 * Creates a sandboxed frame that shows HTML without scripts.
 *
 * @param {{src?: string, srcdoc?: string, title: string}} source - the address or the HTML text, and a title.
 * @returns {HTMLIFrameElement} the frame. Links open in a new tab.
 * @businessLogic "allow-same-origin" lets a page from /raw load its own CSS and images. Scripts stay off,
 * so the page cannot call the viewer API.
 * @complexity O(1) time, O(1) space.
 */
export function createSandboxFrame(source) {
  return createElement('iframe', {
    class: 'sandbox-frame', sandbox: 'allow-same-origin allow-popups allow-popups-to-escape-sandbox',
    referrerpolicy: 'no-referrer', title: source.title, src: source.src, srcdoc: source.srcdoc,
  });
}

