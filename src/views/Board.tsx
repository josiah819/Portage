import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Plus, X } from 'lucide-react'
import { cn, swatchHex, STATUS_SWATCHES } from '@/lib/utils'
import type { Status, Task } from '@/types'
import { tasksInStatus, useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { TaskCard } from '@/components/task-bits'
import { EmptyArt } from '@/components/graphics'
import { Btn, EmptyState, useResolvedDark } from '@/components/ui'

interface DragState {
  taskId: string
  fromStatus: string
  w: number
  h: number
  x: number
  y: number
  dx: number
  dy: number
  overStatus: string
  overIndex: number
}

export function Board() {
  const { statuses, tasks, locations, people, moveTask, addStatus } = useData()
  const { openTask, openQuickAdd, setImportOpen } = useUI()
  const dark = useResolvedDark()

  const [drag, setDrag] = useState<DragState | null>(null)
  const dragRef = useRef<DragState | null>(null)
  dragRef.current = drag
  const colRefs = useRef(new Map<string, HTMLDivElement>())
  const bodyRefs = useRef(new Map<string, HTMLDivElement>())
  const scrollerRef = useRef<HTMLDivElement>(null)
  const suppressClick = useRef(false)
  const pending = useRef<{
    taskId: string
    fromStatus: string
    startX: number
    startY: number
    w: number
    h: number
    dx: number
    dy: number
    timer: number | null
    started: boolean
  } | null>(null)

  const doneKinds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id)), [statuses])
  const columns = useMemo(
    () => statuses.map((st) => ({ status: st, items: tasksInStatus(tasks, st.id) })),
    [statuses, tasks],
  )
  const locOf = useCallback((t: Task) => locations.find((l) => l.id === t.locationId), [locations])
  const peopleOf = useCallback((t: Task) => people.filter((p) => t.assigneeIds.includes(p.id)), [people])
  const dragTask = drag ? tasks.find((t) => t.id === drag.taskId) : undefined

  // ─── Hit-testing ────────────────────────────────────────────────────────────

  const computeOver = useCallback((px: number, py: number, taskId: string): { status: string; index: number } | null => {
    for (const [statusId, el] of colRefs.current) {
      const r = el.getBoundingClientRect()
      if (px < r.left || px > r.right) continue
      const body = bodyRefs.current.get(statusId)
      if (!body) return { status: statusId, index: 0 }
      const cards = [...body.querySelectorAll<HTMLElement>('[data-card]')].filter(
        (c) => c.dataset.card !== taskId,
      )
      let index = cards.length
      for (let i = 0; i < cards.length; i++) {
        const cr = cards[i].getBoundingClientRect()
        if (py < cr.top + cr.height / 2) {
          index = i
          break
        }
      }
      return { status: statusId, index }
    }
    return null
  }, [])

  // ─── Drag lifecycle ─────────────────────────────────────────────────────────

  const beginDrag = useCallback((x: number, y: number) => {
    const p = pending.current
    if (!p || p.started) return
    p.started = true
    suppressClick.current = true
    document.body.classList.add('is-dragging')
    const over = computeOver(x, y, p.taskId)
    setDrag({
      taskId: p.taskId,
      fromStatus: p.fromStatus,
      w: p.w,
      h: p.h,
      x,
      y,
      dx: p.dx,
      dy: p.dy,
      overStatus: over?.status ?? p.fromStatus,
      overIndex: over?.index ?? 0,
    })
  }, [computeOver])

  const endDrag = useCallback((commit: boolean) => {
    const d = dragRef.current
    if (d && commit) {
      const list = tasksInStatus(useData.getState().tasks, d.overStatus).filter((t) => t.id !== d.taskId)
      const before = list[d.overIndex - 1]?.order
      const after = list[d.overIndex]?.order
      moveTask(d.taskId, d.overStatus, before, after)
    }
    pending.current?.timer && window.clearTimeout(pending.current.timer)
    pending.current = null
    document.body.classList.remove('is-dragging')
    setDrag(null)
    window.setTimeout(() => (suppressClick.current = false), 50)
  }, [moveTask])

  useEffect(() => {
    const prevent = (e: TouchEvent) => {
      if (dragRef.current || pending.current?.started) e.preventDefault()
    }
    const onMove = (e: PointerEvent) => {
      const p = pending.current
      if (!p) return
      if (!p.started) {
        const dist = Math.hypot(e.clientX - p.startX, e.clientY - p.startY)
        if (e.pointerType === 'touch') {
          if (dist > 12 && p.timer) {
            // user is scrolling — abandon the hold
            window.clearTimeout(p.timer)
            pending.current = null
          }
        } else if (dist > 5) {
          beginDrag(e.clientX, e.clientY)
        }
        return
      }
      const over = computeOver(e.clientX, e.clientY, p.taskId)
      setDrag((d) =>
        d
          ? {
              ...d,
              x: e.clientX,
              y: e.clientY,
              overStatus: over?.status ?? d.overStatus,
              overIndex: over?.index ?? d.overIndex,
            }
          : d,
      )
      // Edge auto-scroll (horizontal scroller + column bodies)
      const sc = scrollerRef.current
      if (sc) {
        const r = sc.getBoundingClientRect()
        if (e.clientX > r.right - 56) sc.scrollLeft += 14
        else if (e.clientX < r.left + 56) sc.scrollLeft -= 14
      }
      const body = over ? bodyRefs.current.get(over.status) : null
      if (body) {
        const br = body.getBoundingClientRect()
        if (e.clientY > br.bottom - 64) body.scrollTop += 10
        else if (e.clientY < br.top + 64) body.scrollTop -= 10
      }
    }
    const onUp = () => {
      if (pending.current?.started) endDrag(true)
      else if (pending.current) {
        pending.current.timer && window.clearTimeout(pending.current.timer)
        pending.current = null
      }
    }
    const onCancel = () => endDrag(false)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    document.addEventListener('touchmove', prevent, { passive: false })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      document.removeEventListener('touchmove', prevent)
    }
  }, [beginDrag, computeOver, endDrag])

  const onCardPointerDown = (task: Task) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const el = (e.currentTarget as HTMLElement)
    const r = el.getBoundingClientRect()
    pending.current = {
      taskId: task.id,
      fromStatus: task.statusId,
      startX: e.clientX,
      startY: e.clientY,
      w: r.width,
      h: r.height,
      dx: e.clientX - r.left,
      dy: e.clientY - r.top,
      timer: null,
      started: false,
    }
    if (e.pointerType === 'touch') {
      pending.current.timer = window.setTimeout(() => {
        if (pending.current && !pending.current.started) {
          if (navigator.vibrate) navigator.vibrate(8)
          beginDrag(pending.current.startX, pending.current.startY)
        }
      }, 240)
    }
  }

  if (tasks.length === 0 && statuses.length <= 4) {
    return (
      <div className="mx-auto max-w-2xl pt-10">
        <EmptyState
          art={<EmptyArt variant="campfire" className="w-full" />}
          title="The board is waiting"
          desc="Tasks you add will appear here as cards you can drag between columns — even from your phone."
          action={
            <div className="flex gap-2">
              <Btn variant="primary" onClick={() => openQuickAdd()}>
                <Plus size={16} /> New task
              </Btn>
              <Btn variant="outline" onClick={() => setImportOpen(true)}>Translate my sheet</Btn>
            </div>
          }
        />
      </div>
    )
  }

  return (
    <div className="-mx-4 -mt-1 md:-mx-7">
      <div
        ref={scrollerRef}
        className="flex h-[calc(100dvh-130px)] snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 pt-1 [scroll-padding-left:16px] md:h-[calc(100dvh-110px)] md:snap-none md:gap-4 md:px-7"
      >
        {columns.map(({ status, items }) => {
          const isOver = drag?.overStatus === status.id
          const visible = drag ? items.filter((t) => t.id !== drag.taskId) : items
          const hex = swatchHex(status.color, dark)
          const isDone = doneKinds.has(status.id)
          return (
            <div
              key={status.id}
              ref={(el) => { el ? colRefs.current.set(status.id, el) : colRefs.current.delete(status.id) }}
              className={cn(
                'flex h-full w-[84vw] shrink-0 snap-start flex-col rounded-2xl border bg-sunken/55 transition-colors duration-150 xs:w-[70vw] sm:w-[330px] md:w-[300px]',
                isOver ? 'border-pine/50 bg-pine/[0.06]' : 'border-line/70',
              )}
            >
              <header className="flex items-center gap-2 px-3.5 pb-2 pt-3">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: hex }} />
                <h3 className="text-[13.5px] font-bold text-ink">{status.name}</h3>
                <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[10.5px] font-semibold text-dim shadow-card tabular">
                  {items.length}
                </span>
                <button
                  onClick={() => openQuickAdd({ statusId: status.id })}
                  className="ml-auto flex h-7 w-7 items-center justify-center rounded-lg text-faint transition-colors hover:bg-surface hover:text-ink"
                  aria-label={`Add task to ${status.name}`}
                >
                  <Plus size={16} strokeWidth={2.5} />
                </button>
              </header>

              <div
                ref={(el) => { el ? bodyRefs.current.set(status.id, el) : bodyRefs.current.delete(status.id) }}
                className="flex-1 space-y-2 overflow-y-auto overscroll-contain px-2.5 pb-3 pt-1"
              >
                {visible.length === 0 && !isOver && (
                  <button
                    onClick={() => openQuickAdd({ statusId: status.id })}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-5 text-xs font-semibold text-faint transition-colors hover:border-faint hover:text-dim"
                  >
                    <Plus size={13} /> {isDone ? 'Nothing here yet' : 'Add a task'}
                  </button>
                )}
                {(() => {
                  const out: React.ReactNode[] = []
                  const placeholder = (
                    <motion.div
                      key="__ph"
                      layout
                      layoutId="__placeholder"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ type: 'spring', bounce: 0.18, duration: 0.32 }}
                      className="rounded-xl border-2 border-dashed border-pine/45 bg-pine/[0.07]"
                      style={{ height: drag?.h ?? 64 }}
                    />
                  )
                  visible.forEach((t, i) => {
                    if (isOver && drag && i === drag.overIndex) out.push(placeholder)
                    out.push(
                      <TaskCard
                        key={t.id}
                        task={t}
                        location={locOf(t)}
                        assignees={peopleOf(t)}
                        done={isDone}
                        dragging={false}
                        onOpen={() => { if (!suppressClick.current) openTask(t.id) }}
                        onPointerDown={onCardPointerDown(t)}
                      />,
                    )
                  })
                  if (isOver && drag && drag.overIndex >= visible.length) out.push(placeholder)
                  return out
                })()}
              </div>
            </div>
          )
        })}

        <NewColumn onAdd={(name) => {
          const used = statuses.map((s) => s.color)
          const free = Object.keys(STATUS_SWATCHES).find((k) => !used.includes(k)) ?? 'plum'
          addStatus({ name, color: free, kind: 'open' })
        }} />
      </div>

      {/* Drag ghost */}
      {createPortal(
        <AnimatePresence>
          {drag && dragTask && (
            <motion.div
              key="ghost"
              initial={false}
              className="pointer-events-none fixed z-[75]"
              style={{ width: drag.w, left: drag.x - drag.dx, top: drag.y - drag.dy }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
            >
              <TaskCard
                task={dragTask}
                location={locOf(dragTask)}
                assignees={peopleOf(dragTask)}
                done={doneKinds.has(dragTask.statusId)}
                ghost
              />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  )
}

function NewColumn({ onAdd }: { onAdd: (name: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const submit = () => {
    if (name.trim()) onAdd(name.trim())
    setName('')
    setEditing(false)
  }
  return (
    <div className="w-[64vw] shrink-0 snap-start pt-1 xs:w-[56vw] sm:w-[240px]">
      {editing ? (
        <div className="rounded-2xl border border-line bg-surface p-2.5 shadow-card">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit()
              if (e.key === 'Escape') setEditing(false)
            }}
            placeholder="Column name…"
            className="h-9 w-full rounded-lg border border-line bg-bg px-2.5 text-sm font-semibold text-ink focus:border-pine/60 focus:outline-none"
          />
          <div className="mt-2 flex gap-1.5">
            <button onClick={submit} className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-pine text-xs font-bold text-white dark:text-bg">
              <Check size={13} strokeWidth={3} /> Add
            </button>
            <button onClick={() => setEditing(false)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-sunken text-dim">
              <X size={14} />
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setEditing(true)}
          className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line text-[13px] font-semibold text-faint transition-colors hover:border-faint hover:text-dim"
        >
          <Plus size={15} /> Add column
        </button>
      )}
    </div>
  )
}
