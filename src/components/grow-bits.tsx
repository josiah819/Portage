// Shared bits for the people-development views — built on the same primitives
// as the ops module so the whole app reads as one hand.
import { ReactNode, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { format, parseISO } from 'date-fns'
import { Bell, BellOff, Check, CheckCheck, Search, X } from 'lucide-react'
import { cn, initials, relTime } from '@/lib/utils'
import type { FeatureKey, GoalStatus, OrgValue, User, Workspace } from '@/types'
import { ROLE_LABEL } from '@/types'
import { act, useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { post } from '@/lib/api'
import { Btn, IconBtn, Modal, useEsc, useScrollLock } from './ui'

// ─── Workspace accessors ──────────────────────────────────────────────────────

/** The workspace, guaranteed non-null inside the authed shell. */
export function useWs(): Workspace {
  return useData((s) => s.ws)!
}

export function useFeature(key: FeatureKey): boolean {
  return useData((s) => s.ws?.org.features[key] ?? false)
}

export const userById = (ws: Workspace, id: string | null | undefined): User | undefined =>
  ws.users.find((u) => u.id === id)

export const firstName = (name?: string | null) => (name ?? '').split(' ')[0]

// ─── People ───────────────────────────────────────────────────────────────────

export function UserAvatar({ user, size = 28, className, ring = true }: { user?: User | null; size?: number; className?: string; ring?: boolean }) {
  if (!user) {
    return (
      <span
        className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full bg-sunken font-bold text-dim', ring && 'ring-2 ring-surface', className)}
        style={{ width: size, height: size, fontSize: size * 0.38 }}
      >
        ?
      </span>
    )
  }
  return (
    <span
      className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold text-white', ring && 'ring-2 ring-surface', className)}
      style={{ width: size, height: size, backgroundColor: user.color ?? '#1E5B45', fontSize: size * 0.38 }}
      title={user.name}
    >
      {initials(user.name)}
    </span>
  )
}

export function UserStack({ users, size = 24, max = 4 }: { users: (User | undefined)[]; size?: number; max?: number }) {
  const list = users.filter(Boolean) as User[]
  if (!list.length) return null
  const shown = list.slice(0, max)
  return (
    <span className="inline-flex items-center -space-x-1.5">
      {shown.map((u) => <UserAvatar key={u.id} user={u} size={size} />)}
      {list.length > max && (
        <span className="inline-flex items-center justify-center rounded-full bg-sunken font-bold text-dim ring-2 ring-surface" style={{ width: size, height: size, fontSize: size * 0.36 }}>
          +{list.length - max}
        </span>
      )}
    </span>
  )
}

export function UserChip({ user, size = 22, sub, onClick, className }: { user?: User | null; size?: number; sub?: string; onClick?: () => void; className?: string }) {
  const body = (
    <>
      <UserAvatar user={user} size={size} ring={false} />
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold text-ink">{user?.name ?? 'Someone'}</span>
        {sub && <span className="block truncate text-[11px] font-medium text-faint">{sub}</span>}
      </span>
    </>
  )
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cn('inline-flex min-w-0 items-center gap-2 rounded-lg px-1 py-0.5 text-left transition-colors hover:bg-sunken', className)}>
        {body}
      </button>
    )
  }
  return <span className={cn('inline-flex min-w-0 items-center gap-2', className)}>{body}</span>
}

export function RoleBadge({ role, className }: { role: User['role']; className?: string }) {
  const tones: Record<User['role'], string> = {
    staff: 'bg-sunken text-dim',
    lead: 'bg-lake/15 text-lake',
    director: 'bg-gold/15 text-gold',
    admin: 'bg-ember/15 text-ember',
  }
  return (
    <span className={cn('inline-flex h-5 items-center rounded-md px-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider', tones[role], className)}>
      {ROLE_LABEL[role]}
    </span>
  )
}

// ─── Badges & pills ───────────────────────────────────────────────────────────

export const GOAL_STATUS_META: Record<GoalStatus, { label: string; cls: string; dot: string }> = {
  on: { label: 'On track', cls: 'bg-pine/12 bg-pine/10 text-pine', dot: 'bg-pine' },
  behind: { label: 'Behind', cls: 'bg-gold/15 text-gold', dot: 'bg-gold' },
  risk: { label: 'At risk', cls: 'bg-danger/12 bg-danger/10 text-danger', dot: 'bg-danger' },
  done: { label: 'Achieved', cls: 'bg-lake/12 bg-lake/10 text-lake', dot: 'bg-lake' },
}

