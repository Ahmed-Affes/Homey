/** Cookie adapter so PKCE code verifier is shared with the server auth callback (Next.js SSR). */
export function getBrowserCookieHandlers() {
  if (typeof document === 'undefined') {
    return {
      getAll: () => [] as { name: string; value: string }[],
      setAll: () => {},
    }
  }

  return {
    getAll() {
      return document.cookie
        .split(';')
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const eq = part.indexOf('=')
          if (eq === -1) return { name: part, value: '' }
          return {
            name: part.slice(0, eq),
            value: decodeURIComponent(part.slice(eq + 1)),
          }
        })
    },
    setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
      cookiesToSet.forEach(({ name, value, options }) => {
        const opts = options as {
          path?: string
          maxAge?: number
          sameSite?: string
          secure?: boolean
        }
        const sameSite = opts?.sameSite ?? 'Lax'
        const secure = opts?.secure ? '; Secure' : ''
        document.cookie = `${name}=${encodeURIComponent(value)}; path=${opts?.path ?? '/'}; max-age=${opts?.maxAge ?? 60 * 60 * 24 * 400}; SameSite=${sameSite}${secure}`
      })
    },
  }
}
