// Test fixtures for item photos: real images made with sharp, with the metadata a phone writes.
import sharp from 'sharp'

/** A photo as a phone sends it: JPEG by default, with GPS coordinates and an orientation tag. */
export async function phonePhoto(
  options: {
    width?: number
    height?: number
    format?: 'jpeg' | 'png' | 'webp' | 'gif'
    gps?: boolean
    /** EXIF orientation; 6 means "turn 90° clockwise to display". */
    orientation?: number
    name?: string
  } = {},
): Promise<File> {
  const { width = 2400, height = 1800, format = 'jpeg', gps = true, orientation } = options
  let image = sharp({
    create: { width, height, channels: 3, background: { r: 40, g: 160, b: 90 } },
  })
  if (gps) {
    image = image.withExif({
      IFD0: { Make: 'TestPhone', Model: 'Fixture' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 6/1 0/1' },
    })
  }
  if (orientation) image = image.withMetadata({ orientation })
  const data = await image.toFormat(format).toBuffer()
  return new File([new Uint8Array(data)], options.name ?? `photo.${format}`, {
    type: `image/${format}`,
  })
}
