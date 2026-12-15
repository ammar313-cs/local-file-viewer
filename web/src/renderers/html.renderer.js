/**
 * @file Owns the view of HTML files: the page runs with its scripts in a sealed frame.
 */

import { MESSAGES, PAGE_FRAME, PAGE_FRAME_NAVIGATED_EVENT } from '../types/viewer.types.js';
import { createElement, createNotice } from '../utils/dom/dom.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows an HTML file in a sealed frame. The page loads its own scripts, styles and images through its page address.
 * Its scripts run at an opaque origin, so they cannot call the viewer API or read the content of other files.
 */
export class HtmlRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'html';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info. fileInfo.pageUrl is the page address that /api/info sends for HTML files.
   * @returns {Promise<{runsScripts: boolean}>} the detail that BaseRenderer adds to its "file shown" log line.
   * @throws {Error} MESSAGES.htmlPageMissing when the file info has no page address. BaseRenderer logs it and
   * shows the error.
   * @businessLogic The frame sandbox and the page CSP both leave out "allow-same-origin". The page address holds
   * the page token of this viewer run, so it is never logged. The first frame load is the page itself; each later
   * load is a link inside the page, so the frame sends PAGE_FRAME_NAVIGATED_EVENT for the Back and Forward buttons.
   * @complexity O(1) time and space; the browser loads the page.
   */
  async renderInto(host, fileInfo) {
    if (!fileInfo.pageUrl) throw new Error(MESSAGES.htmlPageMissing);
    let frameLoads = 0;
    const frame = createElement('iframe', {
      class: 'sandbox-frame page-frame', sandbox: PAGE_FRAME.sandbox, allow: PAGE_FRAME.allow,
      referrerpolicy: 'no-referrer', title: fileInfo.name, src: fileInfo.pageUrl,
      on: {
        load: () => {
          frameLoads += 1;
          if (frameLoads === 1) return;
          this.logger.info('link inside the page loaded another page', { frameLoads });
          frame.dispatchEvent(new CustomEvent(PAGE_FRAME_NAVIGATED_EVENT, { bubbles: true }));
        },
      },
    });
    host.append(createNotice(MESSAGES.htmlPage, 'info'), frame);
    return { runsScripts: true };
  }
}
