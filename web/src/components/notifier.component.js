/**
 * @file Owns the short messages in the bottom corner of the page.
 */

import { createElement } from '../utils/dom/dom.utils.js';

/**
 * Shows a message for a few seconds, for example "Path copied."
 */
export class Notifier {
  /**
   * @param {HTMLElement} element - the message area. It has aria-live, so screen readers read the messages.
   * @param {{setTimeout: Function}} timers - the timer functions of the window.
   * @param {number} durationMs - how long a message stays.
   */
  constructor(element, timers, durationMs) {
    /** The message area. */
    this.element = element;
    /** The timer functions. */
    this.timers = timers;
    /** How long a message stays. */
    this.durationMs = durationMs;
  }

  /**
   * Shows a message.
   *
   * @param {string} message - the text.
   * @param {'info' | 'warn' | 'error'} [tone] - the colour.
   * @returns {HTMLElement} the message element. It removes itself after durationMs.
   * @complexity O(1) time, O(1) space.
   */
  show(message, tone = 'info') {
    const toast = createElement('div', { class: `toast toast-${tone}`, text: message });
    this.element.append(toast);
    this.timers.setTimeout(() => toast.remove(), this.durationMs);
    return toast;
  }
}
