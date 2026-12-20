// QR codes as SVG (US-1.1.2, ADR 0042): computed on the server with qrcode-generator, drawn as one
// path so the label sheet needs no script and prints sharp at any size.
import qrcode from 'qrcode-generator'

/** A QR code's modules as an SVG path, on a square of `size` modules (quiet zone included). */
export interface QrDrawing {
  size: number
  path: string
}

/** Modules of white border around the code, as the standard asks for reliable scanning. */
const quietZone = 2

/** Draws `text` (a short URL) with medium error correction: a scuffed label still scans. */
export function drawQr(text: string): QrDrawing {
  const code = qrcode(0, 'M')
  code.addData(text)
  code.make()
  const count = code.getModuleCount()
  const parts: string[] = []
  // One rectangle per run of dark modules in a row: a few kilobytes per code, not tens.
  for (let row = 0; row < count; row++) {
    let col = 0
    while (col < count) {
      if (!code.isDark(row, col)) {
        col++
        continue
      }
      const start = col
      while (col < count && code.isDark(row, col)) col++
      const run = col - start
      parts.push(`M${start + quietZone} ${row + quietZone}h${run}v1h-${run}z`)
    }
  }
  return { size: count + 2 * quietZone, path: parts.join('') }
}

const codeAlphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/**
 * A piece code as typed or read: upper case, spaces and dashes dropped, and the letters Crockford's
 * base 32 leaves out read as the digits they look like (O → 0, I and L → 1). Null when it cannot be
 * a code.
 */
export function normalizePieceCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  if (code.length !== 8) return null
  return [...code].every((char) => codeAlphabet.includes(char)) ? code : null
}

/** « 7K2M 9QXC »: a code split in two, easier to read aloud or type from a label. */
export function formatPieceCode(code: string): string {
  return `${code.slice(0, 4)} ${code.slice(4)}`
}
