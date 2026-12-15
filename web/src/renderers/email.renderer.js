/**
 * @file Owns the view of saved emails: .eml (MIME) and .msg (Outlook).
 */

import { EMAIL_FORMATS, EMAIL_SANITIZE_OPTIONS } from '../types/viewer.types.js';
import { fetchBytes, rawUrl } from '../utils/api/api.utils.js';
import { createElement } from '../utils/dom/dom.utils.js';
import { buildAttachmentList, buildEmailBody, buildEmailHeader, createInlineImageUrls } from '../utils/email/email.utils.js';
import { BaseRenderer } from './base.renderer.js';

/**
 * Shows the headers, the body and the attachments of an email. Scripts and remote images do not load.
 */
export class EmailRenderer extends BaseRenderer {
  /** The renderer key that the "View as" switch and the logs use. */
  static key = 'email';

  /**
   * @param {HTMLElement} host - the view element.
   * @param {object} fileInfo - the file info.
   * @returns {Promise<object>} the attachment count and the body type.
   * @throws {Error} when the file is not a valid email.
   * @complexity O(n) time and space in the file size.
   */
  async renderInto(host, fileInfo) {
    const parse = this.dependencies.emailParsers[EMAIL_FORMATS[fileInfo.ext]];
    const [message, purify] = await Promise.all([fetchBytes(rawUrl(fileInfo.path)).then((bytes) => parse(bytes)), this.dependencies.loaders.purify()]);
    const inlineImages = createInlineImageUrls(message);
    this.cleanups.push(() => inlineImages.forEach((url) => URL.revokeObjectURL(url)));
    const sanitize = (html) => purify.sanitize(html, EMAIL_SANITIZE_OPTIONS);
    host.append(createElement('div', { class: 'email-view' }, [
      buildEmailHeader(message), buildEmailBody(message, sanitize, inlineImages), buildAttachmentList(message),
    ]));
    return { attachments: message.attachments.length, inlineImages: inlineImages.size, hasHtml: Boolean(message.html) };
  }
}
