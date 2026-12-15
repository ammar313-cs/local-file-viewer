/**
 * @file Owns the waits for images, sound and video to load. The functions keep no state.
 */

/**
 * Waits until a media element knows its length, or fails.
 *
 * @param {HTMLMediaElement} media - an audio or video element with a src.
 * @returns {Promise<number>} the length in seconds.
 * @throws {Error} when the browser cannot play the format.
 * @complexity O(1) time, O(1) space, plus the load.
 */
export function waitForMedia(media) {
  return new Promise((resolve, reject) => {
    media.addEventListener('loadedmetadata', () => resolve(media.duration), { once: true });
    media.addEventListener('error', () => reject(new Error(
      `The browser cannot play this file (media error ${media.error?.code ?? 'unknown'}). Use Open in app.`,
    )), { once: true });
  });
}

/**
 * Waits until an image is decoded.
 *
 * @param {HTMLImageElement} image - an image with a src.
 * @returns {Promise<{width: number, height: number}>} the image size in pixels.
 * @throws {Error} when the browser cannot decode the image.
 * @complexity O(pixels) time and space, in the browser.
 */
export async function waitForImage(image) {
  await image.decode().catch(() => {
    throw new Error('The browser cannot show this image. Use Open in app.');
  });
  return { width: image.naturalWidth, height: image.naturalHeight };
}
