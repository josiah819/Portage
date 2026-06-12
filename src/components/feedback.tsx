import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Info, RotateCcw, X } from 'lucide-react'
import { useUI } from '@/store/ui'

// ─── Toasts ───────────────────────────────────────────────────────────────────

export function Toasts() {
  const toasts = useUI((s) => s.toasts)
  const dismiss = useUI((s) => s.dismissToast)
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[88px] z-[90] flex flex-col items-center gap-2 px-4 md:bottom-6"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ type: 'spring', bounce: 0.32, duration: 0.5 }}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-line bg-surface py-3 pl-4 pr-2 shadow-pop"
          >
            {t.kind === 'success' && <CheckCircle2 size={19} className="shrink-0 text-pine" />}
            {t.kind === 'info' && <Info size={19} className="shrink-0 text-lake" />}
            {t.kind === 'danger' && <AlertTriangle size={19} className="shrink-0 text-danger" />}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-bold text-ink">{t.title}</div>
              {t.detail && <div className="truncate text-xs font-medium text-dim">{t.detail}</div>}
            </div>
            {t.undo && (
              <button
                onClick={() => {
                  t.undo?.()
                  dismiss(t.id)
                }}
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-sunken px-2.5 text-[12.5px] font-bold text-ink transition-colors hover:bg-line/70"
              >
                <RotateCcw size={13} strokeWidth={2.6} />
                Undo
              </button>
            )}
            <button
              onClick={() => dismiss(t.id)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-faint transition-colors hover:bg-sunken hover:text-dim"
              aria-label="Dismiss"
            >
              <X size={15} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

// ─── Confetti (pine needles & embers) ────────────────────────────────────────

const COLORS = ['#1E5B45', '#C75B26', '#B28426', '#357490', '#5CA883', '#E27E49', '#D4AD5C']

export function Confetti() {
  const tick = useUI((s) => s.confettiTick)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef(0)

  useEffect(() => {
    if (tick === 0) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = window.innerWidth * dpr
    canvas.height = window.innerHeight * dpr
    ctx.scale(dpr, dpr)

    interface P { x: number; y: number; vx: number; vy: number; w: number; h: number; rot: number; vr: number; color: string; shape: 'rect' | 'needle' }
    const parts: P[] = []
    const W = window.innerWidth
    for (let i = 0; i < 110; i++) {
      const fromLeft = i % 2 === 0
      parts.push({
        x: fromLeft ? -10 : W + 10,
        y: window.innerHeight * (0.25 + Math.random() * 0.3),
        vx: (fromLeft ? 1 : -1) * (4 + Math.random() * 7),
        vy: -(6 + Math.random() * 7),
        w: 4 + Math.random() * 5,
        h: 8 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: COLORS[i % COLORS.length],
        shape: Math.random() > 0.5 ? 'needle' : 'rect',
      })
    }
    const t0 = performance.now()
    const frame = (t: number) => {
      const elapsed = t - t0
      ctx.clearRect(0, 0, W, window.innerHeight)
      let alive = false
      for (const p of parts) {
        p.vy += 0.22
        p.vx *= 0.985
        p.x += p.vx
        p.y += p.vy
        p.rot += p.vr
        if (p.y < window.innerHeight + 30) alive = true
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.globalAlpha = Math.max(0, 1 - elapsed / 2400)
        ctx.fillStyle = p.color
        if (p.shape === 'needle') {
          ctx.beginPath()
          ctx.ellipse(0, 0, p.w * 0.32, p.h * 0.62, 0, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
        }
        ctx.restore()
      }
      if (alive && elapsed < 2600) rafRef.current = requestAnimationFrame(frame)
      else ctx.clearRect(0, 0, W, window.innerHeight)
    }
    rafRef.current = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(rafRef.current)
  }, [tick])

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-[95]" aria-hidden />
}
