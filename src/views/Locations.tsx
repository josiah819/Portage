import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle, ArrowLeft, Bed, Building2, MapPin, Plus, Sailboat, Sparkles,
  Tent, Trash2, Trees, UtensilsCrossed, Wrench,
} from 'lucide-react'
import { cn, dueInfo, plural, progressOf } from '@/lib/utils'
import type { Category, Loc, Task } from '@/types'
import { tasksInStatus, useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { EmptyArt } from '@/components/graphics'
import { ChecklistMeter, DueBadge, PriorityFlag, StatusDot } from '@/components/task-bits'
import {
  AvatarStack, Btn, CheckCircle, Chip, EmptyState, Field, Menu, MenuItem, Modal, ModalTitle,
  ProgressRing, SelectTrigger, TextArea, TextInput,
} from '@/components/ui'

export const CATEGORY_ICONS: Record<string, typeof Bed> = {
  bed: Bed,
  dining: UtensilsCrossed,
  activity: Tent,
  waterfront: Sailboat,
  grounds: Trees,
  admin: Building2,
  maintenance: Wrench,
  sparkles: Sparkles,
}

export function CategoryIcon({ category, size = 16, className }: { category?: Category; size?: number; className?: string }) {
  const Icon = (category && CATEGORY_ICONS[category.icon]) || MapPin
  return <Icon size={size} className={className} strokeWidth={2.2} />
}

// ─── Location editor modal ────────────────────────────────────────────────────

export function LocationModal({
  open,
  onClose,
  editing,
}: {
  open: boolean
  onClose: () => void
  editing?: Loc
}) {
  const { categories, addLocation, updateLocation } = useData()
  const toast = useUI((s) => s.toast)
  const [name, setName] = useState(editing?.name ?? '')
  const [categoryId, setCategoryId] = useState(editing?.categoryId)
  const [zone, setZone] = useState(editing?.zone ?? '')
  const [notes, setNotes] = useState(editing?.notes ?? '')

  const category = categories.find((c) => c.id === categoryId)

  const submit = () => {
    if (!name.trim()) return
    if (editing) {
      updateLocation(editing.id, { name: name.trim(), categoryId, zone: zone.trim() || undefined, notes: notes.trim() || undefined })
      toast({ kind: 'success', title: 'Location updated' })
    } else {
      addLocation({ name: name.trim(), categoryId, zone: zone.trim() || undefined, notes: notes.trim() || undefined })
      toast({ kind: 'success', title: 'Location added', detail: name.trim() })
    }
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} width={480}>
      <ModalTitle onClose={onClose} kicker={editing ? 'Edit location' : 'New location'}>
        {editing ? editing.name : 'Add a location'}
      </ModalTitle>
      <div className="space-y-3.5">
        <Field label="Name">
          <TextInput autoFocus={!editing} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Boathouse, Cabin 7, North Field" onKeyDown={(e) => e.key === 'Enter' && submit()} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <Menu
              block
              width={220}
              trigger={
                <SelectTrigger placeholder="Pick one">
                  {category && (
                    <span className="inline-flex items-center gap-2">
                      <CategoryIcon category={category} size={14} className="text-pine" />
                      {category.name}
                    </span>
                  )}
                </SelectTrigger>
              }
            >
              {(close) => categories.map((c) => (
                <MenuItem key={c.id} selected={c.id === categoryId} onClick={() => { setCategoryId(c.id); close() }}>
                  <CategoryIcon category={c} size={14} className="text-dim" />
                  {c.name}
                </MenuItem>
              ))}
            </Menu>
          </Field>
          <Field label="Zone / area">
            <TextInput value={zone} onChange={(e) => setZone(e.target.value)} placeholder="e.g. Waterfront" />
          </Field>
        </div>
        <Field label="Notes">
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Access codes location, quirks, shut-off valves…" />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="ghost" onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={submit} disabled={!name.trim()}>
            {editing ? 'Save changes' : 'Add location'}
          </Btn>
        </div>
      </div>
    </Modal>
  )
}

// ─── Grid ─────────────────────────────────────────────────────────────────────

