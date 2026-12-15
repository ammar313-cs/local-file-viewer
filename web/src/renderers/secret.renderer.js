/**
 * @file Owns the view of files that can hold keys or passwords.
 */

import { MESSAGES, RENDERERS, TOKEN_FILE_NAMES } from '../types/viewer.types.js';
import { createBadge, createElement } from '../utils/dom/dom.utils.js';
import { formatBytes } from '../utils/format/format.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Hides the text of a secret file until a click. The click opens the source text view of the same file,
 * or the hex view when the file is binary.
 *
 * Why: the viewer can be on screen in a call or a screen share. A ".env" file must not show by accident.
 */
export class SecretRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'secret';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<{isTokenFile: boolean}>} true when the file is a login-token file without a show button.
   * @businessLogic A login-token file (TOKEN_FILE_NAMES) gets no show button, because the server refuses its
   * content. Other secret files show their text after one click.
   * @complexity O(1) time and space.
   */
  async renderInto(host, fileInfo) {
    const isTokenFile = TOKEN_FILE_NAMES.has(fileInfo.name.toLowerCase());
    const reveal = createElement('button', { class: 'button button-primary', type: 'button', text: 'Show the text' });
    reveal.addEventListener('click', () => this.dependencies.navigate(fileInfo.path, fileInfo.isText ? RENDERERS.code : RENDERERS.hex));
    const message = isTokenFile ? MESSAGES.tokenFile : MESSAGES.secret;
    host.append(createElement('div', { class: 'secret-card' }, [
      createBadge('KEY', 'secret'),
      createElement('h2', { text: fileInfo.name }),
      createElement('p', { text: `${message} (${formatBytes(fileInfo.size)})` }),
      ...(isTokenFile ? [] : [reveal]),
    ]));
    if (isTokenFile) {
      this.logger.warn('login token file kept hidden', { ext: fileInfo.ext });
    }
    return { isTokenFile };
  }
}
