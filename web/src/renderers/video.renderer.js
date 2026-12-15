/**
 * @file Owns the view of video files.
 */

import { rawUrl } from '../utils/api/api.utils.js';
import { createElement } from '../utils/dom/dom.utils.js';
import { waitForMedia } from '../utils/media/media.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows a video player. The video does not start by itself. The server answers range requests, so seeking works.
 */
export class VideoRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'video';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the length in seconds.
   * @throws {Error} when the browser cannot play the format.
   * @complexity O(1) time and space; the browser streams the file.
   */
  async renderInto(host, fileInfo) {
    const video = createElement('video', { class: 'media-video', src: rawUrl(fileInfo.path), controls: true, preload: 'metadata', playsinline: true });
    this.cleanups.push(() => video.removeAttribute('src'));
    host.append(createElement('div', { class: 'media-frame' }, [video]));
    const seconds = await waitForMedia(video);
    return { seconds: Math.round(seconds), width: video.videoWidth, height: video.videoHeight };
  }
}
