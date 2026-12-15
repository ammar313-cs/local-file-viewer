/**
 * @file Owns the view of spreadsheets and text tables: xlsx, xlsm, xls, ods, csv and tsv.
 */

import { LIMITS, MESSAGES, SHEET_READ_OPTIONS, SHEET_SEPARATORS } from '../types/viewer.types.js';
import { fetchBytes, fetchText, rawUrl } from '../utils/api/api.utils.js';
import { createElement, createNotice } from '../utils/dom/dom.utils.js';
import { buildSheetView, buildTabBar } from '../utils/sheet/sheet.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows each sheet as a table with column letters and row numbers. A sheet table is built when its tab opens.
 */
export class SheetRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'sheet';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the sheet count and the rows of the first sheet.
   * @businessLogic Only the first LIMITS.sheetRows rows of each sheet are read. Formulas show their last saved value.
   * @complexity O(r × c) time and space for the rows read.
   */
  async renderInto(host, fileInfo) {
    const XLSX = await this.dependencies.loaders.sheet();
    const separator = SHEET_SEPARATORS[fileInfo.ext];
    const source = separator
      ? { data: (await fetchText(fileInfo.path, fileInfo.size, LIMITS.fullTextBytes, LIMITS.partialTextBytes)).text, type: 'string', FS: separator }
      : { data: await fetchBytes(rawUrl(fileInfo.path)), type: 'array' };
    const workbook = XLSX.read(source.data, { ...SHEET_READ_OPTIONS, type: source.type, FS: source.FS });
    const panel = createElement('div', { class: 'sheet-panel' });
    const built = new Map();
    const showSheet = (name) => {
      const view = built.get(name) || buildSheetView(workbook.Sheets[name], XLSX);
      built.set(name, view);
      panel.replaceChildren(...(view.isCut ? [createNotice(MESSAGES.sheetRowsCut, 'warn')] : []), createElement('div', { class: 'table-scroll' }, [view.table]));
      return view;
    };
    const history = host.ownerDocument.defaultView.history;
    const previous = history.state?.viewerSheet;
    const selected = workbook.SheetNames.includes(previous) ? previous : workbook.SheetNames[0];
    const selectSheet = (name) => {
      history.replaceState({ ...history.state, viewerSheet: name }, '');
      showSheet(name);
    };
    host.append(buildTabBar(workbook.SheetNames, selectSheet, selected), panel);
    const first = showSheet(selected);
    if (first.isCut) {
      this.logger.warn('sheet rows cut to limit', { ext: fileInfo.ext, limit: LIMITS.sheetRows });
    }
    return { sheets: workbook.SheetNames.length, firstSheetRows: first.rows };
  }
}
