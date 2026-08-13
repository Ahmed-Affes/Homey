import type { MemoryEntry, MemoryMediaType } from '@/types/database'

export const MEMORY_BUCKET = 'family-memories'

export const MEMORY_LIMITS = {
  photo: 12 * 1024 * 1024,
  video: 80 * 1024 * 1024,
  audio: 15 * 1024 * 1024,
} as const

const PHOTO_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
const VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'])
const AUDIO_MIMES = new Set(['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/x-m4a'])

export function inferMemoryMediaType(mime: string, fileName: string): MemoryMediaType | null {
  const lower = mime.toLowerCase()
  if (PHOTO_MIMES.has(lower) || lower.startsWith('image/')) return 'photo'
  if (VIDEO_MIMES.has(lower) || lower.startsWith('video/')) return 'video'
  if (AUDIO_MIMES.has(lower) || lower.startsWith('audio/')) return 'audio'
  const ext = fileName.split('.').pop()?.toLowerCase()
  if (ext && ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext)) return 'photo'
  if (ext && ['mp4', 'webm', 'mov', 'avi'].includes(ext)) return 'video'
  if (ext && ['webm', 'mp3', 'ogg', 'wav', 'm4a'].includes(ext)) return 'audio'
  return null
}

export function validateMemoryFile(file: File, mediaType: MemoryMediaType): string | null {
  const inferred = inferMemoryMediaType(file.type, file.name)
  if (!inferred || inferred !== mediaType) return 'File type does not match the selected memory type'
  const max = MEMORY_LIMITS[mediaType]
  if (file.size > max) {
    const mb = Math.round(max / (1024 * 1024))
    return `File is too large (max ${mb} MB for ${mediaType})`
  }
  if (file.size === 0) return 'File is empty'
  return null
}

export function buildMemoryStoragePath(householdId: string, ext: string, fileId?: string) {
  const id = fileId ?? (typeof crypto !== 'undefined' ? crypto.randomUUID() : 'file')
  return `${householdId}/${id}.${ext}`
}

export function extFromMemoryFile(file: File, mediaType: MemoryMediaType): string {
  const fromName = file.name.split('.').pop()?.toLowerCase()
  if (fromName && fromName.length <= 5) return fromName
  if (mediaType === 'photo') return 'jpg'
  if (mediaType === 'video') return 'mp4'
  return 'webm'
}

export function groupMemoriesByYear(memories: MemoryWithUrl[]) {
  const map = new Map<number, MemoryWithUrl[]>()
  for (const m of memories) {
    const year = new Date(m.memory_date).getFullYear()
    if (!map.has(year)) map.set(year, [])
    map.get(year)!.push(m)
  }
  return [...map.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, items]) => ({ year, items }))
}

export function formatMemoryDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export function yearsAgo(memoryDate: string): number {
  const d = new Date(memoryDate)
  const today = new Date()
  return today.getFullYear() - d.getFullYear()
}

export type MemoryWithUrl = MemoryEntry & {
  media_url: string
  thumb_url?: string
  author_name?: string | null
  tagged_people?: { user_id: string; user_name: string | null }[]
  reaction_counts?: Record<string, number>
  user_reaction?: string | null
  comment_count?: number
}
