/**
 * @file Owns the table parts of the sheet view and the SQLite view. The functions keep no state.
 */

import { LIMITS } from '../../types/viewer.types.js';
import { createElement } from '../dom/dom.utils.js';

/**
 * Returns the spreadsheet column name of an index: 0 is "A", 25 is "Z", 26 is "AA".
 *
 * @param {number} index - the column index, from 0.
 * @returns {string} the column name.
 * @complexity O(log n) time, O(log n) space.
 */
export function columnName(index) {
  let name = '';
  for (let remaining = index + 1; remaining > 0; remaining = Math.floor((remaining - 1) / 26)) {
    name = String.fromCharCode(65 + ((remaining - 1) % 26)) + name;
  }
  return name;
}

/**
 * Builds a table with sticky headers and row numbers. Cell text goes in as text, never as HTML.
 *
 * @param {string[]} headers - the column headers.
 * @param {unknown[][]} rows - the rows. A short row gets empty cells.
 * @returns {HTMLTableElement} the table.
 * @complexity O(r × c) time and space.
 */
export function buildDataTable(headers, rows) {
  const headRow = createElement('tr', {}, [createElement('th', { class: 'row-number', text: '' }), ...headers.map((header) => createElement('th', { text: header }))]);
  const bodyRows = rows.map((row, rowIndex) => createElement('tr', {}, [
    createElement('th', { class: 'row-number', text: rowIndex + 1 }),
    ...headers.map((_, columnIndex) => createElement('td', { text: formatCell(row[columnIndex]) })),
  ]));
  return createElement('table', { class: 'data-table' }, [createElement('thead', {}, [headRow]), createElement('tbody', {}, bodyRows)]);
}

/**
 * Formats one cell value as text.
 *
 * @param {unknown} cellValue - the value: text, number, date, bytes or empty.
 * @returns {string} the text. Dates use ISO format. Bytes show their size.
 * @complexity O(1) time, O(1) space, except for long text.
 */
export function formatCell(cellValue) {
  if (cellValue === null || cellValue === undefined) {
    return '';
  }
  if (cellValue instanceof Date) {
    return Number.isNaN(cellValue.getTime()) ? '' : cellValue.toISOString().replace('T00:00:00.000Z', '');
  }
  return cellValue instanceof Uint8Array ? `[${cellValue.length} bytes]` : String(cellValue);
}

/**
 * Builds a tab bar. The first tab starts active.
 *
 * @param {string[]} names - the tab names.
 * @param {(name: string, index: number) => void} onSelect - called with the chosen tab.
 * @param {string} [selected] - the tab to retain after refreshing a preview.
 * @returns {HTMLElement} the tab bar.
 * @complexity O(t) time and space in the tabs.
 */
export function buildTabBar(names, onSelect, selected = names[0]) {
  const bar = createElement('div', { class: 'tab-bar', role: 'tablist' });
  const tabs = names.map((name) => createElement('button', {
    class: name === selected ? 'tab is-active' : 'tab', type: 'button', role: 'tab', text: name,
    'aria-selected': String(name === selected),
  }));
  tabs.forEach((tab, index) => tab.addEventListener('click', () => {
    tabs.forEach((other) => {
      other.classList.toggle('is-active', other === tab);
      other.setAttribute('aria-selected', String(other === tab));
    });
    onSelect(names[index], index);
  }));
  bar.append(...tabs);
  return bar;
}

/**
 * Reads the size of a SheetJS sheet before rows were cut.
 *
 * @param {object} sheet - a SheetJS sheet.
 * @param {object} XLSX - the SheetJS module.
 * @returns {number} the full row count. 0 for an empty sheet.
 * @complexity O(1) time, O(1) space.
 */
export function fullRowCount(sheet, XLSX) {
  const reference = sheet['!fullref'] || sheet['!ref'];
  return reference ? XLSX.utils.decode_range(reference).e.r + 1 : 0;
}

/**
 * Builds the table of one sheet.
 *
 * @param {object} sheet - a SheetJS sheet.
 * @param {object} XLSX - the SheetJS module.
 * @returns {{table: HTMLTableElement, isCut: boolean, rows: number}} the table, true when rows were cut at
 * LIMITS.sheetRows, and the rows shown.
 * @complexity O(r × c) time and space.
 */
export function buildSheetView(sheet, XLSX) {
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: true }).slice(0, LIMITS.sheetRows);
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const headers = Array.from({ length: width }, (_, index) => columnName(index));
  return { table: buildDataTable(headers, rows), isCut: fullRowCount(sheet, XLSX) > LIMITS.sheetRows, rows: rows.length };
}
