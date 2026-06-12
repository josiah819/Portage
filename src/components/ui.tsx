import {
  ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState,
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, X } from 'lucide-react'
import { cn, initials } from '@/lib/utils'
import type { Person } from '@/types'
import { useUI } from '@/store/ui'

// ─── Hooks ────────────────────────────────────────────────────────────────────

export function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const fn = (e: MediaQueryListEvent) => setMobile(e.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])
  return mobile
}

export function useResolvedDark(): boolean {
  const theme = useUI((s) => s.theme)
  const [sysDark, setSysDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const fn = (e: MediaQueryListEvent) => setSysDark(e.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])
  return theme === 'dark' || (theme === 'auto' && sysDark)
}

let scrollLocks = 0
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    scrollLocks++
    document.body.style.overflow = 'hidden'
    return () => {
      scrollLocks--
      if (scrollLocks <= 0) document.body.style.overflow = ''
    }
  }, [active])
}

export function useEsc(active: boolean, onEsc: () => void) {
  useEffect(() => {
    if (!active) return
    const fn = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onEsc()
      }
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [active, onEsc])
}

// ─── Buttons ──────────────────────────────────────────────────────────────────

type BtnVariant = 'primary' | 'soft' | 'ghost' | 'outline' | 'danger' | 'ember'

export function Btn({
  variant = 'soft',
  size = 'md',
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant
  size?: 'sm' | 'md' | 'lg'
}) {
  const variants: Record<BtnVariant, string> = {
    primary: 'bg-pine text-white hover:bg-pine-deep dark:text-bg shadow-card',
    ember: 'bg-ember text-white hover:brightness-95 dark:text-bg shadow-card',
    soft: 'bg-sunken text-ink hover:bg-line/70',
    ghost: 'text-dim hover:bg-sunken hover:text-ink',
    outline: 'border border-line bg-surface text-ink hover:border-faint shadow-card',
    danger: 'bg-danger/10 text-danger hover:bg-danger/20',
  }
  const sizes = {
    sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
    md: 'h-[38px] px-4 text-sm gap-2 rounded-xl',
    lg: 'h-11 px-5 text-[15px] gap-2 rounded-xl',
  }
  return (
    <button
      type="button"
      className={cn(
        'inline-flex select-none items-center justify-center font-semibold transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function IconBtn({
  label,
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-dim transition-all duration-150 hover:bg-sunken hover:text-ink active:scale-95',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

// ─── Chips & avatars ──────────────────────────────────────────────────────────

export function Chip({
  active,
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-all duration-150 active:scale-95',
        active
          ? 'border-pine/70 bg-pine/10 text-pine'
          : 'border-line bg-surface text-dim hover:border-faint hover:text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Avatar({ person, size = 28, className }: { person: Person; size?: number; className?: string }) {
  return (
    <span
      className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold text-white ring-2 ring-surface', className)}
      style={{ width: size, height: size, backgroundColor: person.color, fontSize: size * 0.38 }}
      title={person.name}
    >
      {initials(person.name)}
    </span>
  )
}

export function AvatarStack({ people, size = 24, max = 3 }: { people: Person[]; size?: number; max?: number }) {
  if (people.length === 0) return null
  const shown = people.slice(0, max)
  const extra = people.length - shown.length
  return (
    <span className="inline-flex items-center -space-x-1.5">
      {shown.map((p) => (
        <Avatar key={p.id} person={p} size={size} />
      ))}
      {extra > 0 && (
        <span
          className="inline-flex items-center justify-center rounded-full bg-sunken font-bold text-dim ring-2 ring-surface"
          style={{ width: size, height: size, fontSize: size * 0.36 }}
        >
          +{extra}
        </span>
      )}
    </span>
  )
}

// ─── Progress ─────────────────────────────────────────────────────────────────

export function ProgressRing({
  value,
  size = 56,
  stroke = 5,
  ticks = false,
  className,
  trackClass = 'stroke-line',
  barClass = 'stroke-pine',
}: {
  value: number
  size?: number
  stroke?: number
  ticks?: boolean
  className?: string
  trackClass?: string
  barClass?: string
}) {
  const r = (size - stroke) / 2 - (ticks ? 4 : 0)
  const c = 2 * Math.PI * r
  const tickEls = []
  if (ticks) {
    const tr = size / 2 - 1.5
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 - Math.PI / 2
      const len = i % 6 === 0 ? 4.5 : 2.5
      tickEls.push(
        <line
          key={i}
          x1={size / 2 + Math.cos(a) * (tr - len)}
          y1={size / 2 + Math.sin(a) * (tr - len)}
          x2={size / 2 + Math.cos(a) * tr}
          y2={size / 2 + Math.sin(a) * tr}
          className="stroke-line"
          strokeWidth="1.4"
        />,
      )
    }
  }
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className} role="img" aria-label={`${value}% complete`}>
      {tickEls}
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={trackClass} opacity={0.6} />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        className={barClass}
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c - (c * Math.min(100, Math.max(0, value))) / 100 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  )
}

export function MiniBar({ value, colorClass = 'bg-pine', className }: { value: number; colorClass?: string; className?: string }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-sunken', className)}>
      <motion.div
        className={cn('h-full rounded-full', colorClass)}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  )
}

/** Animated counter — eases toward the target value. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const [display, setDisplay] = useState(0)
  const fromRef = useRef(0)
  useEffect(() => {
    const from = fromRef.current
    const to = value
    if (from === to) return
    const t0 = performance.now()
    const dur = 850
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur)
      const eased = 1 - Math.pow(1 - p, 3)
      setDisplay(Math.round(from + (to - from) * eased))
      if (p < 1) raf = requestAnimationFrame(step)
      else fromRef.current = to
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <span className={cn('tabular', className)}>{display}</span>
}

// ─── Animated done-toggle ─────────────────────────────────────────────────────

export function CheckCircle({
  done,
  onToggle,
  size = 22,
  className,
}: {
  done: boolean
  onToggle: () => void
  size?: number
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={done ? 'Mark not done' : 'Mark done'}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      className={cn(
        'group/check inline-flex shrink-0 items-center justify-center rounded-full transition-transform active:scale-90',
        className,
      )}
      style={{ width: size + 8, height: size + 8 }}
    >
      <motion.span
        animate={done ? { scale: [1, 1.25, 1] } : { scale: 1 }}
        transition={{ duration: 0.32 }}
        className={cn(
          'inline-flex items-center justify-center rounded-full border-2 transition-colors duration-200',
          done ? 'border-pine bg-pine' : 'border-faint/70 bg-transparent group-hover/check:border-pine',
        )}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" style={{ width: size * 0.62, height: size * 0.62 }}>
          <motion.path
            d="M5 12.5 L 10 17.5 L 19 7"
            className={done ? 'stroke-white dark:stroke-bg' : 'stroke-faint/0 group-hover/check:stroke-faint/60'}
            initial={false}
            animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : undefined }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          />
        </svg>
      </motion.span>
    </button>
  )
}

// ─── Floating menu (clip-proof: fixed positioning via portal) ─────────────────

export function Menu({
  trigger,
  children,
  align = 'start',
  width = 232,
  open: controlledOpen,
  onOpenChange,
  block,
}: {
  trigger: ReactNode
  children: ReactNode | ((close: () => void) => ReactNode)
  align?: 'start' | 'end'
  width?: number
  open?: boolean
  onOpenChange?: (v: boolean) => void
  block?: boolean
}) {
  const [unOpen, setUnOpen] = useState(false)
  const open = controlledOpen ?? unOpen
  const setOpen = useCallback(
    (v: boolean) => {
      setUnOpen(v)
      onOpenChange?.(v)
    },
    [onOpenChange],
  )
  const triggerRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false })

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return
    const r = triggerRef.current.getBoundingClientRect()
    const panelH = Math.min(360, panelRef.current?.offsetHeight ?? 280)
    const up = r.bottom + panelH + 12 > window.innerHeight && r.top > panelH + 12
    let left = align === 'end' ? r.right - width : r.left
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8))
    setPos({ top: up ? r.top - 6 : r.bottom + 6, left, up })
  }, [open, align, width])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (panelRef.current?.contains(e.target as Node)) return
      if (triggerRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    const onScroll = (e: Event) => {
      if (panelRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [open, setOpen])

  useEsc(open, () => setOpen(false))

  return (
    <>
      <div ref={triggerRef} className={block ? 'block w-full' : 'inline-flex'} onClick={() => setOpen(!open)}>
        {trigger}
      </div>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={panelRef}
              initial={{ opacity: 0, scale: 0.96, y: pos.up ? 5 : -5 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: pos.up ? 4 : -4 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="fixed z-[80] max-h-[360px] overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-pop"
              style={{
                width,
                left: pos.left,
                top: pos.up ? undefined : pos.top,
                bottom: pos.up ? window.innerHeight - pos.top : undefined,
                transformOrigin: pos.up ? 'bottom left' : 'top left',
              }}
            >
              {typeof children === 'function' ? children(() => setOpen(false)) : children}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}

export function MenuItem({
  selected,
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium text-ink transition-colors hover:bg-sunken',
        selected && 'bg-pine/10 text-pine',
        className,
      )}
      {...rest}
    >
      {children}
      {selected && <Check size={15} className="ml-auto shrink-0 text-pine" />}
    </button>
  )
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-2.5 pb-1 pt-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-faint">{children}</div>
}

/** Styled trigger that looks like a select input. */
export function SelectTrigger({ children, className, placeholder }: { children?: ReactNode; className?: string; placeholder?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-[38px] w-full cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:border-faint',
        className,
      )}
    >
      <span className={cn('flex-1 truncate text-left', !children && 'text-faint')}>{children || placeholder}</span>
      <ChevronDown size={15} className="shrink-0 text-faint" />
    </span>
  )
}

