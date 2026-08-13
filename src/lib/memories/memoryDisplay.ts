import { formatMemoryDate } from '@/lib/memories/memoryHelpers'

/** Avoid showing raw file hashes / numeric garbage as titles */
export function memoryDisplayTitle(
  memory: { title?: string | null; memory_date: string },
  locale: string
): string {
  const title = memory.title?.trim()
  if (title && !looksLikeGarbageTitle(title)) return title
  return formatMemoryDate(memory.memory_date, locale)
}

function looksLikeGarbageTitle(title: string): boolean {
  if (title.length > 48 && /^[\d+\-_.]+$/.test(title.replace(/\s/g, ''))) return true
  if (/^IMG[_\-\s]?\d{6,}/i.test(title) && title.length < 8) return false
  if (/^\+?\d{10,}$/.test(title)) return true
  if (/^[a-f0-9]{20,}$/i.test(title)) return true
  return false
}
