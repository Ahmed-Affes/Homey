import exifr from 'exifr'
import { inferMemoryMediaType } from '@/lib/memories/memoryHelpers'
import type { MemoryMediaType } from '@/types/database'

const EXIF_DATE_KEYS = ['DateTimeOriginal', 'CreateDate', 'ModifyDate', 'DateTime'] as const

export function toMemoryDateString(value: Date): string {
  const y = value.getFullYear()
  const m = String(value.getMonth() + 1).padStart(2, '0')
  const d = String(value.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseExifDate(raw: unknown): Date | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw
  if (typeof raw === 'string' || typeof raw === 'number') {
    const parsed = new Date(raw)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  return null
}

export async function extractDateFromFile(file: File): Promise<string> {
  try {
    const meta = await exifr.parse(file, { pick: [...EXIF_DATE_KEYS] })
    if (meta) {
      for (const key of EXIF_DATE_KEYS) {
        const date = parseExifDate(meta[key])
        if (date) return toMemoryDateString(date)
      }
    }
  } catch {
    // HEIC / corrupt metadata — fall through
  }
  if (file.lastModified > 0) return toMemoryDateString(new Date(file.lastModified))
  return toMemoryDateString(new Date())
}

export async function extractDateFromBuffer(buffer: Buffer, fileName: string, mimeType: string): Promise<string> {
  try {
    const meta = await exifr.parse(buffer, { pick: [...EXIF_DATE_KEYS] })
    if (meta) {
      for (const key of EXIF_DATE_KEYS) {
        const date = parseExifDate(meta[key])
        if (date) return toMemoryDateString(date)
      }
    }
  } catch {
    // ignore
  }
  const ext = fileName.split('.').pop()?.toLowerCase()
  if (ext && ['jpg', 'jpeg', 'png', 'webp', 'heic', 'mp4', 'mov'].includes(ext)) {
    return toMemoryDateString(new Date())
  }
  void mimeType
  return toMemoryDateString(new Date())
}

export function inferMediaTypeFromFile(file: File): MemoryMediaType | null {
  return inferMemoryMediaType(file.type, file.name)
}

export function titleFromFileName(name: string): string | null {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  if (!base || base.length < 2) return null
  if (/^(img|dsc|photo|image|vid|video|mov)[\s_-]?\d*$/i.test(base)) return null
  return base.slice(0, 120)
}
