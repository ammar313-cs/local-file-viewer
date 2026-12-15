/**
 * @file Owns the view of sound files that only some browsers play: AIFF and CAF.
 */

import { convertUrl } from '../utils/api/api.utils.js';
import { AudioRenderer } from './audio.renderer.js';

/**
 * Plays the M4A copy that the server makes with the macOS "afconvert" tool.
 */
export class ConvertedAudioRenderer extends AudioRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'convertedAudio';

  /**
   * @param {object} fileInfo - the file info.
   * @returns {string} the /api/convert URL of the file.
   * @complexity O(n) time, O(n) space in the path.
   */
  sourceUrl(fileInfo) {
    return convertUrl(fileInfo.path);
  }
}
