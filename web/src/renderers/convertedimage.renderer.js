/**
 * @file Owns the view of images that browsers cannot decode: HEIC, HEIF, TIFF and PSD.
 */

import { convertUrl } from '../utils/api/api.utils.js';
import { ImageRenderer } from './image.renderer.js';

/**
 * Shows the JPEG copy that the server makes with the macOS "sips" tool.
 */
export class ConvertedImageRenderer extends ImageRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'convertedImage';

  /**
   * @param {object} fileInfo - the file info.
   * @returns {string} the /api/convert URL of the file.
   * @complexity O(n) time, O(n) space in the path.
   */
  sourceUrl(fileInfo) {
    return convertUrl(fileInfo.path);
  }
}
