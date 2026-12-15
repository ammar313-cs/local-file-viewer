/**
 * @file Owns the view of images that the browser can decode.
 */

import { rawUrl } from '../utils/api/api.utils.js';
import { createElement } from '../utils/dom/dom.utils.js';
import { waitForImage } from '../utils/media/media.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows an image on a checked background, so transparent parts show. A click switches between fit and actual size.
 */
export class ImageRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'image';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the width and the height.
   * @throws {Error} when the browser cannot decode the image.
   * @complexity O(pixels) time and space, in the browser.
   */
  async renderInto(host, fileInfo) {
    const image = createElement('img', { class: 'image-view', src: this.sourceUrl(fileInfo), alt: fileInfo.name, decoding: 'async' });
    const frame = createElement('div', { class: 'image-frame is-fit', title: 'Click to switch between fit and actual size' }, [image]);
    frame.addEventListener('click', () => frame.classList.toggle('is-fit'));
    host.append(frame);
    const size = await waitForImage(image);
    host.append(createElement('p', { class: 'view-caption', text: `${size.width} × ${size.height} px` }));
    return size;
  }

  /**
   * Returns the address of the image bytes. ConvertedImageRenderer returns the JPEG copy instead.
   *
   * @param {object} fileInfo - the file info.
   * @returns {string} the /raw URL of the file.
   * @complexity O(n) time, O(n) space in the path.
   */
  sourceUrl(fileInfo) {
    return rawUrl(fileInfo.path);
  }
}
