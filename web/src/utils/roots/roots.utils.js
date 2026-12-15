/**
 * @file Owns which roots a page may show. The functions are pure.
 */

/**
 * Returns the roots that a tab may show.
 *
 * @param {{key: string, isIsolated?: boolean}[]} roots - every root from /api/roots.
 * @param {{key: string, isIsolated?: boolean} | null} tabRoot - the root of the first item that the tab showed;
 * null when the tab opened on the start page.
 * @returns {{key: string}[]} only the tab root when it is isolated; otherwise every root.
 * @businessLogic An isolated root never shows or links any other root, not even on its start page. A tab opened
 * from a non-isolated root reaches every root, including an isolated one, also while it shows a file from it.
 * @complexity O(r) time, O(r) space in the roots.
 */
export function visibleRoots(roots, tabRoot) {
  return tabRoot?.isIsolated ? roots.filter((root) => root.key === tabRoot.key) : roots;
}
