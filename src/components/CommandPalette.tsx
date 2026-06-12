import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight, Award, CalendarHeart, ClipboardList, Columns3, Compass, Download, FileSpreadsheet,
  Flame, GraduationCap, LayoutDashboard, List, ListChecks, MapPin, MessagesSquare, Moon, Plus,
  Search, Shield, Sparkles, Target, TrendingUp, Users,
} from 'lucide-react'
import { cn, download, fuzzyScore } from '@/lib/utils'
import type { View } from '@/types'
import { tasksToCsv } from '@/lib/csv'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { useNav } from './layout'
import { StatusDot } from './task-bits'
import { Avatar, Kbd, useEsc, useScrollLock } from './ui'

interface Item {
  id: string
  group: 'Actions' | 'Go to' | 'Tasks' | 'Locations' | 'People'
  label: string
  hint?: string
  icon?: React.ReactNode
  run: () => void
  score: number
}

const VIEW_ICONS: Partial<Record<View, React.ReactNode>> = {
  dashboard: <LayoutDashboard size={16} />,
  meetings: <CalendarHeart size={16} />,
  goals: <Target size={16} />,
  feedback: <MessagesSquare size={16} />,
  recognition: <Award size={16} />,
  surveys: <ClipboardList size={16} />,
  reviews: <Compass size={16} />,
  learning: <GraduationCap size={16} />,
  mytasks: <ListChecks size={16} />,
  community: <Flame size={16} />,
  overview: <TrendingUp size={16} />,
  board: <Columns3 size={16} />,
  tasks: <List size={16} />,
  locations: <MapPin size={16} />,
  people: <Users size={16} />,
  insights: <TrendingUp size={16} />,
  admin: <Shield size={16} />,
}

