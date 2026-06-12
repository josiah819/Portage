import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, BookOpenCheck, Check, ChevronDown, Clock, GraduationCap, ShieldAlert, UserPlus } from 'lucide-react'
import { cn, plural } from '@/lib/utils'
import type { Course } from '@/types'
import { ROLE_RANK } from '@/types'
import { act } from '@/store/data'
import { useUI } from '@/store/ui'
import { post } from '@/lib/api'
import { EmptyArt } from '@/components/graphics'
import { Btn, EmptyState, MiniBar, ProgressRing, Segmented } from '@/components/ui'
import { PersonPicker, SectionCard, UserAvatar, firstName, userById, useWs } from '@/components/grow-bits'

function CourseDetail({ course, onBack }: { course: Course; onBack: () => void }) {
  const ws = useWs()
  const fireConfetti = useUI((s) => s.fireConfetti)
  const me = ws.me
  const canAssign = ROLE_RANK[me.role] >= 1
  const enrollment = ws.enrollments.find((e) => e.courseId === course.id && e.userId === me.id)
  const done = new Set(enrollment?.progress ?? [])
  const [openModule, setOpenModule] = useState<string | null>(course.modules.find((m) => !done.has(m.id))?.id ?? course.modules[0]?.id ?? null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const pct = course.modules.length ? Math.round((done.size / course.modules.length) * 100) : 0
  const assigner = userById(ws, enrollment?.assignedBy)

  const toggleModule = (moduleId: string) => {
    const willComplete = !done.has(moduleId) && done.size + 1 === course.modules.length
    void act(() => post('/learning/progress', { courseId: course.id, moduleId })).then((ok) => {
      if (ok && willComplete) fireConfetti()
      if (ok && !done.has(moduleId)) {
        const next = course.modules.find((m) => m.id !== moduleId && !done.has(m.id))
        if (next) setOpenModule(next.id)
      }
    })
  }

  const assign = (ids: string[]) => {
    for (const id of ids) void act(() => post('/learning/enroll', { courseId: course.id, userId: id }), { title: 'Course assigned' })
  }

  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-dim transition-colors hover:text-ink">
        <ArrowLeft size={15} /> Learning library
      </button>

      <SectionCard className="relative overflow-hidden">
        <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-pine/[0.06]" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-pine/10 text-[30px]">{course.emoji ?? '📘'}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[21px] font-semibold tracking-tight text-ink">{course.title}</h1>
              {course.required && <span className="inline-flex items-center gap-1 rounded-full bg-ember/12 bg-ember/10 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-ember"><ShieldAlert size={11} /> Required</span>}
            </div>
            <p className="mt-1 text-[13px] font-medium leading-relaxed text-dim">{course.descr}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-faint">
              <span className="inline-flex items-center gap-1"><Clock size={11} /> {course.minutes} min</span>
              <span>{course.category}</span>
              {assigner && <span>assigned by {firstName(assigner.name)}</span>}
            </p>
          </div>
          <div className="relative shrink-0">
            <ProgressRing value={pct} size={62} stroke={5.5} />
            <span className="absolute inset-0 flex items-center justify-center font-mono text-[12px] font-bold tabular text-ink">{pct}%</span>
          </div>
        </div>
        {canAssign && (
          <div className="relative mt-3 border-t border-line pt-3">
            <Btn size="sm" variant="outline" onClick={() => setPickerOpen(true)}><UserPlus size={14} /> Assign to teammates</Btn>
          </div>
        )}
      </SectionCard>

      <div className="mt-4 space-y-2.5">
        {course.modules.map((m, i) => {
          const isDone = done.has(m.id)
          const isOpen = openModule === m.id
          return (
            <SectionCard key={m.id} pad={false} className={cn(isOpen && 'ring-1 ring-pine/30')}>
              <button onClick={() => setOpenModule(isOpen ? null : m.id)} className="flex w-full items-center gap-3 p-4 text-left">
                <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[12px] font-bold transition-colors', isDone ? 'bg-pine text-white dark:text-bg' : 'bg-sunken text-dim')}>
                  {isDone ? <Check size={14} strokeWidth={3.4} /> : i + 1}
                </span>
                <span className={cn('min-w-0 flex-1 text-[14px] font-bold', isDone ? 'text-faint' : 'text-ink')}>{m.title}</span>
                <ChevronDown size={16} className={cn('shrink-0 text-faint transition-transform', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="overflow-hidden">
                  <div className="border-t border-line px-4 pb-4 pt-3.5 md:px-5">
                    {m.content.split('\n\n').map((para, j) => (
                      <p key={j} className={cn('text-[13.5px] font-medium leading-relaxed text-dim [&:not(:first-child)]:mt-2.5', para.startsWith('**Try this') && 'rounded-xl bg-gold/[0.09] p-3 text-ink')}>
                        {para.replace(/\*\*(.*?)\*\*/g, '$1')}
                      </p>
                    ))}
                    <Btn variant={isDone ? 'soft' : 'primary'} size="sm" className="mt-4" onClick={() => toggleModule(m.id)}>
                      {isDone ? 'Mark unfinished' : <><Check size={14} /> Mark complete</>}
                    </Btn>
                  </div>
                </motion.div>
              )}
            </SectionCard>
          )
        })}
      </div>

      <PersonPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={assign} multi exclude={[me.id]} title="Assign this course to…" />
    </div>
  )
}

