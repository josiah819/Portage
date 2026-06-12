import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import {
  differenceInCalendarDays,
  format,
  formatDistanceToNowStrict,
  getDayOfYear,
  isThisWeek,
  isToday,
  isTomorrow,
  isValid,
  parse,
  parseISO,
  startOfDay,
} from 'date-fns'
import type { Priority, Status, Task } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const nowISO = () => new Date().toISOString()
export const todayISO = () => format(new Date(), 'yyyy-MM-dd')

// ─── Dates ────────────────────────────────────────────────────────────────────

export function fmtDateShort(iso: string): string {
  const d = parseISO(iso)
  if (!isValid(d)) return iso
  return format(d, d.getFullYear() === new Date().getFullYear() ? 'MMM d' : 'MMM d, yyyy')
}

export function fmtStamp(iso: string): string {
  const d = parseISO(iso)
  return isValid(d) ? format(d, 'MMM d · h:mm a') : iso
}

export function relTime(iso: string): string {
  const d = parseISO(iso)
  if (!isValid(d)) return ''
  return formatDistanceToNowStrict(d, { addSuffix: true })
}

/** Mono field-stamp for the dashboard hero, e.g. "THU · JUN 11 · DAY 162". */
export function fieldStamp(): string {
  const d = new Date()
  return `${format(d, 'EEE · MMM d').toUpperCase()} · DAY ${getDayOfYear(d)}`
}

export type DueTone = 'overdue' | 'today' | 'soon' | 'normal'

export function dueInfo(iso: string): { label: string; tone: DueTone; days: number } {
  const d = startOfDay(parseISO(iso))
  const days = differenceInCalendarDays(d, startOfDay(new Date()))
  if (days < 0) {
    const n = Math.abs(days)
    return { label: n === 1 ? '1 day over' : `${n} days over`, tone: 'overdue', days }
  }
  if (isToday(d)) return { label: 'Today', tone: 'today', days }
  if (isTomorrow(d)) return { label: 'Tomorrow', tone: 'soon', days }
  if (days <= 7) return { label: format(d, 'EEE'), tone: 'soon', days }
  return { label: fmtDateShort(iso), tone: 'normal', days }
}

export const isOverdue = (t: Task, doneIds: Set<string>) =>
  !!t.due && !doneIds.has(t.statusId) && differenceInCalendarDays(startOfDay(parseISO(t.due)), startOfDay(new Date())) < 0

export const isDueToday = (t: Task) => !!t.due && isToday(parseISO(t.due))

export const isDueThisWeek = (t: Task) =>
  !!t.due && isThisWeek(parseISO(t.due), { weekStartsOn: 1 }) &&
  differenceInCalendarDays(startOfDay(parseISO(t.due)), startOfDay(new Date())) >= 0

/** Forgiving date parser for sheet imports. Returns YYYY-MM-DD or null. */
export function parseDateLoose(raw: string): string | null {
  const s = raw.trim()
  if (!s) return null
  const formats = [
    'yyyy-MM-dd', 'M/d/yyyy', 'M/d/yy', 'MM/dd/yyyy', 'd-MMM-yyyy', 'd-MMM',
    'MMM d, yyyy', 'MMMM d, yyyy', 'MMM d yyyy', 'MMM d', 'MMMM d', 'd MMM', 'd MMMM', 'yyyy/MM/dd',
  ]
  for (const f of formats) {
    const d = parse(s, f, new Date())
    if (isValid(d) && d.getFullYear() > 1990) return format(d, 'yyyy-MM-dd')
  }
  const native = new Date(s)
  if (isValid(native) && native.getFullYear() > 1990) return format(native, 'yyyy-MM-dd')
  return null
}

// ─── People & colors ──────────────────────────────────────────────────────────

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export const PERSON_COLORS = [
  '#1E5B45', '#C75B26', '#357490', '#B28426', '#7D5BA6',
  '#B2402E', '#5B8A3C', '#2F6F6A', '#8A5A3B', '#5A6B9C',
]

export function nextPersonColor(taken: string[]): string {
  const counts = PERSON_COLORS.map((c) => taken.filter((t) => t === c).length)
  return PERSON_COLORS[counts.indexOf(Math.min(...counts))]
}

/** Named swatches a status can wear. Hex pairs: [light-mode, dark-mode]. */
export const STATUS_SWATCHES: Record<string, [string, string]> = {
  stone: ['#7C8780', '#97A29A'],
  lake: ['#357490', '#69ADC9'],
  pine: ['#1E5B45', '#5CA883'],
  ember: ['#C75B26', '#E27E49'],
  gold: ['#B28426', '#D4AD5C'],
  clay: ['#B2402E', '#DB715F'],
  plum: ['#7D5BA6', '#A98BCB'],
  moss: ['#5B8A3C', '#8DB36A'],
  teal: ['#2F6F6A', '#63A39E'],
  bark: ['#8A5A3B', '#B58A68'],
}

export function swatchHex(key: string, dark: boolean): string {
  const sw = STATUS_SWATCHES[key] ?? STATUS_SWATCHES.stone
  return sw[dark ? 1 : 0]
}

// ─── Priority meta ────────────────────────────────────────────────────────────

export const PRIORITIES: { value: Priority; label: string; short: string }[] = [
  { value: 0, label: 'Low', short: 'LOW' },
  { value: 1, label: 'Medium', short: 'MED' },
  { value: 2, label: 'High', short: 'HIGH' },
  { value: 3, label: 'Urgent', short: 'URGENT' },
]

// ─── Progress math ────────────────────────────────────────────────────────────

export function doneStatusIds(statuses: Status[]): Set<string> {
  return new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id))
}

export function progressOf(tasks: Task[], doneIds: Set<string>): number {
  if (tasks.length === 0) return 0
  return Math.round((tasks.filter((t) => doneIds.has(t.statusId)).length / tasks.length) * 100)
}

// ─── Fuzzy matching (command palette / search) ───────────────────────────────

export function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase()
  const t = text.toLowerCase()
  if (!q) return 1
  const idx = t.indexOf(q)
  if (idx >= 0) return 100 - idx * 0.5 + (idx === 0 ? 20 : 0)
  // subsequence walk
  let qi = 0
  let score = 0
  let streak = 0
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      qi++
      streak++
      score += 2 + streak
    } else {
      streak = 0
    }
  }
  return qi === q.length ? score : 0
}

// ─── Small helpers ────────────────────────────────────────────────────────────

export function plural(n: number, one: string, many?: string): string {
  return `${n} ${n === 1 ? one : (many ?? one + 's')}`
}

export function orderBetween(before?: number, after?: number): number {
  if (before === undefined && after === undefined) return 1000
  if (before === undefined) return (after as number) - 1000
  if (after === undefined) return before + 1000
  return (before + after) / 2
}

export function deepClone<T>(v: T): T {
  return typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v))
}

export function download(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 800)
}
