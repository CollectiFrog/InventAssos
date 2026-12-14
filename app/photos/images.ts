// Item photos (US-0.12.1, ADR 0041): decode what the person sent, whatever its name says, and
// re-encode two WebP variants with no metadata at all, GPS included.
import sharp from 'sharp'

/** The formats a photo may come in; the bytes decide, never the file name or the browser. */
export const acceptedPhotoFormats = ['jpeg', 'png', 'webp'] as const

/** The two variants stored for each photo: the item page, and lists. */
export const photoSizes = { large: 1600, small: 320 } as const
export type PhotoSize = keyof typeof photoSizes

/** Largest file a person may send: a phone photo, with room to spare. */
export const maxPhotoUploadBytes = 10 * 1024 * 1024

/** Above this, a decoded image would take too much memory (a 40-megapixel phone photo passes). */
const maxInputPixels = 50_000_000

/** Why a file is not an acceptable photo, as the form says it. */
export class PhotoRejected extends Error {}

export interface ProcessedPhoto {
  large: Uint8Array<ArrayBuffer>
  small: Uint8Array<ArrayBuffer>
  /** Size of the large variant, in pixels. */
  width: number
  height: number
  /** Both variants together. */
  bytes: number
}

async function webp(
  input: Buffer,
  edge: number,
): Promise<{ data: Buffer; width: number; height: number }> {
  const { data, info } = await sharp(input, { limitInputPixels: maxInputPixels, failOn: 'error' })
    // Turn the pixels as the phone meant them, before the orientation tag is dropped.
    .rotate()
    .resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
    // sharp writes no metadata unless asked: no EXIF, no GPS, no XMP, no ICC.
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

/** Checks a sent file is a JPEG, PNG or WebP photo and makes its two variants. */
export async function processPhoto(file: Blob): Promise<ProcessedPhoto> {
  const input = Buffer.from(await file.arrayBuffer())
  let format: string | undefined
  try {
    ;({ format } = await sharp(input, { limitInputPixels: maxInputPixels }).metadata())
  } catch {
    throw new PhotoRejected('Ce fichier n’est pas une image lisible.')
  }
  if (!(acceptedPhotoFormats as readonly string[]).includes(format ?? '')) {
    throw new PhotoRejected('Envoyez une photo JPEG, PNG ou WebP.')
  }
  try {
    const large = await webp(input, photoSizes.large)
    const small = await webp(input, photoSizes.small)
    return {
      large: new Uint8Array(large.data),
      small: new Uint8Array(small.data),
      width: large.width,
      height: large.height,
      bytes: large.data.byteLength + small.data.byteLength,
    }
  } catch {
    throw new PhotoRejected('Cette image est abîmée ou trop grande.')
  }
}
