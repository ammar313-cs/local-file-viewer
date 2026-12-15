/**
 * @file Owns the page logger. It keeps log lines for a short time and sends them to the server log in batches.
 */

import { LIMITS, LOG_LEVELS } from '../types/viewer.types.js';

/**
 * The page logger. It never writes to the browser console.
 *
 * Why: the server writes the lines to the same JSON log as its own lines, so one file shows a whole request.
 */
export class ClientLogger {
  /**
   * @param {(entries: object[]) => Promise<boolean>} sendEntries - sends a batch to the server.
   * @param {{setTimeout: Function, clearTimeout: Function}} timers - the timer functions of the window.
   */
  constructor(sendEntries, timers) {
    /** Sends a batch to the server. */
    this.sendEntries = sendEntries;
    /** The timer functions. */
    this.timers = timers;
    /** Lines that wait for the next send. */
    this.pending = [];
    /** The id of the flush timer, or 0 when no flush waits. */
    this.flushTimer = 0;
  }

  /**
   * Records a success line.
   *
   * @param {string} message - the event.
   * @param {object} [fields] - ids, counts and the branch taken. Never file text or secrets.
   * @complexity O(1) amortised time, O(1) space.
   */
  info(message, fields = {}) {
    this.pending.push({ level: LOG_LEVELS.info, message, fields });
    this.scheduleFlush();
  }

  /**
   * Records a degraded-but-handled line.
   *
   * @param {string} message - the event.
   * @param {object} [fields] - ids, counts and the branch taken.
   * @complexity O(1) amortised time, O(1) space.
   */
  warn(message, fields = {}) {
    this.pending.push({ level: LOG_LEVELS.warn, message, fields });
    this.scheduleFlush();
  }

  /**
   * Records a failure line.
   *
   * @param {string} message - "Class.method failed".
   * @param {object} [fields] - the error fields and ids.
   * @complexity O(1) amortised time, O(1) space.
   */
  error(message, fields = {}) {
    this.pending.push({ level: LOG_LEVELS.error, message, fields });
    this.scheduleFlush();
  }

  /**
   * Starts the flush timer, or flushes now when the batch is full.
   *
   * @businessLogic A full batch goes at once. Other lines wait up to LIMITS.logFlushMs, so a burst is one request.
   * @complexity O(1) time, O(1) space.
   */
  scheduleFlush() {
    if (this.pending.length >= LIMITS.logBatchSize) {
      this.flush();
      return;
    }
    if (!this.flushTimer) {
      this.flushTimer = this.timers.setTimeout(() => this.flush(), LIMITS.logFlushMs);
    }
  }

  /**
   * Sends the waiting lines.
   *
   * @returns {Promise<number>} the number of lines that the server took. 0 when none waited or the send failed;
   * the failed lines are dropped, because a log failure must not grow the tab memory.
   * @complexity O(n) time, O(n) space in the waiting lines.
   */
  async flush() {
    this.timers.clearTimeout(this.flushTimer);
    this.flushTimer = 0;
    const batch = this.pending.splice(0, this.pending.length);
    if (batch.length === 0) {
      return 0;
    }
    const isSent = await this.sendEntries(batch);
    return isSent ? batch.length : 0;
  }
}
