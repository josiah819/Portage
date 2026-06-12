import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowDownUp, CheckSquare, ChevronDown, Layers, MapPin, Search, SlidersHorizontal, Square, Trash2, Users, X,
} from 'lucide-react'
import { cn, dueInfo, plural } from '@/lib/utils'
import type { GroupBy, Priority, SortBy, Task } from '@/types'
import { useData } from '@/store/data'
import { emptyFilters, useUI } from '@/store/ui'
import { EmptyArt } from '@/components/graphics'
import { ChecklistMeter, DueBadge, LocationTag, PRIORITY_META, PriorityFlag, StatusPill, TagChip } from '@/components/task-bits'
import { AvatarStack, Btn, CheckCircle, Chip, EmptyState, Menu, MenuItem, MenuLabel } from '@/components/ui'

const GROUPS: { value: GroupBy; label: string }[] = [
  { value: 'status', label: 'Status' },
  { value: 'location', label: 'Location' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'priority', label: 'Priority' },
  { value: 'due', label: 'Due' },
  { value: 'none', label: 'None' },
]
const SORTS: { value: SortBy; label: string }[] = [
  { value: 'due', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
  { value: 'updated', label: 'Last updated' },
  { value: 'created', label: 'Created' },
  { value: 'title', label: 'Title' },
]

export function Tasks() {
  const { tasks, statuses, locations, people, toggleDone, bulkUpdate, deleteTasks, takeSnapshot, restoreSnapshot } = useData()
  const { openTask, openQuickAdd, filters, setFilters, resetFilters, groupBy, setGroupBy, sortBy, setSortBy, toast } = useUI()
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [showFilters, setShowFilters] = useState(false)

  const doneIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id)), [statuses])
  const statusOf = (t: Task) => statuses.find((s) => s.id === t.statusId)
  const locOf = (t: Task) => locations.find((l) => l.id === t.locationId)

  const tags = useMemo(() => {
    const set = new Map<string, number>()
    for (const t of tasks) for (const tag of t.tags) set.set(tag, (set.get(tag) ?? 0) + 1)
    return [...set.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, 14)
  }, [tasks])

  const filtered = useMemo(() => {
    let list = tasks
    const f = filters
    if (!f.showDone) list = list.filter((t) => !doneIds.has(t.statusId))
    if (f.q.trim()) {
      const q = f.q.trim().toLowerCase()
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.notes ?? '').toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q)) ||
          (locOf(t)?.name.toLowerCase().includes(q) ?? false),
      )
    }
    if (f.statusIds.length) list = list.filter((t) => f.statusIds.includes(t.statusId))
    if (f.locationIds.length) list = list.filter((t) => (t.locationId ? f.locationIds.includes(t.locationId) : f.locationIds.includes('__none__')))
    if (f.assigneeIds.length)
      list = list.filter((t) =>
        f.assigneeIds.includes('__none__') ? t.assigneeIds.length === 0 || t.assigneeIds.some((a) => f.assigneeIds.includes(a)) : t.assigneeIds.some((a) => f.assigneeIds.includes(a)),
      )
    if (f.priorities.length) list = list.filter((t) => f.priorities.includes(t.priority))
    if (f.tags.length) list = list.filter((t) => f.tags.some((tag) => t.tags.includes(tag)))
    if (f.due !== 'any') {
      list = list.filter((t) => {
        if (f.due === 'none') return !t.due
        if (!t.due) return false
        const d = dueInfo(t.due).days
        if (f.due === 'overdue') return d < 0 && !doneIds.has(t.statusId)
        if (f.due === 'today') return d === 0
        if (f.due === 'week') return d >= 0 && d <= 7
        return true
      })
    }
    const dir = (a: number | string, b: number | string) => (a < b ? -1 : a > b ? 1 : 0)
    const sorted = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'due': {
          if (!a.due && !b.due) return b.priority - a.priority
          if (!a.due) return 1
          if (!b.due) return -1
          return dir(a.due, b.due) || b.priority - a.priority
        }
        case 'priority': return b.priority - a.priority || dir(a.due ?? '9999', b.due ?? '9999')
        case 'created': return dir(b.createdAt, a.createdAt)
        case 'updated': return dir(b.updatedAt, a.updatedAt)
        case 'title': return a.title.localeCompare(b.title)
      }
    })
    return sorted
  }, [tasks, filters, doneIds, sortBy, locations]) // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    if (groupBy === 'none') return [{ key: 'all', label: '', items: filtered }]
    const map = new Map<string, { label: string; items: Task[]; order: number }>()
    const push = (key: string, label: string, t: Task, order = 0) => {
      if (!map.has(key)) map.set(key, { label, items: [], order })
      map.get(key)!.items.push(t)
    }
    for (const t of filtered) {
      switch (groupBy) {
        case 'status': {
          const s = statusOf(t)
          push(t.statusId, s?.name ?? 'Unknown', t, statuses.findIndex((x) => x.id === t.statusId))
          break
        }
        case 'location': {
          const l = locOf(t)
          push(t.locationId ?? '__none__', l?.name ?? 'No location', t, l ? 0 : 1)
          break
        }
        case 'assignee': {
          if (t.assigneeIds.length === 0) push('__none__', 'Unassigned', t, 1)
          else for (const a of t.assigneeIds) push(a, people.find((p) => p.id === a)?.name ?? '?', t)
          break
        }
        case 'priority':
          push(String(t.priority), PRIORITY_META[t.priority].label, t, 3 - t.priority)
          break
        case 'due': {
          if (!t.due) push('zz-none', 'No date', t, 99)
          else {
            const d = dueInfo(t.due).days
            if (d < 0) push('0-over', 'Overdue', t, 0)
            else if (d === 0) push('1-today', 'Today', t, 1)
            else if (d <= 7) push('2-week', 'This week', t, 2)
            else push('3-later', 'Later', t, 3)
          }
          break
        }
      }
    }
    return [...map.entries()]
      .sort((a, b) => a[1].order - b[1].order || a[1].label.localeCompare(b[1].label))
      .map(([key, g]) => ({ key, label: g.label, items: g.items }))
  }, [filtered, groupBy, statuses, people]) // eslint-disable-line react-hooks/exhaustive-deps

  const activeFilterCount =
    filters.statusIds.length + filters.locationIds.length + filters.assigneeIds.length +
    filters.priorities.length + filters.tags.length + (filters.due !== 'any' ? 1 : 0) + (filters.showDone ? 0 : 1)

  const presets = useMemo(() => {
    const open = tasks.filter((t) => !doneIds.has(t.statusId))
    return [
      { label: 'Overdue', n: open.filter((t) => t.due && dueInfo(t.due).days < 0).length, apply: () => setFilters({ ...emptyFilters, due: 'overdue', showDone: false }) },
      { label: 'Due this week', n: open.filter((t) => t.due && dueInfo(t.due).days >= 0 && dueInfo(t.due).days <= 7).length, apply: () => setFilters({ ...emptyFilters, due: 'week', showDone: false }) },
      { label: 'Unassigned', n: open.filter((t) => t.assigneeIds.length === 0).length, apply: () => setFilters({ ...emptyFilters, assigneeIds: ['__none__'], showDone: false }) },
      { label: 'Urgent', n: open.filter((t) => t.priority === 3).length, apply: () => setFilters({ ...emptyFilters, priorities: [3], showDone: false }) },
    ]
  }, [tasks, doneIds, setFilters])

  const toggleSel = (id: string) =>
    setSelected((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const bulkDelete = () => {
    const snap = takeSnapshot()
    const n = selected.size
    deleteTasks([...selected])
    setSelected(new Set())
    setSelecting(false)
    toast({ kind: 'danger', title: `${plural(n, 'task')} deleted`, undo: () => restoreSnapshot(snap) })
  }

  if (tasks.length === 0) {
    return (
      <div className="mx-auto max-w-2xl pt-10">
        <EmptyState
          art={<EmptyArt variant="canoe" className="w-full" />}
          title="No tasks yet"
          desc="Everything you add — by hand or from your old sheet — shows up here."
          action={<Btn variant="primary" onClick={() => openQuickAdd()}>New task</Btn>}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-44">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            value={filters.q}
            onChange={(e) => setFilters({ q: e.target.value })}
            placeholder="Filter tasks…"
            className="h-[38px] w-full rounded-xl border border-line bg-surface pl-9 pr-8 text-sm font-medium text-ink shadow-card placeholder:text-faint focus:border-pine/60 focus:outline-none"
          />
          {filters.q && (
            <button onClick={() => setFilters({ q: '' })} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-faint hover:text-ink" aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>

        <Menu
          width={180}
          trigger={
            <span className="inline-flex h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[13px] font-semibold text-dim shadow-card hover:text-ink">
              <Layers size={14} /> <span className="hidden sm:inline">Group:</span> {GROUPS.find((g) => g.value === groupBy)?.label}
              <ChevronDown size={13} className="text-faint" />
            </span>
          }
        >
          {(close) => GROUPS.map((g) => (
            <MenuItem key={g.value} selected={g.value === groupBy} onClick={() => { setGroupBy(g.value); close() }}>{g.label}</MenuItem>
          ))}
        </Menu>

        <Menu
          width={180}
          trigger={
            <span className="inline-flex h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[13px] font-semibold text-dim shadow-card hover:text-ink">
              <ArrowDownUp size={14} /> <span className="hidden sm:inline">{SORTS.find((s) => s.value === sortBy)?.label}</span>
              <ChevronDown size={13} className="text-faint" />
            </span>
          }
        >
          {(close) => SORTS.map((s) => (
            <MenuItem key={s.value} selected={s.value === sortBy} onClick={() => { setSortBy(s.value); close() }}>{s.label}</MenuItem>
          ))}
        </Menu>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className={cn(
            'inline-flex h-[38px] items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold shadow-card transition-colors',
            activeFilterCount > 0 || showFilters ? 'border-pine/60 bg-pine/10 text-pine' : 'border-line bg-surface text-dim hover:text-ink',
          )}
        >
          <SlidersHorizontal size={14} />
          Filters
          {activeFilterCount > 0 && <span className="rounded-full bg-pine px-1.5 text-[10.5px] font-bold text-white dark:text-bg">{activeFilterCount}</span>}
        </button>

        <button
          onClick={() => { setSelecting(!selecting); setSelected(new Set()) }}
          className={cn(
            'inline-flex h-[38px] items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold shadow-card transition-colors',
            selecting ? 'border-pine/60 bg-pine/10 text-pine' : 'border-line bg-surface text-dim hover:text-ink',
          )}
        >
          <CheckSquare size={14} /> Select
        </button>
      </div>

      {/* Quick presets */}
      <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
        {presets.map((p) => (
          <Chip key={p.label} onClick={p.apply} className="bg-transparent">
            {p.label}
            <span className="font-mono text-[10.5px] text-faint tabular">{p.n}</span>
          </Chip>
        ))}
        {(activeFilterCount > 0 || filters.q) && (
          <Chip onClick={() => resetFilters()} className="border-danger/40 text-danger hover:border-danger">
            <X size={12} strokeWidth={2.8} /> Clear all
          </Chip>
        )}
      </div>

      {/* Expanded filter panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
              <div>
                <div className="fieldnote mb-1.5">Status</div>
                <div className="flex flex-wrap gap-1.5">
                  {statuses.map((s) => (
                    <Chip
                      key={s.id}
                      active={filters.statusIds.includes(s.id)}
                      onClick={() =>
                        setFilters({
                          statusIds: filters.statusIds.includes(s.id)
                            ? filters.statusIds.filter((x) => x !== s.id)
                            : [...filters.statusIds, s.id],
                        })
                      }
                    >
                      {s.name}
                    </Chip>
                  ))}
                  <Chip active={!filters.showDone} onClick={() => setFilters({ showDone: !filters.showDone })}>
                    Hide done
                  </Chip>
                </div>
              </div>
              <div>
                <div className="fieldnote mb-1.5">Due</div>
                <div className="flex flex-wrap gap-1.5">
                  {([['any', 'Any'], ['overdue', 'Overdue'], ['today', 'Today'], ['week', 'This week'], ['none', 'No date']] as const).map(([v, label]) => (
                    <Chip key={v} active={filters.due === v} onClick={() => setFilters({ due: v })}>{label}</Chip>
                  ))}
                </div>
              </div>
              <div>
                <div className="fieldnote mb-1.5">Priority</div>
                <div className="flex flex-wrap gap-1.5">
                  {([3, 2, 1, 0] as Priority[]).map((p) => (
                    <Chip
                      key={p}
                      active={filters.priorities.includes(p)}
                      onClick={() =>
                        setFilters({
                          priorities: filters.priorities.includes(p)
                            ? filters.priorities.filter((x) => x !== p)
                            : [...filters.priorities, p],
                        })
                      }
                    >
                      <PriorityFlag p={p} /> {PRIORITY_META[p].label}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="fieldnote mb-1.5">Location</div>
                  <div className="flex flex-wrap gap-1.5">
                    {locations.slice(0, 10).map((l) => (
                      <Chip
                        key={l.id}
                        active={filters.locationIds.includes(l.id)}
                        onClick={() =>
                          setFilters({
                            locationIds: filters.locationIds.includes(l.id)
                              ? filters.locationIds.filter((x) => x !== l.id)
                              : [...filters.locationIds, l.id],
                          })
                        }
                        className="max-w-[170px]"
                      >
                        <span className="truncate">{l.name}</span>
                      </Chip>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="fieldnote mb-1.5">Assignee</div>
                  <div className="flex flex-wrap gap-1.5">
                    {people.map((p) => (
                      <Chip
                        key={p.id}
                        active={filters.assigneeIds.includes(p.id)}
                        onClick={() =>
                          setFilters({
                            assigneeIds: filters.assigneeIds.includes(p.id)
                              ? filters.assigneeIds.filter((x) => x !== p.id)
                              : [...filters.assigneeIds, p.id],
                          })
                        }
                      >
                        {p.name.split(' ')[0]}
                      </Chip>
                    ))}
                    <Chip
                      active={filters.assigneeIds.includes('__none__')}
                      onClick={() =>
                        setFilters({
                          assigneeIds: filters.assigneeIds.includes('__none__')
                            ? filters.assigneeIds.filter((x) => x !== '__none__')
                            : [...filters.assigneeIds, '__none__'],
                        })
                      }
                    >
                      Unassigned
                    </Chip>
                  </div>
                </div>
              </div>
              {tags.length > 0 && (
                <div>
                  <div className="fieldnote mb-1.5">Tags</div>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((tag) => (
                      <Chip
                        key={tag}
                        active={filters.tags.includes(tag)}
                        onClick={() =>
                          setFilters({
                            tags: filters.tags.includes(tag) ? filters.tags.filter((x) => x !== tag) : [...filters.tags, tag],
                          })
                        }
                      >
                        #{tag}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Result count */}
      <div className="mt-3 flex items-baseline justify-between px-0.5">
        <span className="fieldnote">{plural(filtered.length, 'task')}</span>
      </div>

      {/* Groups */}
      <div className="mt-1 space-y-5 pb-6">
        {groups.map((g) => (
          <section key={g.key}>
            {g.label && (
              <h3 className="mb-1.5 flex items-baseline gap-2 px-0.5">
                <span className="text-[13px] font-bold text-ink">{g.label}</span>
                <span className="font-mono text-[10.5px] font-semibold text-faint tabular">{g.items.length}</span>
              </h3>
            )}
            <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
              {g.items.map((t, i) => {
                const st = statusOf(t)
                const done = doneIds.has(t.statusId)
                const sel = selected.has(t.id)
                return (
                  <motion.div
                    key={t.id}
                    layout="position"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(0.25, i * 0.018) }}
                    onClick={() => (selecting ? toggleSel(t.id) : openTask(t.id))}
                    className={cn(
                      'group flex cursor-pointer items-center gap-3 px-3.5 py-3 transition-colors hover:bg-sunken/60',
                      i > 0 && 'border-t border-line/60',
                      sel && 'bg-pine/[0.07] hover:bg-pine/10',
                    )}
                  >
                    {selecting ? (
                      <span className="shrink-0 text-pine">{sel ? <CheckSquare size={19} /> : <Square size={19} className="text-faint" />}</span>
                    ) : (
                      <CheckCircle done={done} onToggle={() => toggleDone(t.id)} size={20} />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className={cn('truncate text-sm font-semibold text-ink', done && 'text-dim line-through decoration-faint/60')}>
                        {t.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 md:hidden">
                        {st && groupBy !== 'status' && <StatusPill status={st} className="h-5 px-2 text-[10.5px]" />}
                        <LocationTag loc={locOf(t)} className="max-w-[150px]" />
                        <DueBadge task={t} done={done} />
                        <ChecklistMeter task={t} />
                      </div>
                    </div>
                    <div className="hidden shrink-0 items-center gap-3 md:flex">
                      {t.tags.slice(0, 2).map((tag) => <TagChip key={tag} tag={tag} />)}
                      <ChecklistMeter task={t} />
                      <LocationTag loc={locOf(t)} className="w-[120px] justify-end" />
                      {st && groupBy !== 'status' && <StatusPill status={st} className="w-[104px] justify-center" />}
                      <DueBadge task={t} done={done} className="w-[76px] justify-end" />
                      {t.priority > 0 ? <PriorityFlag p={t.priority} /> : <span className="w-[14px]" />}
                    </div>
                    <AvatarStack people={people.filter((p) => t.assigneeIds.includes(p.id))} size={24} max={2} />
                  </motion.div>
                )
              })}
              {g.items.length === 0 && <div className="px-4 py-6 text-center text-sm text-faint">Nothing here.</div>}
            </div>
          </section>
        ))}
        {filtered.length === 0 && (
          <EmptyState
            art={<EmptyArt variant="binoculars" className="w-full" />}
            title="No tasks match"
            desc="Loosen a filter or two and they’ll come back."
            action={<Btn onClick={() => resetFilters()}>Clear filters</Btn>}
          />
        )}
      </div>

      {/* Bulk action bar */}
      <AnimatePresence>
        {selecting && selected.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ type: 'spring', bounce: 0.25, duration: 0.45 }}
            className="fixed inset-x-0 bottom-[88px] z-40 flex justify-center px-4 md:bottom-6"
          >
            <div className="flex items-center gap-1.5 rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
              <span className="px-2.5 font-mono text-xs font-bold text-pine tabular">{selected.size} selected</span>
              <Menu
                width={200}
                trigger={<span className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-sunken px-3 text-[13px] font-semibold text-ink hover:bg-line/70"><Layers size={14} /> Status</span>}
              >
                {(close) => statuses.map((s) => (
                  <MenuItem key={s.id} onClick={() => { bulkUpdate([...selected], { statusId: s.id }); close() }}>{s.name}</MenuItem>
                ))}
              </Menu>
              <Menu
                width={220}
                trigger={<span className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-sunken px-3 text-[13px] font-semibold text-ink hover:bg-line/70"><Users size={14} /> Assign</span>}
              >
                {(close) => (
                  <>
                    <MenuLabel>Add assignee</MenuLabel>
                    {people.map((p) => (
                      <MenuItem key={p.id} onClick={() => { bulkUpdate([...selected], { addAssignee: p.id }); close() }}>{p.name}</MenuItem>
                    ))}
                  </>
                )}
              </Menu>
              <Menu
                width={230}
                trigger={<span className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-sunken px-3 text-[13px] font-semibold text-ink hover:bg-line/70"><MapPin size={14} /> Location</span>}
              >
                {(close) => locations.map((l) => (
                  <MenuItem key={l.id} onClick={() => { bulkUpdate([...selected], { locationId: l.id }); close() }}><span className="truncate">{l.name}</span></MenuItem>
                ))}
              </Menu>
              <button onClick={bulkDelete} className="flex h-9 items-center gap-1.5 rounded-xl bg-danger/10 px-3 text-[13px] font-bold text-danger hover:bg-danger/20">
                <Trash2 size={14} /> Delete
              </button>
              <button onClick={() => { setSelecting(false); setSelected(new Set()) }} className="flex h-9 w-9 items-center justify-center rounded-xl text-faint hover:bg-sunken hover:text-ink" aria-label="Exit select mode">
                <X size={16} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