export function Locations() {
  const { locations, categories, tasks, statuses } = useData()
  const { locationDetailId, setLocationDetail } = useUI()
  const [catFilter, setCatFilter] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const doneIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id)), [statuses])

  const rows = useMemo(() => {
    return locations
      .filter((l) => !catFilter || l.categoryId === catFilter)
      .map((l) => {
        const ts = tasks.filter((t) => t.locationId === l.id)
        const open = ts.filter((t) => !doneIds.has(t.statusId))
        return {
          loc: l,
          category: categories.find((c) => c.id === l.categoryId),
          total: ts.length,
          open: open.length,
          overdue: open.filter((t) => t.due && dueInfo(t.due).days < 0).length,
          pct: progressOf(ts, doneIds),
        }
      })
      .sort((a, b) => b.open - a.open || a.loc.name.localeCompare(b.loc.name))
  }, [locations, tasks, doneIds, catFilter, categories])

  const detail = locations.find((l) => l.id === locationDetailId)
  if (detail) return <LocationDetail loc={detail} onBack={() => setLocationDetail(null)} />

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center gap-2">
        <div className="no-scrollbar flex flex-1 gap-1.5 overflow-x-auto pb-0.5">
          <Chip active={!catFilter} onClick={() => setCatFilter(null)}>All</Chip>
          {categories.map((c) => (
            <Chip key={c.id} active={catFilter === c.id} onClick={() => setCatFilter(catFilter === c.id ? null : c.id)}>
              <CategoryIcon category={c} size={13} />
              {c.name}
            </Chip>
          ))}
        </div>
        <Btn variant="primary" size="sm" onClick={() => setAdding(true)} className="h-8">
          <Plus size={14} strokeWidth={2.6} /> Location
        </Btn>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          art={<EmptyArt variant="cabin" className="w-full" />}
          title={catFilter ? 'Nothing in this category' : 'No locations yet'}
          desc="Locations are the backbone of Portage — every building, dock, field and trail gets a card with its own running tally."
          action={<Btn variant="primary" onClick={() => setAdding(true)}><Plus size={15} /> Add your first location</Btn>}
          className="pt-8"
        />
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 xs:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map(({ loc, category, total, open, overdue, pct }, i) => (
            <motion.button
              key={loc.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: Math.min(0.3, i * 0.03), ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setLocationDetail(loc.id)}
              className="group rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-faint/70 hover:shadow-lift"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-pine/10 text-pine transition-transform duration-200 group-hover:scale-110">
                  <CategoryIcon category={category} size={19} />
                </span>
                <div className="relative">
                  <ProgressRing value={total === 0 ? 0 : pct} size={44} stroke={4.5} />
                  <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-bold text-dim tabular">
                    {total === 0 ? '—' : `${pct}%`}
                  </span>
                </div>
              </div>
              <h3 className="mt-3 truncate text-[15px] font-bold text-ink">{loc.name}</h3>
              <div className="mt-0.5 flex items-center gap-2">
                {loc.zone && <span className="fieldnote">{loc.zone}</span>}
              </div>
              <div className="mt-3 flex items-center gap-3 border-t border-line/60 pt-2.5 text-[11.5px] font-semibold">
                <span className="text-dim">{plural(open, 'open task')}</span>
                {overdue > 0 && (
                  <span className="flex items-center gap-1 text-danger">
                    <AlertTriangle size={11.5} strokeWidth={2.6} /> {overdue} late
                  </span>
                )}
              </div>
            </motion.button>
          ))}
        </div>
      )}

      <LocationModal open={adding} onClose={() => setAdding(false)} key={adding ? 'open' : 'closed'} />
    </div>
  )
}

// ─── Detail ───────────────────────────────────────────────────────────────────

