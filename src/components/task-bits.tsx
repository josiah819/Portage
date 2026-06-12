import { memo } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle, CalendarDays, ChevronDown, ChevronsUp, Equal, Flame, ListChecks, MapPin,
} from 'lucide-react'
import { cn, dueInfo, swatchHex } from '@/lib/utils'
import type { Loc, Person, Priority, Status, Task } from '@/types'
import { Avatar, AvatarStack, useResolvedDark } from './ui'

// ─── Status ───────────────────────────────────────────────────────────────────

export function StatusDot({ status, size = 8 }: { status: Status; size?: number }) {
  const dark = useResolvedDark()
  return (
    <span
      className="inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, backgroundColor: swatchHex(status.color, dark) }}
    />
  )
}

export function StatusPill({ status, className }: { status: Status; className?: string }) {
  const dark = useResolvedDark()
  const hex = swatchHex(status.color, dark)
  return (
    <span
      className={cn('inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold', className)}
      style={{ backgroundColor: `${hex}1f`, color: hex }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: hex }} />
      {status.name}
    </span>
  )
}

// ─── Priority ─────────────────────────────────────────────────────────────────

export const PRIORITY_META: Record<Priority, { label: string; icon: typeof Flame; cls: string }> = {
  0: { label: 'Low', icon: ChevronDown, cls: 'text-faint' },
  1: { label: 'Medium', icon: Equal, cls: 'text-lake' },
  2: { label: 'High', icon: ChevronsUp, cls: 'text-gold' },
  3: { label: 'Urgent', icon: Flame, cls: 'text-ember' },
}

export function PriorityFlag({ p, withLabel, className }: { p: Priority; withLabel?: boolean; className?: string }) {
  const meta = PRIORITY_META[p]
  const Icon = meta.icon
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-bold', meta.cls, className)} title={`${meta.label} priority`}>
      <Icon size={14} strokeWidth={2.6} />
      {withLabel && meta.label}
    </span>
  )
}

// ─── Due date ─────────────────────────────────────────────────────────────────

export function DueBadge({ task, done, className }: { task: Task; done: boolean; className?: string }) {
  if (!task.due) return null
  const info = dueInfo(task.due)
  const tone = done ? 'normal' : info.tone
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-mono text-[11px] font-semibold tabular',
        tone === 'overdue' && 'text-danger',
        tone === 'today' && 'text-ember',
        tone === 'soon' && 'text-gold',
        tone === 'normal' && 'text-faint',
        className,
      )}
      title={`Due ${task.due}`}
    >
      {tone === 'overdue' ? <AlertTriangle size={12} strokeWidth={2.6} /> : <CalendarDays size={12} strokeWidth={2.4} />}
      {info.label}
    </span>
  )
}

// ─── Small bits ───────────────────────────────────────────────────────────────

export function LocationTag({ loc, className }: { loc?: Loc; className?: string }) {
  if (!loc) return null
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1 text-[11.5px] font-semibold text-dim', className)}>
      <MapPin size={12} className="shrink-0 text-faint" strokeWidth={2.4} />
      <span className="truncate">{loc.name}</span>
    </span>
  )
}

export function ChecklistMeter({ task, className }: { task: Task; className?: string }) {
  if (task.checklist.length === 0) return null
  const done = task.checklist.filter((c) => c.done).length
  const all = done === task.checklist.length
  return (
    <span className={cn('inline-flex items-center gap-1 font-mono text-[11px] font-semibold tabular', all ? 'text-pine' : 'text-faint', className)}>
      <ListChecks size={12.5} strokeWidth={2.4} />
      {done}/{task.checklist.length}
    </span>
  )
}

export function TagChip({ tag, className }: { tag: string; className?: string }) {
  return (
    <span className={cn('inline-flex h-5 items-center rounded-md bg-sunken px-1.5 font-mono text-[10.5px] font-medium text-dim', className)}>
      #{tag}
    </span>
  )
}

// ─── Board card ───────────────────────────────────────────────────────────────

export const TaskCard = memo(function TaskCard({
  task,
  location,
  assignees,
  done,
  onOpen,
  dragging,
  ghost,
  onPointerDown,
}: {
  task: Task
  location?: Loc
  assignees: Person[]
  done: boolean
  onOpen?: () => void
  dragging?: boolean
  /** Render as the floating drag ghost: no layout animation, lifted styling. */
  ghost?: boolean
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void
}) {
  return (
    <motion.div
      layout={ghost ? false : 'position'}
      layoutId={ghost ? undefined : `card-${task.id}`}
      transition={{ type: 'spring', bounce: 0.16, duration: 0.42 }}
      data-card={ghost ? undefined : task.id}
      onPointerDown={onPointerDown}
      onClick={onOpen}
      className={cn(
        'group cursor-pointer touch-manipulation select-none rounded-xl border border-line bg-surface p-3 shadow-card transition-[box-shadow,border-color,opacity] duration-150',
        !ghost && !dragging && 'hover:-translate-y-px hover:border-faint/70 hover:shadow-lift transition-[box-shadow,border-color,opacity,transform]',
        dragging && 'pointer-events-none border-dashed opacity-30',
        ghost && 'pointer-events-none rotate-[2.5deg] scale-[1.045] cursor-grabbing shadow-ghost',
        done && 'opacity-65',
      )}
    >
      <div className="flex items-start gap-2">
        <p className={cn('min-w-0 flex-1 text-[13.5px] font-semibold leading-snug text-ink', done && 'line-through decoration-faint/60 decoration-[1.5px]')}>
          {task.title}
        </p>
        {task.priority > 0 && <PriorityFlag p={task.priority} className="mt-0.5" />}
      </div>

      {(location || task.due || task.checklist.length > 0 || task.tags.length > 0 || assignees.length > 0) && (
        <div className="mt-2.5 flex items-center gap-2.5">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
            <LocationTag loc={location} className="max-w-[150px]" />
            <DueBadge task={task} done={done} />
            <ChecklistMeter task={task} />
            {task.tags.slice(0, 2).map((t) => (
              <TagChip key={t} tag={t} />
            ))}
          </div>
          <AvatarStack people={assignees} size={22} max={3} />
        </div>
      )}
    </motion.div>
  )
})
