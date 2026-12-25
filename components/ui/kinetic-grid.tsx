"use client"

import { useEffect, useRef, type ReactNode } from "react"
import { cn } from "@/lib/utils"

type Point = { x: number; y: number }
type Ripple = Point & { born: number; radius: number; opacity: number }
type RGB = [number, number, number]
type Mode = "default" | "monochrome" | "purple" | "graphite"
type Palette = { base: RGB; active: RGB; ripple: RGB }

const palettes: Record<Exclude<Mode, "default">, Palette> = {
  purple: { base: [185, 143, 255], active: [176, 103, 255], ripple: [207, 165, 255] },
  graphite: { base: [255, 255, 255], active: [74, 158, 255], ripple: [100, 180, 255] },
  monochrome: { base: [255, 255, 255], active: [255, 255, 255], ripple: [255, 255, 255] }
}
const CELL_SIZE = 55, INFLUENCE_RADIUS = 260, MAX_WARP = 24, DOT_SPACING = 28
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)

function warped(x: number, y: number, pin: number, mouse: Point, waves: Ripple[]) {
  const dx = x - mouse.x, dy = y - mouse.y
  const distance = Math.sqrt(dx * dx + dy * dy)
  const falloff = Math.max(0, 1 - distance / INFLUENCE_RADIUS)
  const warp = distance < 2.6 ? 0 : falloff ** 2 * MAX_WARP * pin / Math.max(distance, 60)
  let px = x - dx * warp, py = y - dy * warp
  for (const wave of waves) {
    const rx = x - wave.x, ry = y - wave.y
    const d = Math.sqrt(rx * rx + ry * ry)
    const diff = d - wave.radius
    if (!d || Math.abs(diff) >= 55) continue
    const strength = (1 - Math.abs(diff) / 55) * wave.opacity * 18 * pin * Math.sign(diff) / d
    px -= rx * strength
    py -= ry * strength
  }
  return { x: px, y: py, proximity: falloff * pin }
}

function paint(ctx: CanvasRenderingContext2D, w: number, h: number, palette: Palette,
               mouse: Point, waves: Ripple[]) {
  const { base, active, ripple } = palette
  const color = (t: number, node = false) => {
    const alpha = node ? lerp(.2, 1, t) : lerp(.13, .9, t)
    const rgb = t ? base.map((v, i) => Math.round(lerp(v, active[i], t))) : base
    return `rgba(${rgb},${alpha})`
  }
  // The site's CSS supplies the theme background and poster lighting.
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = `rgba(${base},.05)`
  ctx.beginPath()
  for (let x = DOT_SPACING / 2; x < w; x += DOT_SPACING) {
    for (let y = DOT_SPACING / 2; y < h; y += DOT_SPACING) {
      ctx.moveTo(x + .7, y)
      ctx.arc(x, y, .7, 0, Math.PI * 2)
    }
  }
  ctx.fill()

  const cols = Math.max(2, Math.ceil(w / CELL_SIZE))
  const rows = Math.max(2, Math.ceil(h / CELL_SIZE))
  const points: ReturnType<typeof warped>[] = []
  type Vertex = ReturnType<typeof warped>
  function segment(a: Vertex, b: Vertex) {
    const t = smooth((a.proximity + b.proximity) / 2)
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.strokeStyle = color(t)
    ctx.lineWidth = lerp(.8, 1.5, t)
    ctx.stroke()
  }
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= cols; col++) {
      const pinX = Math.min(col / 1.5, (cols - col) / 1.5, 1)
      const pinY = Math.min(row / 1.5, (rows - row) / 1.5, 1)
      const p = warped(col * w / cols, row * h / rows, (pinX * pinY) ** 2, mouse, waves)
      if (col) segment(points[points.length - 1], p)
      if (row) segment(points[points.length - cols - 1], p)
      points.push(p)
    }
  }
  for (const { x, y, proximity } of points) {
    const t = smooth(proximity)
    const radius = lerp(1.8, 3.2, t)
    if (t > .3) {
      const glow = radius + 6 * (t - .3) / .7
      const gradient = ctx.createRadialGradient(x, y, radius / 2, x, y, glow)
      gradient.addColorStop(0, `rgba(${active},${t * .3})`)
      gradient.addColorStop(1, `rgba(${active},0)`)
      ctx.fillStyle = gradient
      ctx.fillRect(x - glow, y - glow, glow * 2, glow * 2)
    }
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fillStyle = color(t, true)
    ctx.fill()
  }
  for (const wave of waves) {
    ctx.beginPath()
    ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(${ripple},${wave.opacity * .28})`
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
}

export default function KineticGrid({ children, className, globalColor = "default" }: {
  children?: ReactNode
  className?: string
  globalColor?: Mode
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const reduced = matchMedia("(prefers-reduced-motion: reduce)")
    const root = document.documentElement
    const outside = { x: -9999, y: -9999 }
    let mouse = outside, target = outside
    let waves: Ripple[] = []
    let frame = 0, w = 0, h = 0

    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    function draw(now: number) {
      frame = 0
      const moving = Math.abs(mouse.x - target.x) + Math.abs(mouse.y - target.y) > .25
      mouse = moving ? { x: lerp(mouse.x, target.x, .08), y: lerp(mouse.y, target.y, .08) } : target
      waves = waves.filter(wave => {
        const age = Math.max(0, now - wave.born) / 1000
        wave.radius = age * 400
        wave.opacity = 1 - age * 1.2
        return wave.opacity > 0
      })
      const theme = root.dataset.theme === "graphite" ? "graphite" : "purple"
      paint(ctx!, w, h, palettes[globalColor === "default" ? theme : globalColor], mouse, waves)
      if (moving || waves.length) schedule()
    }
    function resize() {
      w = window.innerWidth
      h = window.innerHeight
      const scale = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
      ctx!.setTransform(scale, 0, 0, scale, 0, 0)
      schedule()
    }
    function move(e: PointerEvent) {
      if (reduced.matches || e.pointerType === "touch") return
      target = { x: e.clientX, y: e.clientY }
      if (mouse === outside) mouse = target
      schedule()
    }
    function click(e: MouseEvent) {
      if (reduced.matches || !e.detail) return
      waves.push({ x: e.clientX, y: e.clientY, born: performance.now(), radius: 0, opacity: 1 })
      schedule()
    }
    function reset() {
      mouse = target = outside
      waves = []
      schedule()
    }
    const observer = new MutationObserver(schedule)
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] })
    const events = new AbortController()
    const options = { signal: events.signal, capture: true }
    window.addEventListener("resize", resize, options)
    window.addEventListener("pointermove", move, options)
    window.addEventListener("click", click, options)
    window.addEventListener("blur", reset, { signal: events.signal })
    root.addEventListener("pointerleave", reset, { signal: events.signal })
    reduced.addEventListener("change", reset, options)
    resize()
    return () => {
      events.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [globalColor])

  return (
    <div className={cn("relative w-full min-h-screen overflow-hidden", className)}>
      <canvas ref={ref} aria-hidden="true" className="fixed inset-[0px] w-full h-full pointer-events-none" />
      {children && <div className="relative z-10 w-full h-full">{children}</div>}
    </div>
  )
}
