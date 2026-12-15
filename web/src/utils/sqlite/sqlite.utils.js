/**
 * @file Owns the read-only queries of the SQLite view. The functions keep no state.
 */

import { LIMITS, SQLITE_LIST_TABLES, SQLITE_MAGIC } from '../../types/viewer.types.js';

/**
 * Reports whether bytes start with the SQLite 3 file header.
 *
 * @param {Uint8Array} bytes - the file bytes.
 * @returns {boolean} true for a SQLite 3 database.
 * @complexity O(1) time, O(1) space.
 */
export function hasSqliteHeader(bytes) {
  return new TextDecoder().decode(bytes.subarray(0, SQLITE_MAGIC.length)) === SQLITE_MAGIC;
}

/**
 * Quotes a name for SQL.
 *
 * @param {string} name - a table name.
 * @returns {string} the name in double quotes, with inner quotes doubled.
 * @complexity O(n) time, O(n) space.
 */
export function quoteName(name) {
  return `"${name.replaceAll('"', '""')}"`;
}

/**
 * Lists the tables and views with their row counts, in two statements for all tables.
 *
 * @param {object} database - a sql.js Database.
 * @returns {{name: string, type: string, sql: string, rows: number}[]} the tables, at most 500.
 * @businessLogic One UNION ALL statement counts the rows of every table, so there is no query per table.
 * @complexity O(t + total rows) time, O(t) space.
 */
export function listTables(database) {
  const [listed] = database.exec(SQLITE_LIST_TABLES);
  const tables = (listed?.values || []).map(([name, type, sql]) => ({ name, type, sql: sql || '', rows: 0 }));
  if (tables.length === 0) {
    return tables;
  }
  const countSql = tables.map((table, index) => `SELECT ${index}, count(*) FROM ${quoteName(table.name)}`).join(' UNION ALL ');
  const [counted] = database.exec(countSql);
  (counted?.values || []).forEach(([index, rows]) => { tables[index].rows = rows; });
  return tables;
}

/**
 * Reads the first rows of a table.
 *
 * @param {object} database - a sql.js Database.
 * @param {string} name - the table name.
 * @returns {{columns: string[], rows: unknown[][]}} the column names and at most LIMITS.sqliteRows rows.
 * @complexity O(LIMITS.sqliteRows × c) time and space.
 */
export function readTableRows(database, name) {
  const [result] = database.exec(`SELECT * FROM ${quoteName(name)} LIMIT ${LIMITS.sqliteRows}`);
  return { columns: result?.columns || [], rows: result?.values || [] };
}
