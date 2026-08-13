import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'

export type AlbumStats = {
  total: number
  favorites: number
  photos: number
  videos: number
  audio: number
  yearSpan: number
  oldestYear: number | null
  newestYear: number | null
}

export function computeAlbumStats(memories: MemoryWithUrl[], total: number, favoritesCount: number): AlbumStats {
  let photos = 0
  let videos = 0
  let audio = 0
  let oldest: number | null = null
  let newest: number | null = null

  for (const m of memories) {
    if (m.media_type === 'photo') photos++
    else if (m.media_type === 'video') videos++
    else audio++
    const y = new Date(m.memory_date).getFullYear()
    if (oldest === null || y < oldest) oldest = y
    if (newest === null || y > newest) newest = y
  }

  return {
    total,
    favorites: favoritesCount,
    photos,
    videos,
    audio,
    yearSpan: oldest !== null && newest !== null ? newest - oldest + 1 : 0,
    oldestYear: oldest,
    newestYear: newest,
  }
}

export function groupMemoriesBySeason(memories: MemoryWithUrl[]) {
  const seasons = [
    { key: 'winter', months: [12, 1, 2] },
    { key: 'spring', months: [3, 4, 5] },
    { key: 'summer', months: [6, 7, 8] },
    { key: 'autumn', months: [9, 10, 11] },
  ] as const

  const map = new Map<string, MemoryWithUrl[]>()

  for (const m of memories) {
    const month = new Date(m.memory_date).getMonth() + 1
    const year = new Date(m.memory_date).getFullYear()
    const season = seasons.find((s) => s.months.includes(month as never))?.key ?? 'spring'
    const label = `${year}-${season}`
    if (!map.has(label)) map.set(label, [])
    map.get(label)!.push(m)
  }

  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, items]) => {
      const [year, season] = key.split('-')
      return { year: parseInt(year, 10), season, items }
    })
}
