import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, ArrowLeft, Pencil, Plus, Trash2, UserPlus } from 'lucide-react'
import { cn, dueInfo, nextPersonColor, plural, PERSON_COLORS, swatchHex } from '@/lib/utils'
import type { Person } from '@/types'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { EmptyArt } from '@/components/graphics'
import { ChecklistMeter, DueBadge, PriorityFlag, StatusPill } from '@/components/task-bits'
import {
  Avatar, AvatarStack, Btn, CheckCircle, EmptyState, Field, Modal, ModalTitle, TextInput, useResolvedDark,
} from '@/components/ui'

// ─── Person editor ────────────────────────────────────────────────────────────

function PersonModal({ open, onClose, editing }: { open: boolean; onClose: () => void; editing?: Person }) {
  const { people, addPerson, updatePerson } = useData()
  const toast = useUI((s) => s.toast)
  const [name, setName] = useState(editing?.name ?? '')
  const [role, setRole] = useState(editing?.role ?? '')
  const [color, setColor] = useState(editing?.color ?? nextPersonColor(people.map((p) => p.color)))

  const submit = () => {
    if (!name.trim()) return
    if (editing) {
      updatePerson(editing.id, { name: name.trim(), role: role.trim() || undefined, color })
      toast({ kind: 'success', title: 'Teammate updated' })
    } else {
      addPerson({ name: name.trim(), role: role.trim() || undefined, color })
      toast({ kind: 'success', title: `${name.trim()} joined the roster` })
    }
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} width={440}>
      <ModalTitle onClose={onClose} kicker={editing ? 'Edit teammate' : 'New teammate'}>
        {editing ? editing.name : 'Add to the roster'}
      </ModalTitle>
      <div className="space-y-3.5">
        <Field label="Name">
          <TextInput autoFocus={!editing} value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" onKeyDown={(e) => e.key === 'Enter' && submit()} />
        </Field>
        <Field label="Role">
          <TextInput value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Grounds Crew, Waterfront, Housekeeping" />
        </Field>
        <Field label="Colour">
          <div className="flex flex-wrap gap-2">
            {PERSON_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                aria-label={`Colour ${c}`}
                className={cn('h-8 w-8 rounded-full transition-transform hover:scale-110', color === c && 'ring-2 ring-ink ring-offset-2 ring-offset-surface')}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="ghost" onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={submit} disabled={!name.trim()}>
            {editing ? 'Save' : 'Add teammate'}
          </Btn>
        </div>
      </div>
    </Modal>
  )
}

// ─── Roster ───────────────────────────────────────────────────────────────────

export function Team() {
  const { people, tasks, statuses } = useData()
  const { personDetailId, setPersonDetail } = useUI()
  const [adding, setAdding] = useState(false)
  const dark = useResolvedDark()

  const doneIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id)), [statuses])

  const rows = useMemo(
    () =>
      people
        .map((p) => {
          const mine = tasks.filter((t) => t.assigneeIds.includes(p.id))
          const open = mine.filter((t) => !doneIds.has(t.statusId))
          const byStatus = statuses.map((s) => ({ status: s, n: open.filter((t) => t.statusId === s.id).length }))
          return {
            person: p,
            open: open.length,
            overdue: open.filter((t) => t.due && dueInfo(t.due).days < 0).length,
            doneAllTime: mine.length - open.length,
            byStatus: byStatus.filter((x) => x.n > 0 && x.status.kind !== 'done'),
          }
        })
        .sort((a, b) => b.open - a.open),
    [people, tasks, statuses, doneIds],
  )

  const detailPerson = people.find((p) => p.id === personDetailId)
  if (detailPerson) return <PersonDetail person={detailPerson} onBack={() => setPersonDetail(null)} />

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex items-center justify-between">
        <span className="fieldnote">{plural(people.length, 'person', 'people')} on the roster</span>
        <Btn variant="primary" size="sm" onClick={() => setAdding(true)} className="h-8">
          <UserPlus size={14} strokeWidth={2.5} /> Teammate
        </Btn>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          art={<EmptyArt variant="campfire" className="w-full" />}
          title="No teammates yet"
          desc="Add the crew so tasks can land on someone — workload and overdue counts come free."
          action={<Btn variant="primary" onClick={() => setAdding(true)}><Plus size={15} /> Add the first teammate</Btn>}
          className="pt-8"
        />
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ person, open, overdue, doneAllTime, byStatus }, i) => (
            <motion.button
              key={person.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: Math.min(0.3, i * 0.04), ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setPersonDetail(person.id)}
              className="group rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-faint/70 hover:shadow-lift"
            >
              <div className="flex items-center gap-3">
                <Avatar person={person} size={44} />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[15px] font-bold text-ink">{person.name}</h3>
                  <p className="truncate text-[12px] font-semibold text-faint">{person.role ?? 'Crew'}</p>
                </div>
              </div>
              {/* status distribution strip */}
              <div className="mt-3.5 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-sunken">
                {byStatus.map(({ status, n }) => (
                  <span
                    key={status.id}
                    className="h-full"
                    style={{ width: `${(n / Math.max(1, open)) * 100}%`, backgroundColor: swatchHex(status.color, dark) }}
                    title={`${status.name}: ${n}`}
                  />
                ))}
              </div>
              <div className="mt-3 flex items-center gap-3 border-t border-line/60 pt-2.5 text-[11.5px] font-semibold">
                <span className="text-dim">{plural(open, 'open task')}</span>
                {overdue > 0 && (
                  <span className="flex items-center gap-1 text-danger">
                    <AlertTriangle size={11.5} strokeWidth={2.6} /> {overdue} late
                  </span>
                )}
                <span className="ml-auto font-mono text-[10.5px] uppercase tracking-wide text-faint tabular">{doneAllTime} done</span>
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {adding && <PersonModal open onClose={() => setAdding(false)} />}
    </div>
  )
}

