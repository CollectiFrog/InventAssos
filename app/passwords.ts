// Password hashing and rules (ADR 0029). scrypt from node:crypto, so no new dependency; the
// parameters travel with each hash, so they can be raised later without breaking stored ones.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

/** Shortest password accepted: 12 characters, no composition rule (ADR 0029). */
export const passwordMinLength = 12
/** Longest password accepted; bounds the work a single request can ask for. */
export const passwordMaxLength = 128

// OWASP's scrypt profile N=2^15, r=8, p=3: 32 MiB per hash, which fits the pod's memory limit.
const cost = { N: 2 ** 15, r: 8, p: 3 }
const keyLength = 64
const maxmem = 128 * 1024 * 1024

function derive(
  password: string,
  salt: Buffer,
  params: { N: number; r: number; p: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFC'), salt, keyLength, { ...params, maxmem }, (error, key) =>
      error ? reject(error) : resolve(key),
    )
  })
}

/** How many characters a person sees, however their keyboard writes an accent. */
function lengthOf(password: string): number {
  return [...password.normalize('NFC')].length
}

/** The French message for a password that breaks the rules, with how far it is, or null. */
export function passwordProblem(password: string): string | null {
  const length = lengthOf(password)
  if (length === 0) return 'Tapez un mot de passe.'
  if (length < passwordMinLength) {
    const typed = `${length} caractère${length > 1 ? 's' : ''} sur ${passwordMinLength} au minimum`
    return `Trop court : ${typed}. Ajoutez-en ${passwordMinLength - length}.`
  }
  if (length > passwordMaxLength) {
    const typed = `${length} caractères sur ${passwordMaxLength} au maximum`
    return `Trop long : ${typed}. Retirez-en ${length - passwordMaxLength}.`
  }
  return null
}

/** The French message for a confirmation that differs, saying how when it is a slip, or null. */
export function confirmationProblem(password: string, confirmation: string): string | null {
  const [first, second] = [password.normalize('NFC'), confirmation.normalize('NFC')]
  if (first === second) return null
  if (second === '') return 'Tapez le même mot de passe une seconde fois.'
  if (first.toLowerCase() === second.toLowerCase()) {
    return 'Mêmes lettres, mais pas les mêmes majuscules. Retapez les deux.'
  }
  if (first.trim() === second.trim()) {
    return 'L’un des deux a une espace en trop au début ou à la fin. Retapez les deux.'
  }
  return 'Différent du premier mot de passe. Retapez les deux.'
}

/** Hashes a password as `scrypt$N$r$p$salt$key` (base64url). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await derive(password, salt, cost)
  return ['scrypt', cost.N, cost.r, cost.p, salt.toString('base64url'), key.toString('base64url')]
    .map(String)
    .join('$')
}

/** A valid hash of a password nobody knows, checked when the account has none (same timing). */
let decoy: Promise<string> | null = null

/**
 * Whether `password` matches `stored`. With no stored hash it still does the work and answers
 * false, so the time taken does not tell whether an account has a password.
 */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  decoy ??= hashPassword(randomBytes(32).toString('base64url'))
  const hash = stored ?? (await decoy)
  const [scheme, n, r, p, salt, key] = hash.split('$')
  if (scheme !== 'scrypt' || !salt || !key || lengthOf(password) > passwordMaxLength) {
    return false
  }
  const expected = Buffer.from(key, 'base64url')
  const params = { N: Number(n), r: Number(r), p: Number(p) }
  const actual = await derive(password, Buffer.from(salt, 'base64url'), params)
  return stored !== null && actual.length === expected.length && timingSafeEqual(actual, expected)
}
