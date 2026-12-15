/**
 * @file Owns the change signatures that the live check compares. The functions are pure.
 */

/**
 * Returns a text that changes when a folder gets, loses or changes an entry.
 *
 * @param {{name: string, size: number, modified: string}[]} entries - the entries from /api/list.
 * @returns {string} one line for each entry: name, size and change time. "" for an empty folder.
 * @businessLogic A new file, a deleted file, a rename and a changed file each change the text. The server sends the
 * entries in a fixed order, so the same folder gives the same text.
 * @complexity O(n) time in the entries. O(n) space for the text only: one pass, no array of lines.
 */
export function listingSignature(entries) {
  let signature = '';
  for (const entry of entries) {
    signature += `${signature ? '\n' : ''}${entry.name}\u0000${entry.size}\u0000${entry.modified}`;
  }
  return signature;
}

/**
 * Returns a text that changes when a file changes.
 *
 * @param {{size: number, modified: string}} itemInfo - the info from /api/info.
 * @returns {string} the size and the change time.
 * @complexity O(1) time, O(1) space.
 */
export function fileSignature(itemInfo) {
  return `${itemInfo.size}\u0000${itemInfo.modified}`;
}
