'use client'

import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'

type Node = {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  phase: number
  speed: number
  layer: number
}

type Dust = {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  alpha: number
}

function particleCount(w: number, h: number) {
  const area = w * h
  return Math.min(96, Math.max(52, Math.floor(area / 14_000)))
}

function dustCount(w: number, h: number) {
  const area = w * h
  return Math.min(48, Math.max(24, Math.floor(area / 28_000)))
}

/** Gradient blobs + rich particle mesh — visible in light mode, calm & non-distracting */
export function AmbientBackground({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { resolvedTheme } = useTheme()
  const mouse = useRef({ x: -9999, y: -9999, active: false })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let nodes: Node[] = []
    let dust: Dust[] = []
    let tick = 0
    const isDark = resolvedTheme === 'dark'

    const palette = isDark
      ? {
          node: 'rgba(196, 181, 253, 0.7)',
          nodeCore: 'rgba(224, 231, 255, 0.9)',
          line: 'rgba(129, 140, 248, 0.22)',
          glow: 'rgba(99, 102, 241, 0.14)',
          dust: 'rgba(167, 139, 250, 0.35)',
          cursor: 'rgba(165, 180, 252, 0.12)',
        }
      : {
          node: 'rgba(67, 56, 202, 0.82)',
          nodeCore: 'rgba(79, 70, 229, 0.95)',
          line: 'rgba(99, 102, 241, 0.38)',
          glow: 'rgba(129, 140, 248, 0.32)',
          dust: 'rgba(139, 92, 246, 0.45)',
          cursor: 'rgba(99, 102, 241, 0.15)',
        }

    const LINK_DIST = isDark ? 130 : 145
    const MOUSE_RADIUS = 140

    const spawnNodes = (w: number, h: number) => {
      const count = particleCount(w, h)
      nodes = Array.from({ length: count }, () => {
        const layer = Math.random() < 0.35 ? 0 : 1
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * (layer ? 0.22 : 0.12),
          vy: (Math.random() - 0.5) * (layer ? 0.22 : 0.12),
          r: layer ? Math.random() * 1.1 + 0.9 : Math.random() * 0.7 + 0.45,
          phase: Math.random() * Math.PI * 2,
          speed: 0.008 + Math.random() * 0.012,
          layer,
        }
      })
      const dCount = dustCount(w, h)
      dust = Array.from({ length: dCount }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.08,
        vy: (Math.random() - 0.5) * 0.08,
        r: Math.random() * 1.2 + 0.4,
        alpha: 0.15 + Math.random() * 0.35,
      }))
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(window.innerWidth * dpr)
      canvas.height = Math.floor(window.innerHeight * dpr)
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      spawnNodes(window.innerWidth, window.innerHeight)
    }

    const onMove = (e: MouseEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY, active: true }
    }
    const onLeave = () => {
      mouse.current.active = false
    }

    const draw = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      ctx.clearRect(0, 0, w, h)
      tick++

      if (!reducedMotion) {
        for (const d of dust) {
          d.x += d.vx
          d.y += d.vy
          if (d.x < -10) d.x = w + 10
          if (d.x > w + 10) d.x = -10
          if (d.y < -10) d.y = h + 10
          if (d.y > h + 10) d.y = -10
          const twinkle = 0.55 + 0.45 * Math.sin(tick * 0.02 + d.x * 0.01)
          ctx.globalAlpha = d.alpha * twinkle
          ctx.fillStyle = palette.dust
          ctx.beginPath()
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      if (!reducedMotion) {
        for (const n of nodes) {
          n.x += n.vx
          n.y += n.vy
          if (n.x < 0 || n.x > w) n.vx *= -1
          if (n.y < 0 || n.y > h) n.vy *= -1
          if (mouse.current.active) {
            const dx = n.x - mouse.current.x
            const dy = n.y - mouse.current.y
            const dist = Math.hypot(dx, dy)
            if (dist < MOUSE_RADIUS && dist > 0) {
              const force = ((MOUSE_RADIUS - dist) / MOUSE_RADIUS) * 0.45
              n.x += (dx / dist) * force
              n.y += (dy / dist) * force
            }
          }
        }
      }

      if (mouse.current.active && !reducedMotion) {
        ctx.globalAlpha = 1
        const g = ctx.createRadialGradient(
          mouse.current.x, mouse.current.y, 0,
          mouse.current.x, mouse.current.y, MOUSE_RADIUS * 1.2
        )
        g.addColorStop(0, palette.cursor)
        g.addColorStop(1, 'transparent')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(mouse.current.x, mouse.current.y, MOUSE_RADIUS * 1.2, 0, Math.PI * 2)
        ctx.fill()
      }

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i]
          const b = nodes[j]
          const dx = b.x - a.x
          const dy = b.y - a.y
          const dist = Math.hypot(dx, dy)
          if (dist >= LINK_DIST) continue
          const t = 1 - dist / LINK_DIST
          ctx.strokeStyle = palette.line
          ctx.globalAlpha = t * (isDark ? 0.65 : 0.85)
          ctx.lineWidth = a.layer && b.layer ? 0.75 : 0.5
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
        }
      }

      ctx.globalAlpha = 1
      for (const n of nodes) {
        const pulse = reducedMotion ? 1 : 0.75 + 0.25 * Math.sin(tick * n.speed + n.phase)
        const glowR = n.r * (n.layer ? 4.5 : 3.2) * pulse

        ctx.globalAlpha = (n.layer ? 0.9 : 0.65) * pulse
        ctx.fillStyle = palette.glow
        ctx.beginPath()
        ctx.arc(n.x, n.y, glowR, 0, Math.PI * 2)
        ctx.fill()

        ctx.globalAlpha = (n.layer ? 1 : 0.8) * pulse
        ctx.fillStyle = palette.node
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = palette.nodeCore
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.r * 0.35, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.globalAlpha = 1
      raf = requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseleave', onLeave)
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseleave', onLeave)
    }
  }, [resolvedTheme])

  return (
    <div aria-hidden className={cn('fixed inset-0 pointer-events-none z-0 overflow-hidden', className)}>
      <div className="absolute inset-0 ambient-glow-bg" />
      <div className="ambient-blob ambient-blob-1" />
      <div className="ambient-blob ambient-blob-2" />
      <div className="ambient-blob ambient-blob-3" />
      <div className="ambient-blob ambient-blob-4" />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full opacity-95 dark:opacity-75"
      />
      <div className="absolute inset-0 ambient-vignette" />
    </div>
  )
}
