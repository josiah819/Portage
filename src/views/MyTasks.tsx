import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarHeart, Columns3, Plus, Trash2 } from 'lucide-react'
import { format } from 'date-fns'
import { cn, dueInfo, plural } from '@/lib/utils'
import type { Task } from '@/types'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { EmptyArt } from '@/components/graphics'
import { Btn, CheckCircle, EmptyState, Segmented, TextInput } from '@/components/ui'
import { SectionCard, useFeature, userById, useWs } from '@/components/grow-bits'

type Bucket = 'overdue' | 'today' | 'week' | 'later' | 'someday' | 'done'
const BUCKET_LABEL: Record<Bucket, string> = {
  overdue: 'Overdue', today: 'Today', week: 'This week', later: 'Later', someday: 'No date', done: 'Done',
}

export function MyTasks() {
  const ws = useWs()
  const me = ws.me
  const tasks = useData((s) => s.tasks)
  const statuses = useData((s) => s.statuses)
  const addTask = useData((s) => s.addTask)
  const toggleDone = useData((s) => s.toggleDone)
  const deleteTasks = useData((s) => s.deleteTasks)
  const takeSnapshot = useData((s) => s.takeSnapshot)
  const restoreSnapshot = useData((s) => s.restoreSnapshot)
  const toast = useUI((s) => s.toast)
  const openTask = useUI((s) => s.openTask)
  const openMeeting = useUI((s) => s.openMeeting)
  const opsOn = useFeature('ops')

  const [scope, setScope] = useState<'mine' | 'delegated'>('mine')
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')

  const doneIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id)), [statuses])

  const mine = useMemo(() => {
    const base = scope === 'mine'
      ? tasks.filter((t) => t.assigneeIds.includes(me.id))
      : tasks.filter((t) => t.creatorId === me.id && !(t.assigneeIds.length === 1 && t.assigneeIds[0] === me.id))
    return base
  }, [tasks, me.id, scope])

  const buckets = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd')
    const weekEnd = format(new Date(Date.now() + 6 * 86400_000), 'yyyy-MM-dd')
    const out: Record<Bucket, Task[]> = { overdue: [], today: [], week: [], later: [], someday: [], done: [] }
    for (const t of mine) {
      if (doneIds.has(t.statusId)) { out.done.push(t); continue }
      if (!t.due) { out.someday.push(t); continue }
      if (t.due < today) out.overdue.push(t)
      else if (t.due === today) out.today.push(t)
      else if (t.due <= weekEnd) out.week.push(t)
      else out.later.push(t)
    }
    for (const k of Object.keys(out) as Bucket[]) out[k].sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))
    out.done = out.done.slice(0, 10)
    return out
  }, [mine, doneIds])

  const quickAdd = () => {
    const v = title.trim()
    if (!v) return
    addTask({ title: v, personal: true, assigneeIds: [me.id], due: due || undefined })
    setTitle(''); setDue('')
    toast({ kind: 'success', title: 'Task added', detail: v })
  }

  const remove = (t: Task) => {
    const snap = takeSnapshot()
    deleteTasks([t.id])
    toast({ kind: 'danger', title: 'Task deleted', detail: t.title, undo: () => restoreSnapshot(snap) })
  }

  const open = mine.filter((t) => !doneIds.has(t.statusId)).length

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={[
            { value: 'mine' as const, label: `Mine · ${open}` },
            { value: 'delegated' as const, label: 'Delegated by me' },
          ]}
          value={scope} onChange={setScope}
        />
      </div>

      {/* Quick add */}
      <SectionCard className="mb-4" pad={false}>
        <div className="flex items-center gap-2 p-2.5">
          <TextInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && quickAdd()}
            placeholder="Add a task — press Enter"
            className="border-0 shadow-none focus:ring-0"
          />
          <input
            type="date" value={due} onChange={(e) => setDue(e.target.value)}
            className="h-9 shrink-0 rounded-lg border border-line bg-surface px-2 font-mono text-[11.5px] text-dim focus:outline-none"
            aria-label="Due date"
          />
          <Btn variant="primary" size="sm" onClick={quickAdd} disabled={!title.trim()}><Plus size={15} /></Btn>
        </div>
      </SectionCard>

      {mine.length === 0 && (
        <EmptyState
          art={<EmptyArt variant="canoe" className="w-full" />}
          title={scope === 'mine' ? 'A clear deck' : 'Nothing delegated'}
          desc={scope === 'mine' ? '1:1 action items and ops assignments land here automatically.' : 'Tasks you create for teammates show up here.'}
        />
      )}

      {(Object.keys(buckets) as Bucket[]).map((b) => {
        const list = buckets[b]
        if (!list.length) return null
        return (
          <div key={b} className="mb-5">
            <p className={cn('fieldnote mb-2', b === 'overdue' && 'text-danger')}>{BUCKET_LABEL[b]} · {list.length}</p>
            <div className="space-y-1.5">
              <AnimatePresence initial={false}>
                {list.map((t) => {
                  const done = doneIds.has(t.statusId)
                  const info = t.due ? dueInfo(t.due) : null
                  const fromMeeting = !!t.sourceMeetingId
                  return (
                    <motion.div
                      key={t.id}
                      layout
                      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }}
                      className="group flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 shadow-card"
                    >
                      <CheckCircle done={done} onToggle={() => toggleDone(t.id)} size={21} />
                      <button onClick={() => openTask(t.id)} className="min-w-0 flex-1 text-left">
                        <span className={cn('block truncate text-[13.5px] font-semibold', done ? 'text-faint line-through' : 'text-ink')}>{t.title}</span>
                        <span className="mt-0.5 flex items-center gap-2 text-[10.5px] font-semibold text-faint">
                          {scope === 'delegated' && t.assigneeIds[0] && <span>for {userById(ws, t.assigneeIds[0])?.name?.split(' ')[0]}</span>}
                          {fromMeeting && (
                            <span className="inline-flex items-center gap-1 text-pine"><CalendarHeart size={10.5} /> from a 1:1</span>
                          )}
                          {!t.personal && opsOn && <span className="inline-flex items-center gap-1 text-lake"><Columns3 size={10.5} /> ops board</span>}
                        </span>
                      </button>
                      {info && !done && (
                        <span className={cn('shrink-0 font-mono text-[11px] font-bold', info.tone === 'overdue' ? 'text-danger' : info.tone === 'today' ? 'text-ember' : 'text-faint')}>
                          {info.label}
                        </span>
                      )}
                      {t.sourceMeetingId ? (
                        <button onClick={() => openMeeting(t.sourceMeetingId!)} className="hidden shrink-0 text-faint hover:text-pine group-hover:block" title="Open the 1:1">
                          <CalendarHeart size={14} />
                        </button>
                      ) : null}
                      <button onClick={() => remove(t)} className="hidden shrink-0 text-faint transition-colors hover:text-danger group-hover:block" aria-label="Delete">
                        <Trash2 size={14} />
                      </button>
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>
          </div>
        )
      })}
    </div>
  )
}