function LocationDetail({ loc, onBack }: { loc: Loc; onBack: () => void }) {
  const { categories, tasks, statuses, people, deleteLocation, takeSnapshot, restoreSnapshot } = useData()
  const { openTask, openQuickAdd, toast } = useUI()
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const category = categories.find((c) => c.id === loc.categoryId)
  const doneIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id)), [statuses])
  const locTasks = tasks.filter((t) => t.locationId === loc.id)
  const pct = progressOf(locTasks, doneIds)
  const open = locTasks.filter((t) => !doneIds.has(t.statusId))
  const toggleDone = useData((s) => s.toggleDone)

  const handleDelete = () => {
    const snap = takeSnapshot()
    deleteLocation(loc.id)
    setConfirmDelete(false)
    onBack()
    toast({
      kind: 'danger',
      title: 'Location deleted',
      detail: `${loc.name} — its tasks were kept`,
      undo: () => restoreSnapshot(snap),
    })
  }

  return (
    <motion.div initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="mx-auto max-w-4xl">
      <button onClick={onBack} className="mb-3 flex items-center gap-1.5 text-[13px] font-bold text-dim transition-colors hover:text-ink">
        <ArrowLeft size={15} /> All locations
      </button>

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pine/10 text-pine">
            <CategoryIcon category={category} size={23} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[22px] font-semibold tracking-tight text-ink">{loc.name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              {category && <span className="text-[12.5px] font-semibold text-dim">{category.name}</span>}
              {loc.zone && <span className="fieldnote">· {loc.zone}</span>}
              <span className="fieldnote">· {plural(open.length, 'open task')}</span>
            </div>
            {loc.notes && <p className="mt-2.5 max-w-xl text-[13.5px] font-medium leading-relaxed text-dim">{loc.notes}</p>}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative mr-1">
              <ProgressRing value={pct} size={56} stroke={5.5} />
              <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold text-ink tabular">{pct}%</span>
            </div>
            <Btn size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Btn>
            <Btn size="sm" variant="danger" onClick={() => setConfirmDelete(true)} aria-label="Delete location">
              <Trash2 size={14} />
            </Btn>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h3 className="font-display text-[16px] font-semibold tracking-tight text-ink">Work here</h3>
        <Btn size="sm" variant="primary" onClick={() => openQuickAdd({ locationId: loc.id })}>
          <Plus size={14} strokeWidth={2.6} /> Task here
        </Btn>
      </div>

      <div className="mt-2.5 space-y-4 pb-6">
        {statuses.map((st) => {
          const items = tasksInStatus(locTasks, st.id)
          if (items.length === 0) return null
          return (
            <section key={st.id}>
              <h4 className="mb-1.5 flex items-center gap-2 px-0.5">
                <StatusDot status={st} />
                <span className="text-[13px] font-bold text-ink">{st.name}</span>
                <span className="font-mono text-[10.5px] font-semibold text-faint tabular">{items.length}</span>
              </h4>
              <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                {items.map((t, i) => (
                  <div
                    key={t.id}
                    onClick={() => openTask(t.id)}
                    className={cn('flex cursor-pointer items-center gap-3 px-3.5 py-3 transition-colors hover:bg-sunken/60', i > 0 && 'border-t border-line/60')}
                  >
                    <CheckCircle done={doneIds.has(t.statusId)} onToggle={() => toggleDone(t.id)} size={20} />
                    <div className="min-w-0 flex-1">
                      <span className={cn('block truncate text-sm font-semibold text-ink', doneIds.has(t.statusId) && 'text-dim line-through decoration-faint/60')}>
                        {t.title}
                      </span>
                      <div className="mt-0.5 flex items-center gap-2.5">
                        <DueBadge task={t} done={doneIds.has(t.statusId)} />
                        <ChecklistMeter task={t} />
                      </div>
                    </div>
                    {t.priority > 0 && <PriorityFlag p={t.priority} />}
                    <AvatarStack people={people.filter((p) => t.assigneeIds.includes(p.id))} size={24} max={2} />
                  </div>
                ))}
              </div>
            </section>
          )
        })}
        {locTasks.length === 0 && (
          <EmptyState
            art={<EmptyArt variant="cabin" className="w-full" />}
            title="Nothing tracked here yet"
            desc="Add the first task for this location and it joins the property-wide progress picture."
            action={<Btn variant="primary" onClick={() => openQuickAdd({ locationId: loc.id })}><Plus size={15} /> Add a task</Btn>}
          />
        )}
      </div>

      {editing && <LocationModal open onClose={() => setEditing(false)} editing={loc} />}

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} width={420}>
        <ModalTitle onClose={() => setConfirmDelete(false)}>Delete {loc.name}?</ModalTitle>
        <p className="text-sm font-medium leading-relaxed text-dim">
          Its {plural(locTasks.length, 'task')} won’t be deleted — they’ll just lose their location. You can undo right after.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Keep it</Btn>
          <Btn variant="danger" onClick={handleDelete}><Trash2 size={14} /> Delete location</Btn>
        </div>
      </Modal>
    </motion.div>
  )
}