export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen)
  const setOpen = useUI((s) => s.setPaletteOpen)
  const { setView, openTask, openQuickAdd, setImportOpen, setLocationDetail, openProfile, setTheme, theme } = useUI()
  const { tasks, locations, statuses, exportJSON, ws } = useData()
  const nav = useNav()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useScrollLock(open)
  useEsc(open, () => setOpen(false))

  useEffect(() => {
    if (open) {
      setQ('')
      setSel(0)
      setTimeout(() => inputRef.current?.focus(), 60)
    }
  }, [open])

  const items = useMemo<Item[]>(() => {
    const close = () => setOpen(false)
    const go = (v: View) => () => { setView(v); close() }
    const features = ws?.org.features

    const actions: Omit<Item, 'score'>[] = [
      ...(features?.recognition ? [{ id: 'a-kudos', group: 'Actions' as const, label: 'Give kudos', icon: <Sparkles size={16} />, run: go('recognition') }] : []),
      ...(features?.meetings ? [{ id: 'a-11', group: 'Actions' as const, label: 'Schedule a 1:1', icon: <CalendarHeart size={16} />, run: go('meetings') }] : []),
      ...(features?.ops ? [
        { id: 'a-new', group: 'Actions' as const, label: 'New ops task', hint: 'N', icon: <Plus size={16} />, run: () => { close(); openQuickAdd() } },
        { id: 'a-import', group: 'Actions' as const, label: 'Translate my sheet (import)', icon: <FileSpreadsheet size={16} />, run: () => { close(); setImportOpen(true) } },
        { id: 'a-csv', group: 'Actions' as const, label: 'Export ops tasks (CSV)', icon: <Download size={16} />, run: () => {
          const people = useData.getState().people
          download(`portage-tasks-${new Date().toISOString().slice(0, 10)}.csv`, tasksToCsv(tasks.filter((t) => !t.personal), {
            statusName: (id) => statuses.find((s) => s.id === id)?.name ?? '',
            locationName: (id) => locations.find((l) => l.id === id)?.name ?? '',
            personNames: (ids) => ids.map((id) => people.find((p) => p.id === id)?.name ?? '').filter(Boolean).join('; '),
          }), 'text/csv')
          close()
        } },
      ] : []),
      { id: 'a-theme', group: 'Actions', label: `Switch theme (now: ${theme})`, icon: <Moon size={16} />, run: () => { setTheme(theme === 'dark' ? 'light' : 'dark') } },
      { id: 'a-backup', group: 'Actions', label: 'Download ops backup (JSON)', icon: <Download size={16} />, run: () => { download(`portage-backup-${new Date().toISOString().slice(0, 10)}.json`, exportJSON(), 'application/json'); close() } },
    ]

    const navItems: Omit<Item, 'score'>[] = [...nav.grow, ...nav.camp, ...nav.org].map((n) => ({
      id: `v-${n.view}`,
      group: 'Go to' as const,
      label: n.label,
      icon: VIEW_ICONS[n.view] ?? <ArrowRight size={16} />,
      run: go(n.view),
    }))

    const statusOf = (id: string) => statuses.find((s) => s.id === id)
    const taskItems: Omit<Item, 'score'>[] = tasks.filter((t) => !t.personal).map((t) => ({
      id: `t-${t.id}`,
      group: 'Tasks' as const,
      label: t.title,
      hint: locations.find((l) => l.id === t.locationId)?.name,
      icon: statusOf(t.statusId) ? <StatusDot status={statusOf(t.statusId)!} /> : undefined,
      run: () => { setOpen(false); openTask(t.id) },
    }))
    const locItems: Omit<Item, 'score'>[] = locations.map((l) => ({
      id: `l-${l.id}`,
      group: 'Locations' as const,
      label: l.name,
      hint: l.zone,
      icon: <MapPin size={15} className="text-faint" />,
      run: () => { setOpen(false); setView('locations'); setLocationDetail(l.id) },
    }))
    const peopleItems: Omit<Item, 'score'>[] = (ws?.users ?? []).filter((u) => u.active).map((u) => ({
      id: `p-${u.id}`,
      group: 'People' as const,
      label: u.name,
      hint: u.title ?? undefined,
      icon: <Avatar person={{ id: u.id, name: u.name, color: u.color ?? '#1E5B45' }} size={20} />,
      run: () => { setOpen(false); openProfile(u.id) },
    }))

    const scoreAll = (arr: Omit<Item, 'score'>[], cap: number) =>
      arr
        .map((i) => ({ ...i, score: fuzzyScore(q, i.label + ' ' + (i.hint ?? '')) }))
        .filter((i) => i.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, cap)

    if (!q.trim()) {
      return [
        ...actions.slice(0, 4).map((a) => ({ ...a, score: 1 })),
        ...navItems.slice(0, 6).map((a) => ({ ...a, score: 1 })),
      ]
    }
    return [
      ...scoreAll(actions, 3),
      ...scoreAll(navItems, 4),
      ...scoreAll(taskItems, 6),
      ...scoreAll(locItems, 3),
      ...scoreAll(peopleItems, 4),
    ]
  }, [q, tasks, locations, statuses, theme, nav, ws]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setSel(0), [q])
  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${sel}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [sel])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); items[sel]?.run() }
  }

  let lastGroup = ''

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]">
          <motion.div
            className="absolute inset-0 bg-ink/30 backdrop-blur-[3px] dark:bg-black/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
            role="dialog"
            aria-label="Command palette"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search size={17} className="shrink-0 text-faint" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={onKey}
                placeholder="Search people, tasks, places — or jump anywhere…"
                className="h-[52px] w-full bg-transparent text-[15px] font-medium text-ink placeholder:text-faint focus:outline-none"
              />
              <Kbd>esc</Kbd>
            </div>
            <div ref={listRef} className="max-h-[46vh] overflow-y-auto p-2">
              {items.length === 0 && (
                <div className="px-3 py-8 text-center text-sm font-medium text-faint">
                  Nothing matches “{q}” — try fewer letters.
                </div>
              )}
              {items.map((item, i) => {
                const header = item.group !== lastGroup ? item.group : null
                lastGroup = item.group
                return (
                  <div key={item.id}>
                    {header && <div className="fieldnote px-2.5 pb-1 pt-2.5">{header}</div>}
                    <button
                      data-idx={i}
                      onClick={item.run}
                      onMouseMove={() => setSel(i)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors',
                        i === sel ? 'bg-pine/10' : 'hover:bg-sunken',
                      )}
                    >
                      <span className="flex w-5 shrink-0 items-center justify-center text-dim">{item.icon}</span>
                      <span className={cn('min-w-0 flex-1 truncate text-sm font-semibold', i === sel ? 'text-pine' : 'text-ink')}>
                        {item.label}
                      </span>
                      {item.hint && <span className="max-w-[130px] shrink-0 truncate text-xs font-medium text-faint">{item.hint}</span>}
                      {i === sel && <ArrowRight size={14} className="shrink-0 text-pine" />}
                    </button>
                  </div>
                )
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
