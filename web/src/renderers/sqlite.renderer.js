/**
 * @file Owns the view of SQLite databases (.db, .sqlite, .sqlite3).
 */

import { LIMITS, MESSAGES } from '../types/viewer.types.js';
import { fetchBytes, rawUrl } from '../utils/api/api.utils.js';
import { createElement, createNotice } from '../utils/dom/dom.utils.js';
import { formatBytes } from '../utils/format/format.utils.js';
import { buildDataTable, buildTabBar } from '../utils/sheet/sheet.utils.js';
import { hasSqliteHeader, listTables, readTableRows } from '../utils/sqlite/sqlite.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows the tables of a SQLite database with sql.js. The database is a copy in the tab, so the file never changes.
 */
export class SqliteRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'sqlite';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the table count, or isTooLarge.
   * @throws {Error} when the file is not a SQLite 3 database.
   * @businessLogic A file above LIMITS.sqliteBytes is not loaded, because sql.js holds the whole file in memory.
   * @complexity O(file size) time and space, plus O(LIMITS.sqliteRows) for each opened table.
   */
  async renderInto(host, fileInfo) {
    if (fileInfo.size > LIMITS.sqliteBytes) {
      host.append(createNotice(`${MESSAGES.sqliteTooLarge} (${formatBytes(fileInfo.size)})`, 'warn'));
      this.logger.warn('database too large for the tab; not loaded', { bytes: fileInfo.size, limit: LIMITS.sqliteBytes });
      return { tables: 0, isTooLarge: true };
    }
    const [bytes, SQL] = await Promise.all([fetchBytes(rawUrl(fileInfo.path)).then((buffer) => new Uint8Array(buffer)), this.dependencies.loaders.sqlite()]);
    if (!hasSqliteHeader(bytes)) {
      throw new Error(MESSAGES.notSqlite);
    }
    const database = new SQL.Database(bytes);
    this.cleanups.push(() => database.close());
    const tables = listTables(database);
    const panel = createElement('div', { class: 'sheet-panel' });
    const showTable = (name, index) => {
      const { columns, rows } = readTableRows(database, name);
      const table = tables[index];
      const caption = `${table.type} · ${table.rows.toLocaleString()} rows${table.rows > rows.length ? ` · first ${rows.length} shown` : ''}`;
      panel.replaceChildren(createElement('p', { class: 'view-caption', text: caption }), createElement('div', { class: 'table-scroll' }, [buildDataTable(columns, rows)]),
        createElement('details', { class: 'schema' }, [createElement('summary', { text: 'Schema' }), createElement('pre', { text: table.sql })]));
    };
    host.append(buildTabBar(tables.map((table) => table.name), showTable), panel);
    if (tables.length > 0) {
      showTable(tables[0].name, 0);
    }
    return { tables: tables.length };
  }
}