export function GoalStatusPill({ status, className }: { status: GoalStatus; className?: string }) {
  const m = GOAL_STATUS_META[status]
  return (
    <span className={cn('inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold', m.cls, className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', m.dot)} />
      {m.label}
    </span>
  )
}

export function ValueBadge({ value, className, small }: { value?: OrgValue; className?: string; small?: boolean }) {
  if (!value) return null
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gold/12 bg-gold/10 font-bold text-gold', small ? 'h-6 px-2 text-[11px]' : 'h-7 px-2.5 text-xs', className)}>
      <span aria-hidden>{value.emoji}</span>
      {value.name}
    </span>
  )
}

export const MOODS = ['😞', '😕', '😐', '🙂', '😄'] as const
export function MoodFace({ mood, size = 20 }: { mood: number; size?: number }) {
  return <span style={{ fontSize: size, lineHeight: 1 }}>{MOODS[Math.min(4, Math.max(0, Math.round(mood) - 1))]}</span>
}

// ─── Layout helpers ───────────────────────────────────────────────────────────

export function SectionCard({ children, className, pad = true }: { children: ReactNode; className?: string; pad?: boolean }) {
  return <section className={cn('rounded-2xl border border-line bg-surface shadow-card', pad && 'p-4 md:p-5', className)}>{children}</section>
}

export function SectionHead({ title, sub, action, className }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-3 flex items-center justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="truncate font-display text-[16px] font-semibold tracking-tight text-ink">{title}</h2>
        {sub && <p className="mt-0.5 text-xs font-medium text-faint">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export function StatTile({ label, value, sub, tone = 'ink', className }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'ink' | 'pine' | 'ember' | 'lake' | 'gold' | 'danger'; className?: string }) {
  return (
    <div className={cn('rounded-2xl border border-line bg-surface p-3.5 shadow-card md:p-4', className)}>
      <div className="fieldnote">{label}</div>
      <div className={cn('mt-1.5 font-display text-[26px] font-semibold leading-none tracking-tight tabular md:text-[30px]', `text-${tone}`)}>{value}</div>
      {sub && <div className="mt-1.5 text-[11.5px] font-medium text-dim">{sub}</div>}
    </div>
  )
}

// ─── Dates ────────────────────────────────────────────────────────────────────

export function fmtWhen(iso: string): string {
  try {
    return format(parseISO(iso), 'EEE, MMM d · h:mm a')
  } catch {
    return iso
  }
}

export function fmtDay(iso: string): string {
  try {
    return format(parseISO(iso), 'EEE, MMM d')
  } catch {
    return iso
  }
}

// ─── Tiny charts (hand-rolled, on-brand) ─────────────────────────────────────

export function TrendLine({ points, height = 88, min, max, className, strokeClass = 'stroke-pine', fillClass = 'fill-pine/10' }: {
  points: { label: string; value: number | null }[]
  height?: number
  min?: number
  max?: number
  className?: string
  strokeClass?: string
  fillClass?: string
}) {
  const vals = points.map((p) => p.value).filter((v): v is number => v != null)
  if (vals.length < 2) {
    return <div className={cn('flex items-center justify-center text-xs font-medium text-faint', className)} style={{ height }}>Not enough data yet</div>
  }
  const lo = min ?? Math.min(...vals)
  const hi = max ?? Math.max(...vals)
  const range = hi - lo || 1
  const W = 100
  const H = 40
  const step = W / (points.length - 1)
  const xy = points.map((p, i) => p.value == null ? null : [i * step, H - 5 - ((p.value - lo) / range) * (H - 12)] as const)
  const seg = xy.filter(Boolean) as (readonly [number, number])[]
  const path = seg.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const area = `${path} L${seg[seg.length - 1][0].toFixed(1)} ${H} L${seg[0][0].toFixed(1)} ${H} Z`
  return (
    <div className={className}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ height, width: '100%' }} preserveAspectRatio="none" aria-hidden>
        <path d={area} className={fillClass} />
        <motion.path
          d={path}
          fill="none"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={strokeClass}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
        {seg.length > 0 && (
          <motion.circle
            cx={seg[seg.length - 1][0]} cy={seg[seg.length - 1][1]} r={2.4}
            className="fill-surface stroke-pine" strokeWidth={1.6}
            initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1, type: 'spring', bounce: 0.5 }}
          />
        )}
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[9.5px] uppercase tracking-wider text-faint">
        <span>{points[0]?.label}</span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </div>
  )
}

