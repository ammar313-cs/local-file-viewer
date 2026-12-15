/**
 * @file Owns the WebSocket that tells the server this tab is open.
 */

import { LIMITS, ROUTES } from '../types/viewer.types.js';
import { describeError } from '../utils/logging/log.utils.js';

/**
 * Keeps one WebSocket open to /api/presence while the tab is open.
 *
 * Why: the server counts open sockets. When the last socket closes, the server stops after its idle wait
 * and frees all its memory. If the socket drops (for example the computer slept), the channel connects
 * again; that connection starts the server again through launchd.
 */
export class PresenceChannel {
  /**
   * @param {(url: string) => WebSocket} createSocket - opens a WebSocket.
   * @param {string} host - the host and port of the page, for example "127.0.0.1:47821".
   * @param {{setTimeout: Function}} timers - the timer functions of the window.
   * @param {import('./clientlogger.service.js').ClientLogger} logger - the page logger.
   */
  constructor(createSocket, host, timers, logger) {
    /** Opens a WebSocket. */
    this.createSocket = createSocket;
    /** The WebSocket address. */
    this.url = `ws://${host}${ROUTES.presence}`;
    /** The timer functions. */
    this.timers = timers;
    /** The page logger. */
    this.logger = logger;
    /** Milliseconds before the next reconnect. */
    this.retryMs = LIMITS.presenceRetryMs;
    /** The number of connections opened, for the logs. */
    this.attempts = 0;
  }

  /**
   * Opens the socket and connects again when it closes.
   *
   * @throws {Error} when the browser refuses to create the socket, for example for a bad address.
   * @complexity O(1) time, O(1) space.
   */
  connect() {
    try {
      this.attempts += 1;
      const socket = this.createSocket(this.url);
      socket.addEventListener('open', () => {
        this.logger.info('presence connected', { attempt: this.attempts });
        this.retryMs = LIMITS.presenceRetryMs;
      });
      socket.addEventListener('close', (event) => this.reconnectLater(event.code));
    } catch (error) {
      this.logger.error('PresenceChannel.connect failed', { attempt: this.attempts, ...describeError(error) });
      throw error instanceof Error ? error : new Error(String(error));
    }
  }

  /**
   * Waits, then connects again. The wait doubles after each failure, up to LIMITS.presenceRetryMaxMs.
   *
   * @param {number} closeCode - the WebSocket close code, for the logs.
   * @complexity O(1) time, O(1) space.
   */
  reconnectLater(closeCode) {
    this.logger.warn('presence socket closed; connecting again', { closeCode, retryMs: this.retryMs, attempt: this.attempts });
    this.timers.setTimeout(() => this.connect(), this.retryMs);
    this.retryMs = Math.min(this.retryMs * 2, LIMITS.presenceRetryMaxMs);
  }
}
