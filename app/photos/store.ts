// Where item photos live (ADR 0041): a private bucket the app alone reads, and app URLs signed for
// about an hour, so a page that checked who may see an item can show its photo with no further query.
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

import type { FileStorage } from 'remix/file-storage'
import { createS3FileStorage } from 'remix/file-storage/s3'

import { routes } from '../routes.ts'
import { type PhotoSize, type ProcessedPhoto, photoSizes } from './images.ts'

/** The object store and the key that signs photo URLs; null when photos are not set up. */
export interface PhotoStore {
  files: FileStorage
  urlSecret: string
}

/** How to reach the S3-compatible bucket (MinIO in production). */
export interface PhotoBucketConfig {
  endpoint: string
  bucket: string
  region: string
  accessKeyId: string
  secretAccessKey: string
}

/** The production store: MinIO through Remix's S3 backend; URLs signed with a key of their own. */
export function createPhotoStore(bucket: PhotoBucketConfig, sessionSecret: string): PhotoStore {
  return {
    files: createS3FileStorage({ ...bucket, forcePathStyle: true }),
    urlSecret: derivePhotoUrlSecret(sessionSecret),
  }
}

/** A key of its own for photo URLs, so a signed URL never says anything about session cookies. */
export function derivePhotoUrlSecret(sessionSecret: string): string {
  return createHmac('sha256', sessionSecret).update('assomatos photo urls').digest('base64url')
}

/** A new photo's key: `items/<item>/<photo>`; a replaced photo gets a new one. */
export function newPhotoKey(itemId: string): string {
  return `items/${itemId}/${randomUUID()}`
}

/** The stored file of one variant. */
export function variantKey(key: string, size: PhotoSize): string {
  return `${key}/${photoSizes[size]}.webp`
}

/** Stores both variants of a processed photo under `key`. */
export async function savePhotoFiles(
  files: FileStorage,
  key: string,
  photo: ProcessedPhoto,
): Promise<void> {
  for (const size of Object.keys(photoSizes) as PhotoSize[]) {
    const data = size === 'large' ? photo.large : photo.small
    await files.set(
      variantKey(key, size),
      new File([data], `${photoSizes[size]}.webp`, { type: 'image/webp' }),
    )
  }
}

/** Deletes both variants; a missing one is not an error. */
export async function removePhotoFiles(files: FileStorage, key: string): Promise<void> {
  for (const size of Object.keys(photoSizes) as PhotoSize[]) {
    await files.remove(variantKey(key, size))
  }
}

/** One hour, rounded up to the next full hour: URLs stay the same for a while, so browsers cache. */
const urlLifetimeSeconds = 3600

function signature(secret: string, key: string, size: PhotoSize, expires: number): Buffer {
  return createHmac('sha256', secret).update(`${key}|${size}|${expires}`).digest()
}

/** The URL of a photo variant, valid between one and two hours from `now`. */
export function signedPhotoUrl(
  secret: string,
  key: string,
  size: PhotoSize,
  now: Date = new Date(),
): string {
  const [, itemId = '', photoId = ''] = key.split('/')
  const seconds = Math.floor(now.getTime() / 1000)
  const expires = (Math.floor(seconds / urlLifetimeSeconds) + 2) * urlLifetimeSeconds
  const sig = signature(secret, key, size, expires).toString('base64url')
  return `${routes.photos.show.href({ itemId, photoId, size })}?exp=${expires}&sig=${sig}`
}

/** Small-variant URLs for a list (item ID → storage key from `photoKeysOf`): item ID → signed URL. */
export function signedThumbnails(
  secret: string,
  keys: ReadonlyMap<string, string>,
  now: Date = new Date(),
): Map<string, string> {
  return new Map(
    [...keys].map(([itemId, key]) => [itemId, signedPhotoUrl(secret, key, 'small', now)]),
  )
}

/** True when `sig` signs this variant until `exp`, and `exp` has not passed. */
export function verifyPhotoUrl(
  secret: string,
  key: string,
  size: PhotoSize,
  exp: string | null,
  sig: string | null,
  now: Date = new Date(),
): boolean {
  if (exp === null || sig === null || !/^\d{1,12}$/.test(exp)) return false
  const expires = Number(exp)
  if (expires * 1000 <= now.getTime()) return false
  const expected = signature(secret, key, size, expires)
  const given = Buffer.from(sig, 'base64url')
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/** True for a size the route serves. */
export function isPhotoSize(value: string): value is PhotoSize {
  return Object.hasOwn(photoSizes, value)
}
