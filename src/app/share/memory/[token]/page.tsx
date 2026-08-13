'use client'

import { useEffect, useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { useTranslation } from '@/components/providers/I18nProvider'
import { Button } from '@/components/ui/button'

export default function SharedMemoryPage({ params }: { params: Promise<{ token: string }> }) {
  const { t, locale } = useTranslation()
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [memory, setMemory] = useState<{
    media_url: string
    title: string | null
    caption: string | null
    memory_date: string
    media_type: string
  } | null>(null)

  useEffect(() => {
    void params.then((p) => setToken(p.token))
  }, [params])

  useEffect(() => {
    if (!token) return
    setLoading(true)
    void fetch(`/api/memories/share/${token}`)
      .then(async (r) => {
        const json = await r.json()
        if (!r.ok) throw new Error(json.error || 'Not found')
        setMemory(json.memory)
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load')
      })
      .finally(() => setLoading(false))
  }, [token])

  const download = async () => {
    if (!memory || !token) return
    const res = await fetch(memory.media_url)
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = memory.title || `memory-${memory.memory_date}`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    )
  }

  if (error || !memory) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-background px-4 text-center">
        <p className="text-lg font-semibold text-foreground">{t('memories.shareNotFound')}</p>
        <p className="text-sm text-muted-foreground mt-2">{error || t('memories.shareExpired')}</p>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <header className="border-b border-border/60 px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">
            {memory.title || t('memories.sharedMemory')}
          </p>
          <p className="text-xs text-muted-foreground">
            {new Date(memory.memory_date).toLocaleDateString(locale, {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-2 shrink-0" onClick={() => void download()}>
          <Download className="h-4 w-4" />
          {t('memories.download')}
        </Button>
      </header>
      <main className="flex-1 flex items-center justify-center p-4 bg-secondary/20">
        {memory.media_type === 'photo' ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={memory.media_url}
            alt={memory.title || ''}
            className="max-h-[80dvh] max-w-full object-contain rounded-xl shadow-lg"
          />
        ) : memory.media_type === 'video' ? (
          <video src={memory.media_url} controls playsInline className="max-h-[80dvh] max-w-full rounded-xl" />
        ) : (
          <audio controls src={memory.media_url} className="w-full max-w-md" />
        )}
      </main>
      {memory.caption && (
        <footer className="border-t border-border/60 px-4 py-3 text-sm text-muted-foreground">
          {memory.caption}
        </footer>
      )}
    </div>
  )
}
