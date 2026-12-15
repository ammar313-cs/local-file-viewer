/**
 * @file Owns the view of Office, iWork and OpenDocument files through a LibreOffice PDF copy.
 */

import { convertUrl, fetchBytes } from '../utils/api/api.utils.js';
import { PdfRenderer } from './pdf.renderer.js';

/**
 * Shows the PDF copy that the server makes with LibreOffice. PowerPoint slides, Word layouts and Excel
 * print layouts show as they print.
 */
export class OfficeRenderer extends PdfRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'office';

  /**
   * @param {object} fileInfo - the file info.
   * @returns {Promise<{data: Uint8Array}>} the bytes of the PDF copy.
   * @throws {import('../utils/api/api.utils.js').ViewerRequestError} with the server message when LibreOffice is
   * missing or the conversion fails. The bytes are read first, so the page shows that message, not a pdf.js error.
   * @businessLogic The server keeps the copy in its cache, so the second open of a file is fast.
   * @complexity O(pdf size) time and space.
   */
  async openSource(fileInfo) {
    return { data: new Uint8Array(await fetchBytes(convertUrl(fileInfo.path))) };
  }
}
