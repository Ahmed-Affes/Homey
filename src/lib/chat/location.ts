export type ChatLocationPayload = {
  lat: number
  lng: number
  label: string
  address?: string
}

export function parseLocationContent(raw: string | null | undefined): ChatLocationPayload | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as ChatLocationPayload
    if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number' && parsed.label) {
      return parsed
    }
  } catch {
    /* not JSON location */
  }
  return null
}

export function mapsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat},${lng}`
}

export async function searchPlaces(query: string): Promise<ChatLocationPayload[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&q=${encodeURIComponent(q)}`
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) return []
  const rows = (await res.json()) as Array<{ lat: string; lon: string; display_name: string; name?: string }>
  return rows.map((row) => ({
    lat: Number(row.lat),
    lng: Number(row.lon),
    label: row.name || row.display_name.split(',')[0] || q,
    address: row.display_name,
  }))
}

export async function getCurrentLocation(): Promise<ChatLocationPayload> {
  if (!navigator.geolocation) throw new Error('Geolocation not supported')
  const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    })
  })
  const lat = pos.coords.latitude
  const lng = pos.coords.longitude
  let label = 'My location'
  let address: string | undefined
  try {
    const rev = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
      { headers: { Accept: 'application/json' } }
    )
    if (rev.ok) {
      const data = (await rev.json()) as { display_name?: string }
      if (data.display_name) {
        address = data.display_name
        label = data.display_name.split(',')[0] || label
      }
    }
  } catch {
    /* keep default label */
  }
  return { lat, lng, label, address }
}
