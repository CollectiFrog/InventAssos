import { hasControlCharacter } from '../../validation.ts'

/** A kit's name: 1 to 60 characters, no control character, stored NFC; null when it is not one. */
export function parseKitLabel(value: string): string | null {
  const label = value.trim().normalize('NFC')
  return label === '' || label.length > 60 || hasControlCharacter(label) ? null : label
}
