const loaded = new Set<string>()
const inflight = new Map<string, Promise<void>>()

/** Preload a memory image into the browser cache (deduped). */
export function preloadMemoryImage(url: string | undefined | null): Promise<void> {
  if (!url || loaded.has(url)) return Promise.resolve()
  const pending = inflight.get(url)
  if (pending) return pending

  const promise = new Promise<void>((resolve) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      loaded.add(url)
      inflight.delete(url)
      resolve()
    }
    img.onerror = () => {
      inflight.delete(url)
      resolve()
    }
    img.src = url
  })

  inflight.set(url, promise)
  return promise
}

export function isMemoryImageCached(url: string | undefined | null): boolean {
  return !!url && loaded.has(url)
}

/** Preload viewer + neighbor photos for smoother navigation. */
export function preloadMemoryNeighbors(
  memories: { media_type?: string; media_url?: string; thumb_url?: string }[],
  index: number
) {
  const offsets = [0, -1, 1, -2, 2]
  for (const offset of offsets) {
    const m = memories[index + offset]
    if (!m || m.media_type !== 'photo') continue
    void preloadMemoryImage(m.media_url)
    if (m.thumb_url && m.thumb_url !== m.media_url) {
      void preloadMemoryImage(m.thumb_url)
    }
  }
}