// ─── Detail ───────────────────────────────────────────────────────────────────

function PersonDetail({ person, onBack }: { person: Person; onBack: () => void }) {
  const { tasks, statuses, locations, people, deletePerson, toggleDone, takeSnapshot, restoreSnapshot } = useData()
  const { openTask, openQuickAdd, toast } = useUI()
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const doneIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id)), [statuses])
  const mine = tasks
    .filter((t) => t.assigneeIds.includes(person.id))
    .sort((a, b) => Number(doneIds.has(a.statusId)) - Number(doneIds.has(b.statusId)) || (a.due ?? '9999').localeCompare(b.due ?? '9999'))

  const handleDelete = () => {
    const snap = takeSnapshot()
    deletePerson(person.id)
    setConfirmDelete(false)
    onBack()
    toast({ kind: 'danger', title: `${person.name} removed`, detail: 'Their tasks are now unassigned', undo: () => restoreSnapshot(snap) })
  }

  return (
    <motion.div initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="mx-auto max-w-4xl">
      <button onClick={onBack} className="mb-3 flex items-center gap-1.5 text-[13px] font-bold text-dim transition-colors hover:text-ink">
        <ArrowLeft size={15} /> Team
      </button>

      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card">
        <Avatar person={person} size={56} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[22px] font-semibold tracking-tight text-ink">{person.name}</h2>
          <p className="text-[13px] font-semibold text-dim">{person.role ?? 'Crew'}</p>
        </div>
        <div className="flex gap-2">
          <Btn size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil size={13} /> Edit</Btn>
          <Btn size="sm" variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 size={14} /></Btn>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h3 className="font-display text-[16px] font-semibold tracking-tight text-ink">Their plate</h3>
        <Btn size="sm" variant="primary" onClick={() => openQuickAdd({ assigneeId: person.id })}>
          <Plus size={14} strokeWidth={2.6} /> Assign task
        </Btn>
      </div>

      <div className="mt-2.5 overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        {mine.map((t, i) => {
          const st = statuses.find((s) => s.id === t.statusId)
          const done = doneIds.has(t.statusId)
          return (
            <div
              key={t.id}
              onClick={() => openTask(t.id)}
              className={cn('flex cursor-pointer items-center gap-3 px-3.5 py-3 transition-colors hover:bg-sunken/60', i > 0 && 'border-t border-line/60')}
            >
              <CheckCircle done={done} onToggle={() => toggleDone(t.id)} size={20} />
              <div className="min-w-0 flex-1">
                <span className={cn('block truncate text-sm font-semibold text-ink', done && 'text-dim line-through decoration-faint/60')}>{t.title}</span>
                <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
                  {st && <StatusPill status={st} className="h-5 px-2 text-[10.5px]" />}
                  <span className="truncate text-[11.5px] font-semibold text-faint">{locations.find((l) => l.id === t.locationId)?.name}</span>
                  <DueBadge task={t} done={done} />
                  <ChecklistMeter task={t} />
                </div>
              </div>
              {t.priority > 0 && <PriorityFlag p={t.priority} />}
              <AvatarStack people={people.filter((p) => t.assigneeIds.includes(p.id) && p.id !== person.id)} size={22} max={2} />
            </div>
          )
        })}
        {mine.length === 0 && <div className="px-4 py-8 text-center text-sm font-medium text-faint">Nothing assigned — lucky them.</div>}
      </div>

      {editing && <PersonModal open onClose={() => setEditing(false)} editing={person} />}

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} width={420}>
        <ModalTitle onClose={() => setConfirmDelete(false)}>Remove {person.name.split(' ')[0]}?</ModalTitle>
        <p className="text-sm font-medium leading-relaxed text-dim">
          They’ll come off {plural(mine.length, 'task')}. The tasks stay — they just lose this assignee. Undo is one tap away.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Keep them</Btn>
          <Btn variant="danger" onClick={handleDelete}><Trash2 size={14} /> Remove</Btn>
        </div>
      </Modal>
    </motion.div>
  )
}
