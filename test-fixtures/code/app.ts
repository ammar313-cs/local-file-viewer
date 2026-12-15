/**
 * @file Synthetic TypeScript fixture for the code renderer. It owns one small inventory summary.
 * Nothing imports this file. It exists only to test syntax colours.
 */

/** One stock line in the synthetic inventory. */
export interface StockLine {
  /** Stable id of the line. */
  readonly id: number;
  /** Part name, for example "bracket-120". */
  readonly name: string;
  /** Units in stock. Never negative. */
  readonly quantity: number;
}

/** The result of one summary run. */
export interface StockSummary {
  /** Number of lines read. */
  readonly lines: number;
  /** Sum of all quantities. */
  readonly totalQuantity: number;
}

/** Minimal logger contract, so the fixture does not use console directly. */
export interface Logger {
  info(message: string, fields: Record<string, unknown>): void;
  warn(message: string, fields: Record<string, unknown>): void;
  error(message: string, fields: Record<string, unknown>): void;
}

/**
 * Sum the quantities of the stock lines in one pass.
 *
 * @param lines - the stock lines; an empty list gives a zero total.
 * @param logger - the logger for the outcome.
 * @returns the line count and the total quantity.
 * @throws RangeError when a quantity is negative.
 * @businessLogic A negative quantity is a data fault, so the run stops instead of hiding it.
 * @complexity O(n) time, O(1) space.
 */
export function summariseStock(lines: readonly StockLine[], logger: Logger): StockSummary {
  try {
    if (lines.length === 0) {
      logger.warn('summariseStock received no lines', { lines: 0 });
      return { lines: 0, totalQuantity: 0 };
    }
    const totalQuantity = lines.reduce((total, line) => {
      if (line.quantity < 0) throw new RangeError(`negative quantity on line ${line.id}`);
      return total + line.quantity;
    }, 0);
    logger.info('summariseStock finished', { lines: lines.length, totalQuantity });
    return { lines: lines.length, totalQuantity };
  } catch (error) {
    logger.error('summariseStock failed', { lines: lines.length });
    throw error instanceof Error ? error : new Error(String(error));
  }
}
