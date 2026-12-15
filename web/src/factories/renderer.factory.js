/**
 * @file Owns the table from renderer key to renderer class. A new renderer is made for each shown file,
 * so its resources belong to that file alone.
 */

import { ArchiveRenderer } from '../renderers/archive.renderer.js';
import { AudioRenderer } from '../renderers/audio.renderer.js';
import { CodeRenderer } from '../renderers/code.renderer.js';
import { ConvertedAudioRenderer } from '../renderers/convertedaudio.renderer.js';
import { ConvertedImageRenderer } from '../renderers/convertedimage.renderer.js';
import { DocxRenderer } from '../renderers/docx.renderer.js';
import { EmailRenderer } from '../renderers/email.renderer.js';
import { FontRenderer } from '../renderers/font.renderer.js';
import { HexRenderer } from '../renderers/hex.renderer.js';
import { HtmlRenderer } from '../renderers/html.renderer.js';
import { ImageRenderer } from '../renderers/image.renderer.js';
import { MarkdownRenderer } from '../renderers/markdown.renderer.js';
import { MermaidRenderer } from '../renderers/mermaid.renderer.js';
import { NotebookRenderer } from '../renderers/notebook.renderer.js';
import { OfficeRenderer } from '../renderers/office.renderer.js';
import { PdfRenderer } from '../renderers/pdf.renderer.js';
import { SecretRenderer } from '../renderers/secret.renderer.js';
import { SheetRenderer } from '../renderers/sheet.renderer.js';
import { SqliteRenderer } from '../renderers/sqlite.renderer.js';
import { VideoRenderer } from '../renderers/video.renderer.js';

/**
 * Builds the renderer maker.
 *
 * @param {import('../renderers/base.renderer.js').RendererDependencies} dependencies - the shared services.
 * @returns {(key: string) => import('../renderers/base.renderer.js').BaseRenderer} a function that makes a new
 * renderer for a key. An unknown key makes the hex renderer.
 * @complexity O(k) time and space once; O(1) for each renderer.
 */
export function buildRendererMaker(dependencies) {
  const rendererClasses = [
    ArchiveRenderer, AudioRenderer, CodeRenderer, ConvertedAudioRenderer, ConvertedImageRenderer, DocxRenderer,
    EmailRenderer, FontRenderer, HexRenderer, HtmlRenderer, ImageRenderer, MarkdownRenderer, MermaidRenderer,
    NotebookRenderer, OfficeRenderer, PdfRenderer, SecretRenderer, SheetRenderer, SqliteRenderer, VideoRenderer,
  ];
  const classes = new Map(rendererClasses.map((RendererClass) => [RendererClass.key, RendererClass]));
  return (key) => new (classes.get(key) || HexRenderer)(dependencies);
}
