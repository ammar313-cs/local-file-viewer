/**
 * @file Owns the view of sound files that the browser can play.
 */

import { rawUrl } from '../utils/api/api.utils.js';
import { createBadge, createElement } from '../utils/dom/dom.utils.js';
import { badgeText } from '../utils/format/format.utils.js';
import { waitForMedia } from '../utils/media/media.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows a sound player. The sound does not start by itself.
 */
export class AudioRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'audio';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the length in seconds.
   * @throws {Error} when the browser cannot play the format.
   * @complexity O(1) time and space; the browser streams the file.
   */
  async renderInto(host, fileInfo) {
    const audio = createElement('audio', { class: 'media-audio', src: this.sourceUrl(fileInfo), controls: true, preload: 'metadata' });
    this.cleanups.push(() => audio.removeAttribute('src'));
    host.append(createElement('div', { class: 'audio-card' }, [createBadge(badgeText(fileInfo.ext), 'media'), createElement('strong', { text: fileInfo.name }), audio]));
    const seconds = await waitForMedia(audio);
    return { seconds: Math.round(seconds) };
  }

  /**
   * Returns the address of the sound bytes. ConvertedAudioRenderer returns the M4A copy instead.
   *
   * @param {object} fileInfo - the file info.
   * @returns {string} the /raw URL of the file.
   * @complexity O(n) time, O(n) space in the path.
   */
  sourceUrl(fileInfo) {
    return rawUrl(fileInfo.path);
  }
}
