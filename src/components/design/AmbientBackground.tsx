'use client'

import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'

type Node = { x: number; y: number; vx: number; vy: number; r: number }

const LINK_DIST = 115

function particleCount(w: number, h: number) {
  return Math.min(38, Math.max(28, Math.floor((w * h) / 22_000)))
}

/** Particle mesh only — no blobs, gradients, glow, or mouse effects */
export function AmbientBackground({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let nodes: Node[] = []
    const isDark = resolvedTheme === 'dark'

    const palette = isDark
      ? { node: 'rgba(165, 180, 252, 0.5)', line: 'rgba(129, 140, 248, 0.16)' }
      : { node: 'rgba(79, 70, 229, 0.58)', line: 'rgba(99, 102, 241, 0.22)' }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = particleCount(w, h)
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.14,
        vy: (Math.random() - 0.5) * 0.14,
        r: Math.random() * 0.6 + 0.5,
      }))
    }

    const draw = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      ctx.clearRect(0, 0, w, h)

      if (!reducedMotion) {
        for (const n of nodes) {
          n.x += n.vx
          n.y += n.vy
          if (n.x < 0 || n.x > w) n.vx *= -1
          if (n.y < 0 || n.y > h) n.vy *= -1
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i]
          const b = nodes[j]
          const dist = Math.hypot(b.x - a.x, b.y - a.y)
          if (dist >= LINK_DIST) continue
          const t = 1 - dist / LINK_DIST
          ctx.strokeStyle = palette.line
          ctx.globalAlpha = t * (isDark ? 0.55 : 0.65)
          ctx.lineWidth = 0.5
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
        }
      }

      ctx.globalAlpha = 1
      for (const n of nodes) {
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
  }, [resolvedTheme])

  return (
    <div aria-hidden className={cn('fixed inset-0 pointer-events-none z-0 overflow-hidden', className)}>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full opacity-[0.55] dark:opacity-[0.38]"
      />
    </div>
  )
}