export function Learning() {
  const ws = useWs()
  const me = ws.me
  const detailId = useUI((s) => s.courseDetailId)
  const openCourse = useUI((s) => s.openCourse)
  const [tab, setTab] = useState<'mine' | 'library'>('mine')

  const detail = ws.courses.find((c) => c.id === detailId)
  if (detail) return <CourseDetail course={detail} onBack={() => openCourse(null)} />

  const myEnrollments = ws.enrollments.filter((e) => e.userId === me.id)
  const enrolledIds = new Set(myEnrollments.map((e) => e.courseId))
  const list = tab === 'mine' ? ws.courses.filter((c) => enrolledIds.has(c.id)) : ws.courses

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4">
        <Segmented
          options={[
            { value: 'mine' as const, label: `My learning · ${myEnrollments.length}` },
            { value: 'library' as const, label: 'Library' },
          ]}
          value={tab} onChange={setTab}
        />
      </div>

      {!list.length && (
        <EmptyState
          art={<EmptyArt variant="cabin" className="w-full" />}
          title="Nothing here yet"
          desc="Browse the library and start a course — most take less than an hour."
          action={<Btn variant="primary" onClick={() => setTab('library')}><GraduationCap size={15} /> Open the library</Btn>}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c, i) => {
          const en = myEnrollments.find((e) => e.courseId === c.id)
          const pct = en && c.modules.length ? Math.round((en.progress.length / c.modules.length) * 100) : 0
          return (
            <motion.button
              key={c.id}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.05, 0.3) }}
              onClick={() => openCourse(c.id)}
              className="rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition-all hover:-translate-y-px hover:border-faint hover:shadow-lift"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pine/[0.08] text-[24px]">{c.emoji ?? '📘'}</span>
                {c.required && <span className="rounded-full bg-ember/10 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-ember">Required</span>}
              </div>
              <h3 className="mt-3 line-clamp-2 text-[14.5px] font-bold leading-snug text-ink">{c.title}</h3>
              <p className="mt-1 line-clamp-2 text-[12px] font-medium leading-relaxed text-dim">{c.descr}</p>
              <div className="mt-3 flex items-center gap-2 font-mono text-[10.5px] text-faint">
                <Clock size={11} /> {c.minutes}m · {plural(c.modules.length, 'module')}
              </div>
              {en && (
                <div className="mt-2.5 flex items-center gap-2">
                  <MiniBar value={pct} className="flex-1" />
                  {en.completedAt
                    ? <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold text-pine"><BookOpenCheck size={12} /> done</span>
                    : <span className="font-mono text-[10.5px] font-bold tabular text-dim">{pct}%</span>}
                </div>
              )}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}
