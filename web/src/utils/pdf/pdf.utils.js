/**
 * @file Owns the page parts and the controls of the PDF view. The functions keep no state.
 */

import { ASSET_PATHS } from '../../types/viewer.types.js';
import { createElement } from '../dom/dom.utils.js';

/**
 * Builds the PDF view: a control bar and the scroll container that pdf.js needs.
 *
 * @param {HTMLElement} host - the view element.
 * @returns {{container: HTMLElement, viewer: HTMLElement, pageLabel: HTMLElement, zoomOut: HTMLElement,
 *   zoomIn: HTMLElement, fitWidth: HTMLElement, find: HTMLInputElement}} the parts.
 * @complexity O(1) time, O(1) space.
 */
export function buildPdfLayout(host) {
  const parts = {
    pageLabel: createElement('span', { class: 'pdf-page-label', text: '…' }),
    zoomOut: createElement('button', { class: 'button', type: 'button', text: '−', title: 'Zoom out' }),
    zoomIn: createElement('button', { class: 'button', type: 'button', text: '+', title: 'Zoom in' }),
    fitWidth: createElement('button', { class: 'button', type: 'button', text: 'Fit width' }),
    find: createElement('input', { class: 'pdf-find', type: 'search', placeholder: 'Find in document', 'aria-label': 'Find in document' }),
    viewer: createElement('div', { class: 'pdfViewer' }),
  };
  parts.container = createElement('div', { class: 'pdf-container' }, [parts.viewer]);
  const bar = createElement('div', { class: 'pdf-bar' }, [parts.pageLabel, parts.zoomOut, parts.zoomIn, parts.fitWidth, parts.find]);
  host.append(bar, createElement('div', { class: 'pdf-scroll-host' }, [parts.container]));
  return parts;
}

/**
 * Connects the control bar to the pdf.js viewer.
 *
 * @param {ReturnType<typeof buildPdfLayout>} parts - the parts.
 * @param {object} viewer - the pdf.js PDFViewer.
 * @param {object} eventBus - the pdf.js EventBus.
 * @returns {void}
 * @businessLogic Enter in the find box finds the next match. Shift+Enter finds the match before.
 * @complexity O(1) time, O(1) space.
 */
export function bindPdfControls(parts, viewer, eventBus) {
  const label = () => { parts.pageLabel.textContent = `Page ${viewer.currentPageNumber} of ${viewer.pagesCount}`; };
  eventBus.on('pagesinit', () => { viewer.currentScaleValue = 'page-width'; label(); });
  eventBus.on('pagechanging', label);
  parts.zoomOut.addEventListener('click', () => { viewer.currentScale = Math.max(0.25, viewer.currentScale / 1.2); });
  parts.zoomIn.addEventListener('click', () => { viewer.currentScale = Math.min(8, viewer.currentScale * 1.2); });
  parts.fitWidth.addEventListener('click', () => { viewer.currentScaleValue = 'page-width'; });
  parts.find.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    eventBus.dispatch('find', {
      source: parts.find, type: 'again', query: parts.find.value, caseSensitive: false, entireWord: false,
      highlightAll: true, findPrevious: event.shiftKey, matchDiacritics: false,
    });
  });
}

/**
 * Returns the pdf.js document options for a source.
 *
 * @param {{url?: string, data?: Uint8Array}} source - the file address, or the bytes of a converted file.
 * @returns {object} the getDocument options.
 * @businessLogic Scripts in PDF files and eval stay off. Fonts and decoders load from /assets, not from a CDN.
 * @complexity O(1) time, O(1) space.
 */
export function pdfDocumentOptions(source) {
  return {
    ...source,
    cMapUrl: ASSET_PATHS.pdfCMaps,
    cMapPacked: true,
    standardFontDataUrl: ASSET_PATHS.pdfStandardFonts,
    wasmUrl: ASSET_PATHS.pdfWasm,
    isEvalSupported: false,
    enableXfa: false,
  };
}
