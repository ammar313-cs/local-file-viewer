/**
 * @file Owns the email parts: one message shape for .eml and .msg, its header block, body and attachments.
 * The functions keep no state.
 */

import { createElement, createSandboxFrame } from '../dom/dom.utils.js';
import { formatBytes } from '../format/format.utils.js';

/**
 * @typedef {object} EmailMessage
 * @property {string} subject - the subject.
 * @property {string} from - the sender.
 * @property {string} to - the recipients, joined.
 * @property {string} cc - the copy recipients, joined.
 * @property {string} date - the send time as text.
 * @property {string} html - the HTML body, or "".
 * @property {string} text - the text body, or "".
 * @property {{name: string, size: number, mimeType: string, contentId: string, readBytes: () => Uint8Array}[]} attachments
 */

/**
 * Formats a list of addresses.
 *
 * @param {{name?: string, address?: string, email?: string}[] | undefined} people - the addresses.
 * @returns {string} for example "Ann <ann@example.com>, Bob". Empty when there are none.
 * @complexity O(n) time, O(n) space.
 */
export function formatPeople(people) {
  return (people || []).map((person) => {
    const address = person.address || person.email || '';
    return person.name && address ? `${person.name} <${address}>` : person.name || address;
  }).join(', ');
}

/**
 * Parses an .eml file with postal-mime.
 *
 * @param {object} PostalMime - the postal-mime class.
 * @param {ArrayBuffer} bytes - the file bytes.
 * @returns {Promise<EmailMessage>} the message.
 * @complexity O(n) time and space in the file size.
 */
export async function parseEmlMessage(PostalMime, bytes) {
  const email = await PostalMime.parse(bytes);
  return {
    subject: email.subject || '', from: formatPeople(email.from ? [email.from] : []), to: formatPeople(email.to),
    cc: formatPeople(email.cc), date: email.date || '', html: email.html || '', text: email.text || '',
    attachments: (email.attachments || []).map((attachment) => ({
      name: attachment.filename || 'attachment', size: attachment.content?.byteLength || 0,
      mimeType: attachment.mimeType || 'application/octet-stream', contentId: (attachment.contentId || '').replace(/[<>]/g, ''),
      readBytes: () => new Uint8Array(attachment.content),
    })),
  };
}

/**
 * Parses an Outlook .msg file with msgreader.
 *
 * @param {Function} MsgReader - the msgreader class.
 * @param {ArrayBuffer} bytes - the file bytes.
 * @returns {Promise<EmailMessage>} the message. Attachment bytes are read only when a download starts.
 * @complexity O(n) time and space in the file size.
 */
export async function parseMsgMessage(MsgReader, bytes) {
  const reader = new MsgReader(bytes);
  const messageFields = reader.getFileData();
  const htmlBytes = messageFields.html instanceof Uint8Array ? new TextDecoder().decode(messageFields.html) : '';
  const recipients = (messageFields.recipients || []).map((person) => ({ name: person.name, email: person.smtpAddress || person.email, kind: person.recipType }));
  return {
    subject: messageFields.subject || '', from: formatPeople([{ name: messageFields.senderName, email: messageFields.senderSmtpAddress || messageFields.senderEmail }]),
    to: formatPeople(recipients.filter((person) => person.kind !== 'cc')), cc: formatPeople(recipients.filter((person) => person.kind === 'cc')),
    date: messageFields.messageDeliveryTime || messageFields.clientSubmitTime || messageFields.creationTime || '', html: messageFields.bodyHtml || htmlBytes, text: messageFields.body || '',
    attachments: (messageFields.attachments || []).map((attachment) => ({
      name: attachment.fileName || attachment.name || 'attachment', size: attachment.contentLength || 0,
      mimeType: attachment.attachMimeTag || 'application/octet-stream', contentId: attachment.pidContentId || '',
      readBytes: () => reader.getAttachment(attachment).content,
    })),
  };
}

/**
 * Builds the header block of a message.
 *
 * @param {EmailMessage} message - the message.
 * @returns {HTMLElement} the subject and a table of From, To, Cc and Date.
 * @complexity O(1) time, O(1) space.
 */
export function buildEmailHeader(message) {
  const rows = [['From', message.from], ['To', message.to], ['Cc', message.cc], ['Date', message.date]].filter(([, value]) => value);
  return createElement('header', { class: 'email-header' }, [
    createElement('h2', { text: message.subject || '(no subject)' }),
    createElement('dl', {}, rows.flatMap(([label, value]) => [createElement('dt', { text: label }), createElement('dd', { text: value })])),
  ]);
}

/**
 * Builds the body of a message. HTML goes in a sandboxed frame without scripts; the page CSP blocks remote images.
 *
 * @param {EmailMessage} message - the message.
 * @param {(html: string) => string} sanitize - removes scripts and event attributes.
 * @param {Map<string, string>} inlineImages - content id to object URL, for "cid:" images.
 * @returns {HTMLElement} the body.
 * @complexity O(n) time and space in the body.
 */
export function buildEmailBody(message, sanitize, inlineImages) {
  if (!message.html) {
    return createElement('pre', { class: 'email-text', text: message.text || '(no body)' });
  }
  const html = sanitize(message.html).replace(/cid:([^"'\s)]+)/g, (match, id) => inlineImages.get(id) || match);
  return createSandboxFrame({ srcdoc: html, title: 'Email body' });
}

/**
 * Makes object URLs for inline images, so "cid:" references in the HTML body show.
 *
 * @param {EmailMessage} message - the message.
 * @returns {Map<string, string>} content id to object URL. The caller revokes the URLs when the view closes.
 * @complexity O(a) time and space in the inline attachments.
 */
export function createInlineImageUrls(message) {
  const inline = message.attachments.filter((attachment) => attachment.contentId && attachment.mimeType.startsWith('image/'));
  return new Map(inline.map((attachment) => [attachment.contentId, URL.createObjectURL(new Blob([attachment.readBytes()], { type: attachment.mimeType }))]));
}

/**
 * Builds the attachment list. A click saves the attachment; its bytes are read only then.
 *
 * @param {EmailMessage} message - the message.
 * @returns {HTMLElement | null} the list, or null when there are no attachments.
 * @complexity O(a) time and space in the attachments.
 */
export function buildAttachmentList(message) {
  if (message.attachments.length === 0) {
    return null;
  }
  const items = message.attachments.map((attachment) => {
    const button = createElement('button', { class: 'attachment', type: 'button', text: `${attachment.name} · ${formatBytes(attachment.size)}` });
    button.addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([attachment.readBytes()], { type: attachment.mimeType }));
      createElement('a', { href: url, download: attachment.name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    return button;
  });
  return createElement('section', { class: 'email-attachments' }, [createElement('h3', { text: `Attachments (${items.length})` }), ...items]);
}
