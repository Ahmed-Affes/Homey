import { NextResponse } from 'next/server'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

const PICKER_BASE = 'https://photospicker.googleapis.com/v1'

function authHeader(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }
}

export async function POST(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { accessToken } = await request.json()
    if (!accessToken || typeof accessToken !== 'string') {
      return NextResponse.json({ error: 'Google access token required' }, { status: 400 })
    }

    const res = await fetch(`${PICKER_BASE}/sessions`, {
      method: 'POST',
      headers: authHeader(accessToken),
      body: JSON.stringify({
        pickingConfig: {
          maxItemCount: '50',
        },
      }),
    })

    const json = await res.json()
    if (!res.ok) {
      return NextResponse.json(
        { error: json.error?.message || 'Could not start Google Photos picker' },
        { status: res.status }
      )
    }

    return NextResponse.json({
      sessionId: json.id,
      pickerUri: appendPickerAutoclose(json.pickerUri),
      pollIntervalMs: parsePollMs(json.pollingConfig?.pollInterval),
      pollTimeoutMs: parsePollMs(json.pollingConfig?.timeoutIn, 15 * 60 * 1000),
      mediaItemsSet: json.mediaItemsSet === true,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Photos session failed' },
      { status: 500 }
    )
  }
}

export async function GET(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get('sessionId')
    const accessToken = searchParams.get('accessToken')

    if (!sessionId || !accessToken) {
      return NextResponse.json({ error: 'sessionId and accessToken required' }, { status: 400 })
    }

    return pollSession(sessionId, accessToken)
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Photos session check failed' },
      { status: 500 }
    )
  }
}

export async function PUT(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { sessionId, accessToken } = await request.json()
    if (!sessionId || !accessToken) {
      return NextResponse.json({ error: 'sessionId and accessToken required' }, { status: 400 })
    }

    return pollSession(sessionId, accessToken)
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Photos session check failed' },
      { status: 500 }
    )
  }
}

async function pollSession(sessionId: string, accessToken: string) {
  const res = await fetch(`${PICKER_BASE}/sessions/${sessionId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const json = await res.json()
  if (!res.ok) {
    return NextResponse.json(
      { error: json.error?.message || 'Could not check picker session' },
      { status: res.status }
    )
  }

  return NextResponse.json({
    sessionId: json.id,
    mediaItemsSet: json.mediaItemsSet === true,
    pickerUri: json.pickerUri ? appendPickerAutoclose(json.pickerUri) : null,
  })
}

function parsePollMs(interval?: string, fallbackMs = 3000): number {
  if (!interval) return fallbackMs
  const match = interval.match(/^(\d+(?:\.\d+)?)s$/)
  if (match) return Math.max(1000, Math.round(parseFloat(match[1]) * 1000))
  return fallbackMs
}

/** Web apps should append /autoclose so Google Photos tab closes after picking. */
function appendPickerAutoclose(uri: string): string {
  if (!uri || uri.includes('/autoclose')) return uri
  return `${uri.replace(/\/$/, '')}/autoclose`
}