// ─── Modal (centered on desktop, bottom sheet on mobile) ─────────────────────

export function Modal({
  open,
  onClose,
  children,
  width = 560,
  noPad,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
  width?: number
  noPad?: boolean
}) {
  useScrollLock(open)
  useEsc(open, onClose)
  const isMobile = useIsMobile()
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6">
          <motion.div
            className="absolute inset-0 bg-ink/35 backdrop-blur-[3px] dark:bg-black/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.95, y: 14 }}
            animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'relative flex max-h-[92dvh] w-full flex-col overflow-hidden bg-surface shadow-pop',
              'rounded-t-2xl md:rounded-2xl md:border md:border-line',
              !noPad && 'p-5 md:p-6',
            )}
            style={{ maxWidth: isMobile ? undefined : width }}
          >
            {isMobile && <div className="absolute left-1/2 top-2 h-1 w-9 -translate-x-1/2 rounded-full bg-line" />}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function ModalTitle({ children, onClose, kicker }: { children: ReactNode; onClose?: () => void; kicker?: string }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div>
        {kicker && <div className="fieldnote mb-1">{kicker}</div>}
        <h2 className="font-display text-xl font-semibold tracking-tight text-ink">{children}</h2>
      </div>
      {onClose && (
        <IconBtn label="Close" onClick={onClose} className="-mr-1.5 -mt-1">
          <X size={18} />
        </IconBtn>
      )}
    </div>
  )
}

