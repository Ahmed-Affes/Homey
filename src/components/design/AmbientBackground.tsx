'use client'

import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'

type Node = { x: number; y: number; vx: number; vy: number; r: number }

const COUNT = 28
const LINK_DIST = 110
const MOUSE_RADIUS = 120

/** Gradient blobs + subtle mouse-reactive particle mesh */
export function AmbientBackground({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { resolvedTheme } = useTheme()
  const mouse = useRef({ x: -9999, y: -9999, active: false })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let nodes: Node[] = []
    const isDark = resolvedTheme === 'dark'

    const palette = isDark
      ? { node: 'rgba(165,180,252,0.55)', line: 'rgba(129,140,248,0.18)', glow: 'rgba(99,102,241,0.12)' }
      : { node: 'rgba(99,102,241,0.35)', line: 'rgba(99,102,241,0.12)', glow: 'rgba(99,102,241,0.08)' }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(window.innerWidth * dpr)
      canvas.height = Math.floor(window.innerHeight * dpr)
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (nodes.length === 0) {
        nodes = Array.from({ length: COUNT }, () => ({
          x: Math.random() * window.innerWidth,
          y: Math.random() * window.innerHeight,
          vx: (Math.random() - 0.5) * 0.18,
          vy: (Math.random() - 0.5) * 0.18,
          r: Math.random() * 0.8 + 0.6,
        }))
      }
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
            const force = ((MOUSE_RADIUS - dist) / MOUSE_RADIUS) * 0.6
            n.x += (dx / dist) * force
            n.y += (dy / dist) * force
          }
        }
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
          ctx.globalAlpha = t * 0.7
          ctx.lineWidth = 0.6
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
        ctx.arc(n.x, n.y, n.r * 3, 0, Math.PI * 2)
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
      <div className="absolute inset-0 ambient-glow-bg opacity-80 dark:opacity-95" />
      <div className="ambient-blob ambient-blob-1" />
      <div className="ambient-blob ambient-blob-2" />
      <div className="ambient-blob ambient-blob-3" />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-60 dark:opacity-50" />
    </div>
  )
}
