import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CalendarDays, Check, Copy, History, ListChecks, MapPin, Plus, Tag, Trash2, Users, X,
} from 'lucide-react'
import { addDays, format } from 'date-fns'
import { cn, fmtStamp, nextPersonColor, relTime, swatchHex } from '@/lib/utils'
import type { Priority, Task } from '@/types'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { PRIORITY_META, StatusDot } from './task-bits'
import {
  Avatar, CheckCircle, IconBtn, Menu, MenuItem, MenuLabel, MiniBar, TextArea, TextInput,
  useEsc, useIsMobile, useResolvedDark, useScrollLock,
} from './ui'

function FieldRow({ icon: Icon, label, children }: { icon: typeof Tag; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-1.5">
      <span className="flex w-[104px] shrink-0 items-center gap-2 pt-2 text-[12.5px] font-semibold text-faint">
        <Icon size={14} strokeWidth={2.3} />
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export function TaskDrawer() {
  const taskId = useUI((s) => s.drawerTaskId)
  const closeTask = useUI((s) => s.closeTask)
  const toast = useUI((s) => s.toast)
  const task = useData((s) => s.tasks.find((t) => t.id === taskId))
  const open = !!task

  useScrollLock(open)
  useEsc(open && !useUI.getState().paletteOpen, closeTask)

  return createPortal(
    <AnimatePresence>
      {task && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            className="absolute inset-0 bg-ink/25 backdrop-blur-[2px] dark:bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={closeTask}
          />
          <motion.div
            key={task.id}
            role="dialog"
            aria-modal="true"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', bounce: 0, duration: 0.42 }}
            className="relative flex h-full w-full flex-col bg-surface shadow-drawer md:w-[480px] md:border-l md:border-line"
          >
            <DrawerBody task={task} onClose={closeTask} toast={toast} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function DrawerBody({
  task,
  onClose,
  toast,
}: {
  task: Task
  onClose: () => void
  toast: ReturnType<typeof useUI.getState>['toast']
}) {
  const dark = useResolvedDark()
  const isMobile = useIsMobile()
  const {
    statuses, people, locations, categories,
    updateTask, deleteTasks, duplicateTask, toggleDone,
    addCheckItem, toggleCheckItem, removeCheckItem,
    addPerson, addLocation, takeSnapshot, restoreSnapshot, tasks,
  } = useData()
  const openTask = useUI((s) => s.openTask)

  const status = statuses.find((s) => s.id === task.statusId)
  const done = status?.kind === 'done'
  const location = locations.find((l) => l.id === task.locationId)
  const assignees = people.filter((p) => task.assigneeIds.includes(p.id))

  const [title, setTitle] = useState(task.title)
  const [notes, setNotes] = useState(task.notes ?? '')
  const [checkText, setCheckText] = useState('')
  const [tagText, setTagText] = useState('')
  const [showActivity, setShowActivity] = useState(false)
  const [locQuery, setLocQuery] = useState('')
  const checkInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setTitle(task.title)
    setNotes(task.notes ?? '')
    setShowActivity(false)
  }, [task.id])

  const commitTitle = () => {
    const v = title.trim()
    if (v && v !== task.title) updateTask(task.id, { title: v })
    else setTitle(task.title)
  }
  const commitNotes = () => {
    const v = notes.trim()
    if (v !== (task.notes ?? '')) updateTask(task.id, { notes: v || undefined })
  }

  const tagSuggestions = useMemo(() => {
    const all = new Map<string, number>()
    for (const t of tasks) for (const tag of t.tags) all.set(tag, (all.get(tag) ?? 0) + 1)
    return [...all.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([t]) => t)
      .filter((t) => !task.tags.includes(t) && (!tagText || t.toLowerCase().includes(tagText.toLowerCase())))
      .slice(0, 6)
  }, [tasks, task.tags, tagText])

  const addTag = (raw: string) => {
    const v = raw.trim().replace(/^#/, '')
    if (!v) return
    if (!task.tags.includes(v)) updateTask(task.id, { tags: [...task.tags, v] })
    setTagText('')
  }

  const handleDelete = () => {
    const snap = takeSnapshot()
    deleteTasks([task.id])
    onClose()
    toast({ kind: 'danger', title: 'Task deleted', detail: task.title, undo: () => restoreSnapshot(snap) })
  }

  const filteredLocs = locations.filter((l) => !locQuery || l.name.toLowerCase().includes(locQuery.toLowerCase()))
  const doneCount = task.checklist.filter((c) => c.done).length

  return (
    <>
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-line px-4 py-3 md:px-5">
        <CheckCircle done={done} onToggle={() => toggleDone(task.id)} size={24} />
        <button
          onClick={() => toggleDone(task.id)}
          className={cn('text-[13px] font-bold transition-colors', done ? 'text-pine' : 'text-dim hover:text-ink')}
        >
          {done ? 'Done' : 'Mark done'}
        </button>
        <span className="ml-auto" />
        <IconBtn
          label="Duplicate"
          onClick={() => {
            const id = duplicateTask(task.id)
            if (id) {
              toast({ kind: 'success', title: 'Task duplicated' })
              openTask(id)
            }
          }}
        >
          <Copy size={17} />
        </IconBtn>
        <IconBtn label="Delete" onClick={handleDelete} className="hover:bg-danger/10 hover:text-danger">
          <Trash2 size={17} />
        </IconBtn>
        <IconBtn label="Close" onClick={onClose}>
          <X size={19} />
        </IconBtn>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-10 pt-4 md:px-5">
        {/* Title */}
        <TextArea
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              ;(e.target as HTMLTextAreaElement).blur()
            }
          }}
          aria-label="Task title"
          className={cn(
            'border-transparent bg-transparent px-0 py-0 text-[19px] font-bold leading-snug tracking-tight focus:ring-0 focus:border-transparent',
            done && 'text-dim line-through decoration-faint/60',
          )}
        />

        {/* Fields */}
        <div className="mt-3 border-y border-line/70 py-2">
          <FieldRow icon={ListChecks} label="Status">
            <div className="flex flex-wrap gap-1.5">
              {statuses.map((s) => {
                const active = s.id === task.statusId
                const hex = swatchHex(s.color, dark)
                return (
                  <button
                    key={s.id}
                    onClick={() => updateTask(task.id, { statusId: s.id })}
                    className={cn(
                      'flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-bold transition-all active:scale-95',
                      active ? 'border-transparent' : 'border-line text-dim hover:border-faint hover:text-ink',
                    )}
                    style={active ? { backgroundColor: `${hex}22`, color: hex } : undefined}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: hex }} />
                    {s.name}
                  </button>
                )
              })}
            </div>
          </FieldRow>

          <FieldRow icon={ListChecks} label="Priority">
            <div className="flex flex-wrap gap-1.5">
              {([0, 1, 2, 3] as Priority[]).map((p) => {
                const meta = PRIORITY_META[p]
                const Icon = meta.icon
                const active = task.priority === p
                return (
                  <button
                    key={p}
                    onClick={() => updateTask(task.id, { priority: p })}
                    className={cn(
                      'flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-bold transition-all active:scale-95',
                      active ? cn('border-transparent bg-sunken', meta.cls) : 'border-line text-dim hover:border-faint hover:text-ink',
                    )}
                  >
                    <Icon size={13} strokeWidth={2.6} />
                    {meta.label}
                  </button>
                )
              })}
            </div>
          </FieldRow>

          <FieldRow icon={MapPin} label="Location">
            <Menu
              width={264}
              block
              trigger={
                <button
                  className={cn(
                    'flex h-8 max-w-full items-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold transition-colors hover:bg-sunken',
                    location ? 'text-ink' : 'text-faint',
                  )}
                >
                  <MapPin size={14} className="shrink-0 text-faint" />
                  <span className="truncate">{location?.name ?? 'Add location'}</span>
                </button>
              }
            >
              {(close) => (
                <>
                  <div className="p-1 pb-1.5">
                    <TextInput
                      autoFocus={!isMobile}
                      placeholder="Search or create…"
                      value={locQuery}
                      onChange={(e) => setLocQuery(e.target.value)}
                      className="h-8 rounded-lg text-[13px]"
                    />
                  </div>
                  {location && (
                    <MenuItem onClick={() => { updateTask(task.id, { locationId: undefined }); close() }}>
                      <X size={14} className="text-faint" /> Clear location
                    </MenuItem>
                  )}
                  {filteredLocs.map((l) => (
                    <MenuItem
                      key={l.id}
                      selected={l.id === task.locationId}
                      onClick={() => { updateTask(task.id, { locationId: l.id }); setLocQuery(''); close() }}
                    >
                      <span className="truncate">{l.name}</span>
                      {l.zone && <span className="ml-auto shrink-0 pl-2 font-mono text-[10px] uppercase tracking-wide text-faint">{l.zone}</span>}
                    </MenuItem>
                  ))}
                  {locQuery.trim() && !locations.some((l) => l.name.toLowerCase() === locQuery.trim().toLowerCase()) && (
                    <MenuItem
                      onClick={() => {
                        const id = addLocation({ name: locQuery.trim(), categoryId: categories[0]?.id })
                        updateTask(task.id, { locationId: id })
                        setLocQuery('')
                        close()
                      }}
                      className="text-pine"
                    >
                      <Plus size={14} /> Create “{locQuery.trim()}”
                    </MenuItem>
                  )}
                </>
              )}
            </Menu>
          </FieldRow>

          <FieldRow icon={Users} label="Assignees">
            <div className="flex flex-wrap items-center gap-1.5">
              {assignees.map((p) => (
                <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-sunken py-1 pl-1 pr-2 text-xs font-bold text-ink">
                  <Avatar person={p} size={20} />
                  {p.name.split(' ')[0]}
                  <button
                    onClick={() => updateTask(task.id, { assigneeIds: task.assigneeIds.filter((a) => a !== p.id) })}
                    className="text-faint transition-colors hover:text-danger"
                    aria-label={`Unassign ${p.name}`}
                  >
                    <X size={12} strokeWidth={2.8} />
                  </button>
                </span>
              ))}
              <Menu
                width={246}
                trigger={
                  <button className="flex h-7 items-center gap-1 rounded-full border border-dashed border-faint/60 px-2.5 text-xs font-bold text-dim transition-colors hover:border-pine hover:text-pine">
                    <Plus size={13} strokeWidth={2.6} /> Assign
                  </button>
                }
              >
                {(close) => (
                  <>
                    <MenuLabel>Team</MenuLabel>
                    {people.map((p) => {
                      const on = task.assigneeIds.includes(p.id)
                      return (
                        <MenuItem
                          key={p.id}
                          selected={on}
                          onClick={() =>
                            updateTask(task.id, {
                              assigneeIds: on ? task.assigneeIds.filter((a) => a !== p.id) : [...task.assigneeIds, p.id],
                            })
                          }
                        >
                          <Avatar person={p} size={22} />
                          <span className="truncate">{p.name}</span>
                        </MenuItem>
                      )
                    })}
                    {people.length === 0 && <div className="px-3 py-2 text-xs text-faint">No teammates yet.</div>}
                    <PersonQuickCreate
                      onCreate={(name) => {
                        const id = addPerson({ name, color: nextPersonColor(people.map((p) => p.color)) })
                        updateTask(task.id, { assigneeIds: [...task.assigneeIds, id] })
                        close()
                      }}
                    />
                  </>
                )}
              </Menu>
            </div>
          </FieldRow>

          <FieldRow icon={CalendarDays} label="Due">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="date"
                value={task.due ?? ''}
                onChange={(e) => updateTask(task.id, { due: e.target.value || undefined })}
                className="h-8 rounded-lg border border-line bg-surface px-2 font-mono text-xs font-semibold text-ink focus:border-pine/60 focus:outline-none"
                aria-label="Due date"
              />
              {(
                [
                  ['Today', 0],
                  ['Tomorrow', 1],
                  ['Next week', 7],
                ] as const
              ).map(([label, days]) => (
                <button
                  key={label}
                  onClick={() => updateTask(task.id, { due: format(addDays(new Date(), days), 'yyyy-MM-dd') })}
                  className="h-7 rounded-full border border-line px-2.5 text-[11.5px] font-bold text-dim transition-colors hover:border-faint hover:text-ink"
                >
                  {label}
                </button>
              ))}
              {task.due && (
                <button
                  onClick={() => updateTask(task.id, { due: undefined })}
                  className="h-7 rounded-full px-2 text-[11.5px] font-bold text-faint transition-colors hover:text-danger"
                >
                  Clear
                </button>
              )}
            </div>
          </FieldRow>

          <FieldRow icon={Tag} label="Tags">
            <div className="flex flex-wrap items-center gap-1.5">
              {task.tags.map((t) => (
                <span key={t} className="flex h-7 items-center gap-1 rounded-md bg-sunken px-2 font-mono text-[11.5px] font-medium text-dim">
                  #{t}
                  <button
                    onClick={() => updateTask(task.id, { tags: task.tags.filter((x) => x !== t) })}
                    className="text-faint transition-colors hover:text-danger"
                    aria-label={`Remove tag ${t}`}
                  >
                    <X size={11} strokeWidth={2.8} />
                  </button>
                </span>
              ))}
              <div className="relative">
                <input
                  value={tagText}
                  onChange={(e) => setTagText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault()
                      addTag(tagText)
                    } else if (e.key === 'Backspace' && !tagText && task.tags.length) {
                      updateTask(task.id, { tags: task.tags.slice(0, -1) })
                    }
                  }}
                  placeholder="+ tag"
                  className="h-7 w-20 bg-transparent font-mono text-[11.5px] font-medium text-ink placeholder:text-faint focus:outline-none"
                  aria-label="Add tag"
                />
                {tagText && tagSuggestions.length > 0 && (
                  <div className="absolute left-0 top-8 z-20 w-44 rounded-xl border border-line bg-surface p-1 shadow-pop">
                    {tagSuggestions.map((s) => (
                      <button
                        key={s}
                        onClick={() => addTag(s)}
                        className="block w-full rounded-lg px-2.5 py-1.5 text-left font-mono text-xs text-dim hover:bg-sunken hover:text-ink"
                      >
                        #{s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </FieldRow>
        </div>

        {/* Notes */}
        <div className="mt-4">
          <div className="fieldnote mb-1.5">Notes</div>
          <TextArea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={commitNotes}
            placeholder="Details, measurements, who to call…"
            className="min-h-[64px] bg-sunken/50 border-transparent focus:bg-surface"
          />
        </div>

        {/* Checklist */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <div className="fieldnote">Checklist</div>
            {task.checklist.length > 0 && (
              <span className="font-mono text-[11px] font-semibold text-faint tabular">
                {doneCount}/{task.checklist.length}
              </span>
            )}
          </div>
          {task.checklist.length > 0 && (
            <MiniBar value={(doneCount / task.checklist.length) * 100} className="mb-2.5" />
          )}
          <div className="space-y-0.5">
            <AnimatePresence initial={false}>
              {task.checklist.map((c) => (
                <motion.div
                  key={c.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                  className="group flex items-center gap-2 overflow-hidden rounded-lg px-1 hover:bg-sunken/60"
                >
                  <CheckCircle done={c.done} onToggle={() => toggleCheckItem(task.id, c.id)} size={18} />
                  <span className={cn('flex-1 py-1.5 text-[13.5px] font-medium', c.done ? 'text-faint line-through' : 'text-ink')}>
                    {c.text}
                  </span>
                  <button
                    onClick={() => removeCheckItem(task.id, c.id)}
                    className="text-faint opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                    aria-label="Remove item"
                  >
                    <X size={14} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          <div className="mt-1 flex items-center gap-2 px-1">
            <Plus size={16} className="shrink-0 text-faint" />
            <input
              ref={checkInputRef}
              value={checkText}
              onChange={(e) => setCheckText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && checkText.trim()) {
                  addCheckItem(task.id, checkText)
                  setCheckText('')
                }
              }}
              placeholder="Add a step…"
              className="h-9 flex-1 bg-transparent text-[13.5px] font-medium text-ink placeholder:text-faint focus:outline-none"
            />
          </div>
        </div>

        {/* Activity */}
        <div className="mt-5">
          <button
            onClick={() => setShowActivity(!showActivity)}
            className="flex items-center gap-1.5 text-[12.5px] font-bold text-faint transition-colors hover:text-dim"
          >
            <History size={13} />
            {showActivity ? 'Hide activity' : `Activity (${task.activity.length})`}
          </button>
          <AnimatePresence>
            {showActivity && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-2 space-y-1.5 border-l-2 border-line pl-3.5">
                  {[...task.activity].reverse().slice(0, 12).map((a, i) => (
                    <div key={i} className="text-xs">
                      <span className="font-medium text-dim">{a.text}</span>
                      <span className="ml-2 font-mono text-[10.5px] text-faint">{relTime(a.ts)}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Meta footer */}
        <div className="mt-6 flex flex-wrap gap-x-5 gap-y-1 border-t border-line/70 pt-3.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-faint">
          <span>Created {fmtStamp(task.createdAt)}</span>
          {task.completedAt && <span className="text-pine">Done {fmtStamp(task.completedAt)}</span>}
        </div>
      </div>
    </>
  )
}

function PersonQuickCreate({ onCreate }: { onCreate: (name: string) => void }) {
  const [name, setName] = useState('')
  return (
    <div className="mt-1 border-t border-line/70 p-1.5 pt-2">
      <div className="flex items-center gap-1.5">
        <TextInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && name.trim()) {
              onCreate(name.trim())
              setName('')
            }
          }}
          placeholder="New person…"
          className="h-8 rounded-lg text-[13px]"
        />
        <button
          onClick={() => {
            if (name.trim()) {
              onCreate(name.trim())
              setName('')
            }
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pine text-white transition-transform active:scale-90 dark:text-bg"
          aria-label="Add person"
        >
          <Check size={15} strokeWidth={3} />
        </button>
      </div>
    </div>
  )
}
