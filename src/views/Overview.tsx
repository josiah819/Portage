import { useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle, ArrowRight, ArrowUpRight, CalendarClock, CircleDashed, CheckCircle2, Hammer, PauseCircle, Plus,
} from 'lucide-react'
import { cn, dueInfo, fieldStamp, plural, progressOf } from '@/lib/utils'
import type { Task } from '@/types'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { TopoLines } from '@/components/graphics'
import { DueBadge, LocationTag, StatusPill } from '@/components/task-bits'
import { AvatarStack, Btn, CountUp, EmptyState, MiniBar, ProgressRing } from '@/components/ui'
import { EmptyArt } from '@/components/graphics'

const rise = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, delay: 0.05 * i, ease: [0.22, 1, 0.36, 1] as const },
})

export function Overview() {
  const { tasks, statuses, locations, people, workspaceName } = useData()
  const { setView, openTask, openQuickAdd, setLocationDetail, setFilters, resetFilters } = useUI()

  const doneIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id)), [statuses])
  const blockedIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'blocked').map((s) => s.id)), [statuses])
  const activeIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'active').map((s) => s.id)), [statuses])

  const stats = useMemo(() => {
    const open = tasks.filter((t) => !doneIds.has(t.statusId))
    const overdue = open.filter((t) => t.due && dueInfo(t.due).days < 0)
    const dueWeek = open.filter((t) => t.due && dueInfo(t.due).days >= 0 && dueInfo(t.due).days <= 7)
    const blocked = open.filter((t) => blockedIds.has(t.statusId))
    const active = open.filter((t) => activeIds.has(t.statusId))
    const unassigned = open.filter((t) => t.assigneeIds.length === 0)
    return { open, overdue, dueWeek, blocked, active, unassigned, done: tasks.length - open.length }
  }, [tasks, doneIds, blockedIds, activeIds])

  const progress = progressOf(tasks, doneIds)

  const attention = useMemo(() => {
    const score = (t: Task) => {
      let s = 0
      if (t.due) { const d = dueInfo(t.due).days; if (d < 0) s += 100 - d } // most overdue first
      if (blockedIds.has(t.statusId)) s += 60
      s += t.priority * 10
      if (t.assigneeIds.length === 0) s += 5
      return s
    }
    return stats.open
      .filter((t) => (t.due && dueInfo(t.due).days < 0) || blockedIds.has(t.statusId) || t.priority === 3)
      .sort((a, b) => score(b) - score(a))
      .slice(0, 6)
  }, [stats.open, blockedIds])

  const locProgress = useMemo(() => {
    return locations
      .map((l) => {
        const ts = tasks.filter((t) => t.locationId === l.id)
        const open = ts.filter((t) => !doneIds.has(t.statusId))
        const overdue = open.filter((t) => t.due && dueInfo(t.due).days < 0).length
        return { loc: l, total: ts.length, open: open.length, overdue, pct: progressOf(ts, doneIds) }
      })
      .filter((x) => x.total > 0)
      .sort((a, b) => b.open - a.open)
      .slice(0, 7)
  }, [locations, tasks, doneIds])

  const workload = useMemo(() => {
    const rows = people.map((p) => {
      const open = stats.open.filter((t) => t.assigneeIds.includes(p.id))
      const overdue = open.filter((t) => t.due && dueInfo(t.due).days < 0).length
      return { person: p, open: open.length, overdue }
    })
    const max = Math.max(1, ...rows.map((r) => r.open))
    return { rows: rows.sort((a, b) => b.open - a.open).slice(0, 6), max }
  }, [people, stats.open])

  const recent = useMemo(() => {
    return tasks
      .flatMap((t) => t.activity.map((a) => ({ ...a, task: t })))
      .sort((a, b) => b.ts.localeCompare(a.ts))
      .slice(0, 8)
  }, [tasks])

  const greeting = (() => {
    const h = new Date().getHours()
    return h < 5 ? 'Burning the midnight oil' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  })()

  if (tasks.length === 0) {
    return (
      <div className="mx-auto max-w-2xl pt-10">
        <EmptyState
          art={<EmptyArt variant="canoe" className="w-full" />}
          title="Still water — nothing tracked yet"
          desc="Add your first task, or translate the old sheet and watch it become a living board."
          action={
            <div className="flex gap-2">
              <Btn variant="primary" onClick={() => openQuickAdd()}>
                <Plus size={16} /> New task
              </Btn>
              <Btn variant="outline" onClick={() => useUI.getState().setImportOpen(true)}>
                Translate my sheet
              </Btn>
            </div>
          }
        />
      </div>
    )
  }

  const goTasksWith = (patch: Parameters<typeof setFilters>[0]) => {
    resetFilters()
    setFilters(patch)
    setView('tasks')
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 md:space-y-5">
      {/* Hero */}
      <motion.section
        {...rise(0)}
        className="relative overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-card md:p-7"
      >
        <TopoLines className="-right-10 -top-24 h-[420px] w-[560px] text-pine opacity-[0.08] dark:opacity-[0.12]" />
        <div className="relative flex flex-wrap items-center gap-6 md:gap-10">
          <div className="min-w-0 flex-1">
            <div className="fieldnote">{fieldStamp()}</div>
            <h2 className="mt-2 font-display text-[26px] font-semibold leading-tight tracking-tight text-ink md:text-[32px]">
              {greeting}, {workspaceName.split(' ')[0]}.
            </h2>
            <p className="mt-1.5 max-w-md text-sm font-medium leading-relaxed text-dim">
              {stats.overdue.length > 0 ? (
                <>
                  <button className="font-bold text-danger underline-offset-2 hover:underline" onClick={() => goTasksWith({ due: 'overdue', showDone: false })}>
                    {plural(stats.overdue.length, 'task')}
                  </button>{' '}
                  {stats.overdue.length === 1 ? 'is' : 'are'} past due — worth a look before the day runs off.
                </>
              ) : stats.open.length > 0 ? (
                'Nothing overdue. The portage trail is clear — keep carrying.'
              ) : (
                'Every single task is done. Go sit on the dock.'
              )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Btn variant="primary" onClick={() => openQuickAdd()}>
                <Plus size={15} strokeWidth={2.6} /> New task
              </Btn>
              <Btn variant="outline" onClick={() => setView('board')}>
                Open board <ArrowRight size={14} />
              </Btn>
            </div>
          </div>
          <div className="relative flex items-center gap-5">
            <div className="relative">
              <ProgressRing value={progress} size={132} stroke={9} ticks />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="font-display text-[34px] font-semibold leading-none tracking-tight text-ink">
                  <CountUp value={progress} />
                  <span className="text-[20px] text-dim">%</span>
                </div>
                <div className="fieldnote mt-1">carried</div>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {[
          { label: 'Open', value: stats.open.length, icon: CircleDashed, cls: 'text-dim', go: () => goTasksWith({ showDone: false }) },
          { label: 'In motion', value: stats.active.length, icon: Hammer, cls: 'text-lake', go: () => goTasksWith({ statusIds: statuses.filter((s) => s.kind === 'active').map((s) => s.id), showDone: false }) },
          { label: 'Due in 7 days', value: stats.dueWeek.length, icon: CalendarClock, cls: 'text-gold', go: () => goTasksWith({ due: 'week', showDone: false }) },
          {
            label: 'Overdue', value: stats.overdue.length, icon: AlertTriangle,
            cls: stats.overdue.length > 0 ? 'text-danger' : 'text-dim',
            hot: stats.overdue.length > 0, go: () => goTasksWith({ due: 'overdue', showDone: false }),
          },
        ].map((tile, i) => (
          <motion.button
            key={tile.label}
            {...rise(i + 1)}
            onClick={tile.go}
            className={cn(
              'group rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lift',
              'hot' in tile && tile.hot && 'border-danger/40',
            )}
          >
            <div className="flex items-center justify-between">
              <span className="fieldnote">{tile.label}</span>
              <tile.icon size={16} className={cn(tile.cls, 'transition-transform group-hover:scale-110')} strokeWidth={2.4} />
            </div>
            <div className={cn('mt-2 font-display text-[30px] font-semibold leading-none tracking-tight', 'hot' in tile && tile.hot ? 'text-danger' : 'text-ink')}>
              <CountUp value={tile.value} />
            </div>
          </motion.button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2 md:gap-5">
        {/* Needs attention */}
        <motion.section {...rise(3)} className="rounded-2xl border border-line bg-surface shadow-card">
          <header className="flex items-center justify-between px-5 pb-1 pt-4">
            <h3 className="font-display text-[16px] font-semibold tracking-tight text-ink">Needs attention</h3>
            <span className="fieldnote">{attention.length > 0 ? `${attention.length} flagged` : 'clear'}</span>
          </header>
          {attention.length === 0 ? (
            <div className="flex items-center gap-3 px-5 pb-5 pt-3">
              <CheckCircle2 size={20} className="shrink-0 text-pine" />
              <p className="text-sm font-medium text-dim">No overdue, blocked or urgent work. Trail’s clear.</p>
            </div>
          ) : (
            <div className="px-2 pb-2.5">
              {attention.map((t) => {
                const st = statuses.find((s) => s.id === t.statusId)
                const loc = locations.find((l) => l.id === t.locationId)
                return (
                  <button
                    key={t.id}
                    onClick={() => openTask(t.id)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-sunken/70"
                  >
                    {blockedIds.has(t.statusId) ? (
                      <PauseCircle size={17} className="shrink-0 text-ember" />
                    ) : (
                      <AlertTriangle size={17} className="shrink-0 text-danger" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold text-ink">{t.title}</div>
                      <div className="mt-0.5 flex items-center gap-2.5">
                        {st && <StatusPill status={st} className="h-5 px-2 text-[10.5px]" />}
                        <LocationTag loc={loc} className="max-w-[140px]" />
                      </div>
                    </div>
                    <DueBadge task={t} done={false} />
                  </button>
                )
              })}
            </div>
          )}
        </motion.section>

        {/* By location */}
        <motion.section {...rise(4)} className="rounded-2xl border border-line bg-surface shadow-card">
          <header className="flex items-center justify-between px-5 pb-1 pt-4">
            <h3 className="font-display text-[16px] font-semibold tracking-tight text-ink">Across the property</h3>
            <button onClick={() => setView('locations')} className="flex items-center gap-1 text-xs font-bold text-pine hover:underline">
              All locations <ArrowUpRight size={13} />
            </button>
          </header>
          {locProgress.length === 0 ? (
            <p className="px-5 pb-5 pt-2 text-sm font-medium text-dim">No tasks are tied to locations yet.</p>
          ) : (
            <div className="space-y-1 px-2 pb-3">
              {locProgress.map(({ loc, open, overdue, pct }) => (
                <button
                  key={loc.id}
                  onClick={() => { setView('locations'); setLocationDetail(loc.id) }}
                  className="block w-full rounded-xl px-3 py-2 text-left transition-colors hover:bg-sunken/70"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[13.5px] font-semibold text-ink">{loc.name}</span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-faint tabular">
                      {overdue > 0 && <span className="mr-2 text-danger">{overdue} late</span>}
                      {open} open · {pct}%
                    </span>
                  </div>
                  <MiniBar value={pct} className="mt-1.5" colorClass={overdue > 0 ? 'bg-ember' : 'bg-pine'} />
                </button>
              ))}
            </div>
          )}
        </motion.section>

        {/* Workload */}
        <motion.section {...rise(5)} className="rounded-2xl border border-line bg-surface shadow-card">
          <header className="flex items-center justify-between px-5 pb-1 pt-4">
            <h3 className="font-display text-[16px] font-semibold tracking-tight text-ink">Who’s carrying what</h3>
            <button onClick={() => setView('team')} className="flex items-center gap-1 text-xs font-bold text-pine hover:underline">
              Team <ArrowUpRight size={13} />
            </button>
          </header>
          {workload.rows.length === 0 ? (
            <p className="px-5 pb-5 pt-2 text-sm font-medium text-dim">Add teammates to see workload here.</p>
          ) : (
            <div className="space-y-2.5 px-5 pb-4 pt-2">
              {workload.rows.map(({ person, open, overdue }) => (
                <div key={person.id} className="flex items-center gap-3">
                  <AvatarStack people={[person]} size={26} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between">
                      <span className="truncate text-[13px] font-semibold text-ink">{person.name}</span>
                      <span className="ml-2 shrink-0 font-mono text-[11px] text-faint tabular">
                        {overdue > 0 && <span className="mr-1.5 text-danger">{overdue}!</span>}
                        {open}
                      </span>
                    </div>
                    <MiniBar value={(open / workload.max) * 100} className="mt-1" colorClass={overdue > 0 ? 'bg-ember' : 'bg-lake'} />
                  </div>
                </div>
              ))}
              {stats.unassigned.length > 0 && (
                <button onClick={() => goTasksWith({ assigneeIds: ['__none__'], showDone: false })} className="block pt-1 text-xs font-bold text-gold hover:underline">
                  {plural(stats.unassigned.length, 'open task')} unassigned →
                </button>
              )}
            </div>
          )}
        </motion.section>

        {/* Recent activity */}
        <motion.section {...rise(6)} className="rounded-2xl border border-line bg-surface shadow-card">
          <header className="px-5 pb-1 pt-4">
            <h3 className="font-display text-[16px] font-semibold tracking-tight text-ink">Field log</h3>
          </header>
          <div className="space-y-0.5 px-2 pb-3">
            {recent.map((a, i) => (
              <button
                key={`${a.task.id}-${i}`}
                onClick={() => openTask(a.task.id)}
                className="flex w-full items-baseline gap-3 rounded-xl px-3 py-1.5 text-left transition-colors hover:bg-sunken/70"
              >
                <span className="w-[74px] shrink-0 font-mono text-[10.5px] font-medium uppercase text-faint">
                  {new Date(a.ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-dim">
                  <span className="font-semibold text-ink">{a.text}</span> — {a.task.title}
                </span>
              </button>
            ))}
          </div>
        </motion.section>
      </div>
    </div>
  )
}
