const STORAGE_KEY = 'homey_wish_offering'

function readMap(): Record<string, boolean> {
  if (typeof window === 'undefined') return {}
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, boolean>
  } catch {
    return {}
  }
}

function writeMap(map: Record<string, boolean>) {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
}

export function getWishOfferingOverride(wishId: string): boolean | undefined {
  return readMap()[wishId]
}

export function setWishOfferingOverride(wishId: string, offering: boolean) {
  const map = readMap()
  map[wishId] = offering
  writeMap(map)
}

export function clearWishOfferingOverride(wishId: string) {
  const map = readMap()
  delete map[wishId]
  writeMap(map)
}

export function resolveWishOffering(
  wishId: string,
  dbValue: unknown
): boolean {
  if (dbValue === true) return true
  return getWishOfferingOverride(wishId) === true
}