export function ScoreBar({ label, value, suffix = '%', barClass = 'bg-pine', className }: { label: ReactNode; value: number | null; suffix?: string; barClass?: string; className?: string }) {
  return (
    <div className={className}>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-[12.5px] font-semibold text-ink">{label}</span>
        <span className="font-mono text-[12px] font-semibold tabular text-dim">{value == null ? '—' : `${value}${suffix}`}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-sunken">
        <motion.div
          className={cn('h-full rounded-full', barClass)}
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(100, Math.max(0, value ?? 0))}%` }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  )
}

/** eNPS spectrum: detractors / passives / promoters with the score on top. */
export function EnpsBar({ enps }: { enps: { score: number; promoters: number; passives: number; detractors: number; n: number } | null }) {
  if (!enps) return <p className="py-3 text-xs font-medium text-faint">Not enough recent pulse answers to show eNPS yet.</p>
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className={cn('font-display text-[34px] font-semibold leading-none tabular', enps.score >= 30 ? 'text-pine' : enps.score >= 0 ? 'text-gold' : 'text-danger')}>
          {enps.score > 0 ? '+' : ''}{enps.score}
        </span>
        <span className="text-[11px] font-semibold text-faint">eNPS · {enps.n} answers · last 4 weeks</span>
      </div>
      <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-sunken">
        <motion.div className="h-full bg-danger/80" initial={{ width: 0 }} animate={{ width: `${enps.detractors}%` }} transition={{ duration: 0.8 }} />
        <motion.div className="h-full bg-gold/70" initial={{ width: 0 }} animate={{ width: `${enps.passives}%` }} transition={{ duration: 0.8, delay: 0.1 }} />
        <motion.div className="h-full bg-pine" initial={{ width: 0 }} animate={{ width: `${enps.promoters}%` }} transition={{ duration: 0.8, delay: 0.2 }} />
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[9.5px] uppercase tracking-wider text-faint">
        <span>{enps.detractors}% detractors</span>
        <span>{enps.passives}% passive</span>
        <span>{enps.promoters}% promoters</span>
      </div>
    </div>
  )
}

// ─── Person picker ────────────────────────────────────────────────────────────

export function PersonPicker({ open, onClose, onPick, multi = false, exclude = [], title = 'Pick people' }: {
  open: boolean
  onClose: () => void
  onPick: (ids: string[]) => void
  multi?: boolean
  exclude?: string[]
  title?: string
}) {
  const ws = useData((s) => s.ws)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string[]>([])
  useEffect(() => {
    if (open) { setQ(''); setSel([]) }
  }, [open])
  const candidates = useMemo(() => {
    const ex = new Set(exclude)
    return (ws?.users ?? [])
      .filter((u) => u.active && !ex.has(u.id))
      .filter((u) => !q || (u.name + ' ' + (u.title ?? '') + ' ' + (u.dept ?? '')).toLowerCase().includes(q.toLowerCase()))
  }, [ws, q, exclude])

  const toggle = (id: string) => {
    if (!multi) { onPick([id]); onClose(); return }
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }

  return (
    <Modal open={open} onClose={onClose} width={460} noPad>
      <div className="flex max-h-[80dvh] flex-col">
        <div className="flex items-center gap-2 border-b border-line p-3 pl-4">
          <Search size={16} className="shrink-0 text-faint" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={title}
            className="h-9 w-full bg-transparent text-sm font-medium text-ink placeholder:text-faint focus:outline-none"
          />
          <IconBtn label="Close" onClick={onClose}><X size={16} /></IconBtn>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {candidates.map((u) => {
            const on = sel.includes(u.id)
            return (
              <button
                key={u.id}
                onClick={() => toggle(u.id)}
                className={cn('flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors', on ? 'bg-pine/10' : 'hover:bg-sunken')}
              >
                <UserAvatar user={u} size={30} ring={false} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold text-ink">{u.name}</span>
                  <span className="block truncate text-[11px] font-medium text-faint">{u.title} · {u.dept}</span>
                </span>
                {multi && (
                  <span className={cn('flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors', on ? 'border-pine bg-pine text-white' : 'border-line')}>
                    {on && <Check size={13} strokeWidth={3} />}
                  </span>
                )}
              </button>
            )
          })}
          {!candidates.length && <p className="px-3 py-7 text-center text-sm font-medium text-faint">No one matches “{q}”.</p>}
        </div>
        {multi && (
          <div className="flex items-center justify-between border-t border-line p-3">
            <span className="text-xs font-semibold text-dim">{sel.length} selected</span>
            <Btn variant="primary" size="sm" disabled={!sel.length} onClick={() => { onPick(sel); onClose() }}>
              Done
            </Btn>
          </div>
        )}
      </div>
    </Modal>
  )
}

// ─── Notifications panel ──────────────────────────────────────────────────────

const NOTIF_EMOJI: Record<string, string> = {
  kudos: '🎉', feedback: '💬', meeting: '🗓️', goal: '🎯', review: '📋',
  survey: '📊', learning: '🎓', task: '✅', community: '📣',
}

export function NotificationsPanel() {
  const open = useUI((s) => s.notifOpen)
  const setOpen = useUI((s) => s.setNotifOpen)
  const goRoute = useUI((s) => s.goRoute)
  const ws = useData((s) => s.ws)
  useScrollLock(open)
  useEsc(open, () => setOpen(false))
  const notifs = ws?.notifications ?? []
  const unread = notifs.filter((n) => !n.read)

  const markAll = () => act(() => post('/notifications/read', { all: true }))
  const openOne = (id: string, route: string | null) => {
    setOpen(false)
    goRoute(route)
    void act(() => post('/notifications/read', { ids: [id] }))
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[65]">
          <motion.div
            className="absolute inset-0 bg-ink/25 backdrop-blur-[2px] dark:bg-black/50"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
            onClick={() => setOpen(false)}
          />
          <motion.aside
            initial={{ x: '105%' }} animate={{ x: 0 }} exit={{ x: '105%' }}
            transition={{ type: 'spring', bounce: 0.12, duration: 0.45 }}
            className="absolute bottom-0 right-0 top-0 flex w-full max-w-[400px] flex-col border-l border-line bg-surface shadow-drawer"
            style={{ paddingTop: 'env(safe-area-inset-top)' }}
          >
            <div className="flex items-center gap-2 border-b border-line p-4">
              <Bell size={18} className="text-pine" />
              <h2 className="font-display text-lg font-semibold text-ink">Notifications</h2>
              {unread.length > 0 && (
                <span className="rounded-full bg-ember/15 px-2 py-0.5 font-mono text-[11px] font-bold text-ember">{unread.length} new</span>
              )}
              <div className="ml-auto flex items-center gap-1">
                {unread.length > 0 && (
                  <IconBtn label="Mark all read" onClick={() => void markAll()}><CheckCheck size={17} /></IconBtn>
                )}
                <IconBtn label="Close" onClick={() => setOpen(false)}><X size={17} /></IconBtn>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2 pb-6">
              {notifs.length === 0 && (
                <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
                  <BellOff size={28} className="text-faint" />
                  <p className="text-sm font-semibold text-dim">All quiet on the waterfront</p>
                  <p className="text-xs font-medium text-faint">Kudos, 1:1 changes and review nudges land here.</p>
                </div>
              )}
              {notifs.map((n) => (
                <button
                  key={n.id}
                  onClick={() => openOne(n.id, n.route)}
                  className={cn('flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-sunken', !n.read && 'bg-pine/[0.06]')}
                >
                  <span className="mt-0.5 text-[18px]" aria-hidden>{NOTIF_EMOJI[n.icon] ?? '🔔'}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-[13px] leading-snug', n.read ? 'font-medium text-dim' : 'font-semibold text-ink')}>{n.text}</span>
                    <span className="mt-0.5 block font-mono text-[10.5px] text-faint">{relTime(n.createdAt)}</span>
                  </span>
                  {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ember" />}
                </button>
              ))}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
