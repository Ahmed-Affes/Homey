'use client'

import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'

type Node = {
  x: number
  y: number
  vx: number
  vy: number
  r: number
}

const COUNT = 42
const LINK_DIST = 150
const MOUSE_RADIUS = 160

export function ParticleBackground({ className }: { className?: string }) {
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
      ? {
          node: 'rgba(199, 210, 254, 0.95)',
          nodeGlow: 'rgba(129, 140, 248, 0.35)',
          line: 'rgba(165, 180, 252, 0.35)',
          lineFade: 'rgba(99, 102, 241, 0.08)',
        }
      : {
          node: 'rgba(79, 70, 229, 0.85)',
          nodeGlow: 'rgba(99, 102, 241, 0.25)',
          line: 'rgba(99, 102, 241, 0.28)',
          lineFade: 'rgba(99, 102, 241, 0.06)',
        }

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
          vx: (Math.random() - 0.5) * 0.28,
          vy: (Math.random() - 0.5) * 0.28,
          r: Math.random() * 1.2 + 2.2,
        }))
      }
    }

    const drawNode = (x: number, y: number, r: number, alpha = 1) => {
      ctx.globalAlpha = alpha
      ctx.fillStyle = palette.nodeGlow
      ctx.beginPath()
      ctx.arc(x, y, r * 2.8, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = palette.node
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 1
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
            const force = (MOUSE_RADIUS - dist) / MOUSE_RADIUS
            n.x += (dx / dist) * force * 1.4
            n.y += (dy / dist) * force * 1.4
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
          const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y)
          grad.addColorStop(0, palette.line)
          grad.addColorStop(0.5, palette.lineFade)
          grad.addColorStop(1, palette.line)

          ctx.strokeStyle = grad
          ctx.globalAlpha = t * 0.9
          ctx.lineWidth = 1 + t * 0.8
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()

          drawNode(a.x, a.y, a.r * (0.85 + t * 0.35), t)
          drawNode(b.x, b.y, b.r * (0.85 + t * 0.35), t)
        }
      }

      ctx.globalAlpha = 1
      for (const n of nodes) {
        drawNode(n.x, n.y, n.r, 0.55)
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
    <canvas
      ref={canvasRef}
      aria-hidden
      className={className ?? 'fixed inset-0 pointer-events-none z-0 opacity-90 dark:opacity-100'}
    />
  )
}
