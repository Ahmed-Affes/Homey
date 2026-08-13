import { createHash } from 'crypto'
import exifr from 'exifr'
import { inferMemoryMediaType } from '@/lib/memories/memoryHelpers'
import type { MemoryMediaType } from '@/types/database'

const EXIF_DATE_KEYS = ['DateTimeOriginal', 'CreateDate', 'ModifyDate', 'DateTime'] as const
const EXIF_GPS_KEYS = ['latitude', 'longitude'] as const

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

export function hashFileContent(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex')
}

export type ExtractedMetadata = {
  memoryDate: string
  latitude: number | null
  longitude: number | null
  locationName: string | null
  contentHash: string
}

export async function extractMetadataFromBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<ExtractedMetadata> {
  let memoryDate = toMemoryDateString(new Date())
  let latitude: number | null = null
  let longitude: number | null = null
  let locationName: string | null = null

  try {
    const meta = await exifr.parse(buffer, {
      pick: [...EXIF_DATE_KEYS, ...EXIF_GPS_KEYS, 'GPSLatitude', 'GPSLongitude'],
      gps: true,
    })
    if (meta) {
      for (const key of EXIF_DATE_KEYS) {
        const date = parseExifDate(meta[key])
        if (date) {
          memoryDate = toMemoryDateString(date)
          break
        }
      }
      if (typeof meta.latitude === 'number' && typeof meta.longitude === 'number') {
        latitude = meta.latitude
        longitude = meta.longitude
      }
    }
  } catch {
    // ignore bad metadata
  }

  void mimeType
  void fileName

  return {
    memoryDate,
    latitude,
    longitude,
    locationName,
    contentHash: hashFileContent(buffer),
  }
}

export async function extractDateFromFile(file: File): Promise<string> {
  try {
    const meta = await exifr.parse(file, { pick: [...EXIF_DATE_KEYS], gps: true })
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
  const meta = await extractMetadataFromBuffer(buffer, fileName, mimeType)
  return meta.memoryDate
}

export async function extractMetadataFromFile(file: File): Promise<Omit<ExtractedMetadata, 'contentHash'> & { contentHash: string }> {
  const buffer = Buffer.from(await file.arrayBuffer())
  return extractMetadataFromBuffer(buffer, file.name, file.type)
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

export function parseSearchTags(raw: string): string[] {
  return [...new Set(
    raw.split(/[,#]/).map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 2 && t.length <= 40)
  )].slice(0, 20)
}