// ─── Form bits ────────────────────────────────────────────────────────────────

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="fieldnote mb-1.5 block">{label}</span>
      {children}
    </label>
  )
}

export function TextInput({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-[38px] w-full rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink placeholder:text-faint focus:border-pine/60 focus:outline-none focus:ring-2 focus:ring-pine/20 transition-shadow',
        className,
      )}
      {...rest}
    />
  )
}

export function TextArea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const resize = () => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(280, el.scrollHeight)}px`
  }
  useEffect(resize, [rest.value])
  return (
    <textarea
      ref={ref}
      rows={2}
      className={cn(
        'w-full resize-none rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-medium leading-relaxed text-ink placeholder:text-faint focus:border-pine/60 focus:outline-none focus:ring-2 focus:ring-pine/20 transition-shadow',
        className,
      )}
      onInput={resize}
      {...rest}
    />
  )
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: ReactNode; title?: string }[]
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={cn('inline-flex rounded-xl bg-sunken p-1', className)}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          title={o.title}
          onClick={() => onChange(o.value)}
          className={cn(
            'relative flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold transition-colors',
            value === o.value ? 'text-ink' : 'text-dim hover:text-ink',
          )}
        >
          {value === o.value && (
            <motion.span
              layoutId={undefined}
              className="absolute inset-0 rounded-lg bg-surface shadow-card"
              transition={{ duration: 0.2 }}
            />
          )}
          <span className="relative z-10 inline-flex items-center gap-1.5">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────

export function EmptyState({
  art,
  title,
  desc,
  action,
  className,
}: {
  art: ReactNode
  title: string
  desc?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <div className="mb-4 w-44 opacity-90">{art}</div>
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {desc && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-dim">{desc}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line bg-sunken px-1.5 font-mono text-[10.5px] font-semibold text-dim">
      {children}
    </kbd>
  )
}
