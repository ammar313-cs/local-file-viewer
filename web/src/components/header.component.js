/**
 * @file Owns the top bar: the library name, the breadcrumbs and the search box.
 */

import { PAGE_FRAME_NAVIGATED_EVENT, SEARCH_DEBOUNCE_MS } from '../types/viewer.types.js';
import { createElement } from '../utils/dom/dom.utils.js';
import { viewHref } from '../utils/route/route.utils.js';

/**
 * The top bar of the page.
 */
export class HeaderBar {
  /**
   * @param {{brand: HTMLElement, crumbs: HTMLElement, search: HTMLInputElement, navBack: HTMLButtonElement,
   *   navForward: HTMLButtonElement, navReload: HTMLButtonElement}} elements - the parts.
   * @param {{setTimeout: Function, clearTimeout: Function}} timers - the timer functions of the window.
   */
  constructor(elements, timers) {
    /** The parts of the bar. */
    this.elements = elements;
    /** The timer functions. */
    this.timers = timers;
  }

  /**
   * Draws the breadcrumbs of a path. Each part is a link to its folder.
   *
   * @param {{name: string, path: string}[]} crumbs - the crumbs from the root to the item.
   * @param {{label: string}} root - the root, for the library name.
   * @returns {number} the number of crumbs.
   * @complexity O(c) time and space.
   */
  renderCrumbs(crumbs, root) {
    this.elements.brand.textContent = root.label;
    const parts = crumbs.flatMap((crumb, index) => [
      index > 0 ? createElement('span', { class: 'crumb-sep', 'aria-hidden': 'true', text: '/' }) : null,
      createElement('a', { class: 'crumb', href: viewHref(crumb.path), text: crumb.name, 'aria-current': index === crumbs.length - 1 ? 'page' : undefined }),
    ]).filter(Boolean);
    this.elements.crumbs.replaceChildren(...parts);
    return crumbs.length;
  }

  /**
   * Calls onQuery after typing stops. Escape clears the box. "/" anywhere on the page moves the focus to the box.
   *
   * @param {(query: string) => void} onQuery - called with the trimmed text. "" means the search was cleared.
   * @param {Document} page - the document, for the "/" shortcut.
   * @returns {void}
   * @complexity O(1) time, O(1) space for each key.
   */
  bindSearch(onQuery, page) {
    let timer = 0;
    const searchBox = this.elements.search;
    searchBox.addEventListener('input', () => {
      this.timers.clearTimeout(timer);
      timer = this.timers.setTimeout(() => onQuery(searchBox.value.trim()), SEARCH_DEBOUNCE_MS);
    });
    searchBox.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      searchBox.value = '';
      onQuery('');
    });
    page.addEventListener('keydown', (event) => {
      const isTyping = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
      if (event.key !== '/' || isTyping) return;
      event.preventDefault();
      searchBox.focus();
    });
  }

  /**
   * Connects the back, forward and reload buttons.
   *
   * @param {Window} page - the window, for its history and Navigation API.
   * @param {() => Promise<unknown>} onReload - reloads the shown folder or file.
   * @returns {boolean} true when the Navigation API keeps the back and forward buttons enabled only when they can move.
   * @businessLogic The viewer moves with history.pushState, so the browser history holds every folder and file of
   * this tab. Without the Navigation API both buttons stay enabled. A link inside an HTML page adds an entry that
   * the Navigation API of the viewer cannot see, so after PAGE_FRAME_NAVIGATED_EVENT both buttons stay enabled until
   * the viewer itself moves again.
   * @complexity O(1) time, O(1) space for each event.
   */
  bindNavigation(page, onReload) {
    const { navBack, navForward, navReload } = this.elements;
    const closeButton = page.document.getElementById('nav-close');
    closeButton.addEventListener('click', () => {
      page.close();
      // Browsers can refuse to close tabs opened manually. The native dialog retains keyboard focus.
      page.setTimeout(() => {
        if (page.closed) return;
        page.document.getElementById('close-shortcut').textContent = /Mac|iPhone|iPad/.test(page.navigator.platform) ? '⌘W' : 'Ctrl+W';
        const help = page.document.getElementById('close-help');
        if (!help.open) help.showModal();
      }, 100);
    });
    navBack.addEventListener('click', () => page.history.back());
    navForward.addEventListener('click', () => page.history.forward());
    navReload.addEventListener('click', async () => {
      if (navReload.getAttribute('aria-busy') === 'true') return;
      navReload.setAttribute('aria-busy', 'true');
      navReload.classList.add('is-busy');
      try {
        await onReload();
      } finally {
        navReload.classList.remove('is-busy');
        navReload.removeAttribute('aria-busy');
      }
    });
    const navigation = page.navigation;
    if (!navigation) {
      return false;
    }
    const updateButtons = () => {
      navBack.disabled = !navigation.canGoBack;
      navForward.disabled = !navigation.canGoForward;
    };
    navigation.addEventListener('currententrychange', updateButtons);
    page.document.addEventListener(PAGE_FRAME_NAVIGATED_EVENT, () => {
      navBack.disabled = false;
      navForward.disabled = false;
    });
    updateButtons();
    return true;
  }

  /**
   * Empties the search box, for example after a result was opened.
   *
   * @returns {void}
   * @complexity O(1) time, O(1) space.
   */
  clearSearch() {
    this.elements.search.value = '';
  }
}
