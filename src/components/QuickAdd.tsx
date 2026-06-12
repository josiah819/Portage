import { useEffect, useRef, useState } from 'react'
import { addDays, format } from 'date-fns'
import { CalendarDays, ChevronDown, CornerDownLeft, Flag, MapPin, Users } from 'lucide-react'
import { cn, swatchHex } from '@/lib/utils'
import type { Priority } from '@/types'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { PRIORITY_META } from './task-bits'
import { Avatar, Btn, Menu, MenuItem, Modal, useResolvedDark } from './ui'

function PickerBtn({ children, active, className }: { children: React.ReactNode; active?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors',
        active ? 'border-line bg-sunken text-ink' : 'border-line text-dim hover:border-faint hover:text-ink',
        className,
      )}
    >
      {children}
      <ChevronDown size={12} className="text-faint" />
    </span>
  )
}

export function QuickAdd() {
  const preset = useUI((s) => s.quickAdd)
  const close = useUI((s) => s.closeQuickAdd)
  const toast = useUI((s) => s.toast)
  const openTask = useUI((s) => s.openTask)
  const { statuses, locations, people, addTask } = useData()
  const dark = useResolvedDark()
  const open = preset !== null

  const [title, setTitle] = useState('')
  const [statusId, setStatusId] = useState<string | undefined>()
  const [locationId, setLocationId] = useState<string | undefined>()
  const [assigneeId, setAssigneeId] = useState<string | undefined>()
  const [priority, setPriority] = useState<Priority>(1)
  const [due, setDue] = useState<string | undefined>()
  const [another, setAnother] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setTitle('')
      setStatusId(preset?.statusId)
      setLocationId(preset?.locationId)
      setAssigneeId(preset?.assigneeId)
      setPriority(1)
      setDue(undefined)
      setTimeout(() => inputRef.current?.focus(), 80)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const status = statuses.find((s) => s.id === statusId) ?? statuses[0]
  const location = locations.find((l) => l.id === locationId)
  const assignee = people.find((p) => p.id === assigneeId)

  const submit = () => {
    const v = title.trim()
    if (!v) return
    const id = addTask({
      title: v,
      statusId: status?.id,
      locationId,
      assigneeIds: assigneeId ? [assigneeId] : [],
      priority,
      due,
    })
    toast({ kind: 'success', title: 'Task added', detail: v })
    if (another) {
      setTitle('')
      inputRef.current?.focus()
    } else {
      close()
      openTask(id)
    }
  }

  return (
    <Modal open={open} onClose={close} width={620}>
      <div className="fieldnote mb-2.5">New task</div>
      <input
        ref={inputRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            submit()
          }
        }}
        placeholder="What needs doing?"
        className="w-full bg-transparent font-display text-[22px] font-semibold tracking-tight text-ink placeholder:text-faint/70 focus:outline-none"
        aria-label="Task title"
      />

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {/* Status */}
        <Menu
          width={210}
          trigger={
            <PickerBtn active={!!statusId}>
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: swatchHex(status?.color ?? 'stone', dark) }} />
              {status?.name ?? 'Status'}
            </PickerBtn>
          }
        >
          {(closeMenu) =>
            statuses.map((s) => (
              <MenuItem key={s.id} selected={s.id === status?.id} onClick={() => { setStatusId(s.id); closeMenu() }}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: swatchHex(s.color, dark) }} />
                {s.name}
              </MenuItem>
            ))
          }
        </Menu>

        {/* Location */}
        <Menu
          width={250}
          trigger={
            <PickerBtn active={!!locationId}>
              <MapPin size={13} className={location ? 'text-pine' : 'text-faint'} />
              <span className="max-w-[130px] truncate">{location?.name ?? 'Location'}</span>
            </PickerBtn>
          }
        >
          {(closeMenu) => (
            <>
              {locationId && (
                <MenuItem onClick={() => { setLocationId(undefined); closeMenu() }}>No location</MenuItem>
              )}
              {locations.map((l) => (
                <MenuItem key={l.id} selected={l.id === locationId} onClick={() => { setLocationId(l.id); closeMenu() }}>
                  <span className="truncate">{l.name}</span>
                </MenuItem>
              ))}
              {locations.length === 0 && <div className="px-3 py-2 text-xs text-faint">No locations yet — add one in Locations.</div>}
            </>
          )}
        </Menu>

        {/* Assignee */}
        <Menu
          width={240}
          trigger={
            <PickerBtn active={!!assigneeId}>
              {assignee ? <Avatar person={assignee} size={18} /> : <Users size={13} className="text-faint" />}
              <span className="max-w-[110px] truncate">{assignee?.name.split(' ')[0] ?? 'Assign'}</span>
            </PickerBtn>
          }
        >
          {(closeMenu) => (
            <>
              {assigneeId && <MenuItem onClick={() => { setAssigneeId(undefined); closeMenu() }}>Unassigned</MenuItem>}
              {people.map((p) => (
                <MenuItem key={p.id} selected={p.id === assigneeId} onClick={() => { setAssigneeId(p.id); closeMenu() }}>
                  <Avatar person={p} size={22} />
                  <span className="truncate">{p.name}</span>
                </MenuItem>
              ))}
              {people.length === 0 && <div className="px-3 py-2 text-xs text-faint">No teammates yet — add them in Team.</div>}
            </>
          )}
        </Menu>

        {/* Priority */}
        <Menu
          width={170}
          trigger={
            <PickerBtn active={priority !== 1}>
              <Flag size={13} className={PRIORITY_META[priority].cls} />
              {PRIORITY_META[priority].label}
            </PickerBtn>
          }
        >
          {(closeMenu) =>
            ([3, 2, 1, 0] as Priority[]).map((p) => {
              const Icon = PRIORITY_META[p].icon
              return (
                <MenuItem key={p} selected={p === priority} onClick={() => { setPriority(p); closeMenu() }}>
                  <Icon size={14} className={PRIORITY_META[p].cls} />
                  {PRIORITY_META[p].label}
                </MenuItem>
              )
            })
          }
        </Menu>

        {/* Due */}
        <Menu
          width={210}
          trigger={
            <PickerBtn active={!!due}>
              <CalendarDays size={13} className={due ? 'text-pine' : 'text-faint'} />
              {due ?? 'Due date'}
            </PickerBtn>
          }
        >
          {(closeMenu) => (
            <>
              {(
                [
                  ['Today', 0],
                  ['Tomorrow', 1],
                  ['This Friday', (5 - new Date().getDay() + 7) % 7 || 7],
                  ['Next week', 7],
                ] as const
              ).map(([label, days]) => (
                <MenuItem key={label} onClick={() => { setDue(format(addDays(new Date(), days), 'yyyy-MM-dd')); closeMenu() }}>
                  {label}
                </MenuItem>
              ))}
              <div className="p-1.5">
                <input
                  type="date"
                  value={due ?? ''}
                  onChange={(e) => { setDue(e.target.value || undefined) }}
                  className="h-8 w-full rounded-lg border border-line bg-surface px-2 font-mono text-xs text-ink focus:outline-none"
                  aria-label="Pick due date"
                />
              </div>
              {due && <MenuItem onClick={() => { setDue(undefined); closeMenu() }}>Clear date</MenuItem>}
            </>
          )}
        </Menu>
      </div>

      <div className="mt-5 flex items-center gap-3 border-t border-line pt-4">
        <label className="flex cursor-pointer select-none items-center gap-2 text-[12.5px] font-semibold text-dim">
          <input
            type="checkbox"
            checked={another}
            onChange={(e) => setAnother(e.target.checked)}
            className="h-4 w-4 accent-[#1E5B45]"
          />
          Create another
        </label>
        <span className="ml-auto hidden items-center gap-1.5 text-[11.5px] font-medium text-faint sm:flex">
          <CornerDownLeft size={12} /> to save
        </span>
        <Btn variant="primary" onClick={submit} disabled={!title.trim()}>
          Add task
        </Btn>
      </div>
    </Modal>
  )
}
