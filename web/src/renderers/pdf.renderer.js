/**
 * @file Owns the view of PDF files with pdf.js.
 */

import { rawUrl } from '../utils/api/api.utils.js';
import { bindPdfControls, buildPdfLayout, pdfDocumentOptions } from '../utils/pdf/pdf.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows a PDF with selectable text, links, find, and zoom. pdf.js draws only the pages near the screen.
 */
export class PdfRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'pdf';

  /**
   * @param {HTMLElement} host - the view element. It must be in the page, because pdf.js measures it.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the page count.
   * @throws {Error} when the file is not a valid PDF, or the conversion fails (OfficeRenderer).
   * @complexity O(pages) time and space for the page frames; pages draw when they scroll into view.
   */
  async renderInto(host, fileInfo) {
    const { pdfjs, viewerModule } = await this.dependencies.loaders.pdf();
    const source = await this.openSource(fileInfo);
    const parts = buildPdfLayout(host);
    const eventBus = new viewerModule.EventBus();
    const linkService = new viewerModule.PDFLinkService({ eventBus, externalLinkTarget: viewerModule.LinkTarget?.BLANK ?? 2 });
    const findController = new viewerModule.PDFFindController({ eventBus, linkService });
    const viewer = new viewerModule.PDFViewer({ container: parts.container, viewer: parts.viewer, eventBus, linkService, findController });
    linkService.setViewer(viewer);
    bindPdfControls(parts, viewer, eventBus);
    const task = pdfjs.getDocument(pdfDocumentOptions(source));
    this.cleanups.push(() => task.destroy());
    const pdfDocument = await task.promise;
    viewer.setDocument(pdfDocument);
    linkService.setDocument(pdfDocument, null);
    this.cleanups.push(() => viewer.setDocument(null));
    return { pages: pdfDocument.numPages, isConverted: Boolean(source.data) };
  }

  /**
   * Returns where pdf.js reads the document. OfficeRenderer returns the bytes of the converted PDF instead.
   *
   * @param {object} fileInfo - the file info.
   * @returns {Promise<{url?: string, data?: Uint8Array}>} the /raw URL. pdf.js reads it with range requests.
   * @complexity O(n) time, O(n) space in the path.
   */
  async openSource(fileInfo) {
    return { url: rawUrl(fileInfo.path) };
  }
}
