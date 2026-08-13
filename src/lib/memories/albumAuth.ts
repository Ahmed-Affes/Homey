import { createHash } from 'crypto'

export function hashAlbumPassword(albumId: string, password: string): string {
  return createHash('sha256').update(`${albumId}:${password}`).digest('hex')
}

export function verifyAlbumPassword(albumId: string, password: string, hash: string | null): boolean {
  if (!hash) return false
  return hashAlbumPassword(albumId, password) === hash
}

export function hashSharePassword(token: string, password: string): string {
  return createHash('sha256').update(`share:${token}:${password}`).digest('hex')
}
