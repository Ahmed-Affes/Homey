'use client'

import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'

type Node = { x: number; y: number; vx: number; vy: number; r: number }

const COUNT = 18
const LINK_DIST = 100

type AmbientVariant = 'minimal' | 'soft'

/** Soft gradient backdrop — particles only on marketing/auth (`soft`), never in the app shell */
export function AmbientBackground({
  className,
  variant = 'minimal',
}: {
  className?: string
  variant?: AmbientVariant
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    if (variant !== 'soft') return

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return

    let raf = 0
    let nodes: Node[] = []
    const isDark = resolvedTheme === 'dark'

    const palette = isDark
      ? { node: 'rgba(165,180,252,0.35)', line: 'rgba(129,140,248,0.1)', glow: 'rgba(99,102,241,0.06)' }
      : { node: 'rgba(99,102,241,0.42)', line: 'rgba(99,102,241,0.14)', glow: 'rgba(129,140,248,0.1)' }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(window.innerWidth * dpr)
      canvas.height = Math.floor(window.innerHeight * dpr)
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      nodes = Array.from({ length: COUNT }, () => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.06,
        vy: (Math.random() - 0.5) * 0.06,
        r: Math.random() * 0.5 + 0.4,
      }))
    }

    const draw = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      ctx.clearRect(0, 0, w, h)

      for (const n of nodes) {
        n.x += n.vx
        n.y += n.vy
        if (n.x < 0 || n.x > w) n.vx *= -1
        if (n.y < 0 || n.y > h) n.vy *= -1
      }

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i]
          const b = nodes[j]
          const dist = Math.hypot(b.x - a.x, b.y - a.y)
          if (dist >= LINK_DIST) continue
          const t = 1 - dist / LINK_DIST
          ctx.strokeStyle = palette.line
          ctx.globalAlpha = t * 0.45
          ctx.lineWidth = 0.4
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
        }
      }

      ctx.globalAlpha = 1
      for (const n of nodes) {
        ctx.fillStyle = palette.glow
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.r * 2, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = palette.node
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
        ctx.fill()
      }

      raf = requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [resolvedTheme, variant])

  return (
    <div aria-hidden className={cn('fixed inset-0 pointer-events-none z-0 overflow-hidden', className)}>
      <div className="absolute inset-0 ambient-glow-bg" />
      <div className="ambient-blob ambient-blob-1" />
      <div className="ambient-blob ambient-blob-2" />
      {variant === 'soft' && (
        <>
          <div className="ambient-blob ambient-blob-3" />
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full opacity-[0.35] dark:opacity-[0.22]"
          />
        </>
      )}
    </div>
  )
}
