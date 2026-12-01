import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'

const keyOf = (secret: string) => Buffer.from(hkdfSync('sha256', secret, '', 'cms-settings', 32))

/** Encrypts a value that must be read back later, so that the database alone does not reveal it. */
export function seal(value: string, secret: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv(ALGORITHM, keyOf(secret), iv)
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64')).join('.')
}

/** Null when the value was altered, or sealed with another secret. */
export function open(sealed: string, secret: string): string | null {
  try {
    const [iv, tag, data] = sealed.split('.').map((part) => Buffer.from(part, 'base64'))
    const decipher = createDecipheriv(ALGORITHM, keyOf(secret), iv, { authTagLength: 16 })
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}
