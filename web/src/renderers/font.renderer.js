/**
 * @file Owns the view of font files: ttf, otf, woff and woff2.
 */

import { FONT_SPECIMEN } from '../types/viewer.types.js';
import { rawUrl } from '../utils/api/api.utils.js';
import { createElement } from '../utils/dom/dom.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Loads the font into the page and shows a specimen in several sizes, plus the common characters.
 */
export class FontRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'font';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the font family name that the page used.
   * @throws {Error} when the browser cannot read the font.
   * @complexity O(1) time and space, plus the font load.
   */
  async renderInto(host, fileInfo) {
    const family = `lfv-font-${Date.now()}`;
    const face = new FontFace(family, `url("${rawUrl(fileInfo.path)}")`);
    await face.load();
    document.fonts.add(face);
    this.cleanups.push(() => document.fonts.delete(face));
    const style = `font-family: "${family}"`;
    host.append(createElement('div', { class: 'font-view', style }, [
      ...FONT_SPECIMEN.sizes.map((size) => createElement('p', { class: 'font-line', style: `${style}; font-size: ${size}px`, text: FONT_SPECIMEN.pangram })),
      createElement('p', { class: 'font-glyphs', style: `${style}; font-size: 28px`, text: FONT_SPECIMEN.glyphs }),
    ]));
    return { weight: face.weight, style: face.style };
  }
}
