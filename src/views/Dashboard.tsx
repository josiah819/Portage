import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { format } from 'date-fns'
import {
  ArrowRight, Award, CalendarHeart, Check, ChevronRight, Flame, ListChecks, MessagesSquare, Send, Sparkles, Target,
} from 'lucide-react'
import { cn, fieldStamp, relTime } from '@/lib/utils'
import { act, useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { post } from '@/lib/api'
import { TopoLines } from '@/components/graphics'
import { Btn, CheckCircle, CountUp, MiniBar, TextArea } from '@/components/ui'
import {
  EnpsBar, GoalStatusPill, MOODS, SectionCard, SectionHead, TrendLine, UserAvatar, UserChip,
  ValueBadge, firstName, fmtWhen, useFeature, userById, useWs,
} from '@/components/grow-bits'

function PulseCard() {
  const ws = useWs()
  const fireConfetti = useUI((s) => s.fireConfetti)
  const [mood, setMood] = useState<number | null>(null)
  const [enps, setEnps] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [expanded, setExpanded] = useState(false)
  const mine = ws.pulse.mine

  if (mine && !expanded) {
    return (
      <SectionCard className="relative overflow-hidden">
        <TopoLines className="-right-16 -top-10 h-48 w-72 text-pine opacity-[0.08]" />
        <div className="relative flex items-center gap-3">
          <span className="text-[28px]">{MOODS[mine.mood - 1]}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-bold text-ink">Pulse logged for this week</p>
            <p className="text-xs font-medium text-dim">{ws.pulse.participationThisWeek} of {ws.pulse.headcount} teammates are in · anonymous to leaders</p>
          </div>
          <Btn size="sm" onClick={() => { setMood(mine.mood); setEnps(mine.enps); setComment(mine.comment ?? ''); setExpanded(true) }}>Edit</Btn>
        </div>
      </SectionCard>
    )
  }

  const submit = () => {
    if (!mood) return
    void act(() => post('/pulse', { mood, enps, comment: comment.trim() || null }), { title: 'Pulse logged', detail: 'Thanks for the honesty — leaders only ever see averages.' }).then((ok) => {
      if (ok) { fireConfetti(); setExpanded(false) }
    })
  }

  return (
    <SectionCard className="relative overflow-hidden">
      <TopoLines className="-right-16 -top-10 h-48 w-72 text-pine opacity-[0.08]" />
      <div className="relative">
        <SectionHead title="Weekly pulse" sub="20 seconds. Anonymous. Genuinely read." />
        <div className="flex items-center justify-between gap-1 xs:justify-start xs:gap-2">
          {MOODS.map((m, i) => (
            <button
              key={m}
              onClick={() => setMood(i + 1)}
              className={cn(
                'flex h-12 w-12 items-center justify-center rounded-2xl border text-[24px] transition-all active:scale-90',
                mood === i + 1 ? 'border-pine bg-pine/10 scale-110 shadow-card' : 'border-line hover:border-faint grayscale hover:grayscale-0',
                mood && mood !== i + 1 && 'opacity-60',
              )}
              aria-label={`Mood ${i + 1} of 5`}
            >
              {m}
            </button>
          ))}
        </div>
        {mood && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="overflow-hidden">
            <p className="fieldnote mb-1.5 mt-4">How likely would you recommend working at the Woods? (0–10)</p>
            <div className="flex flex-wrap gap-1">
              {Array.from({ length: 11 }, (_, i) => (
                <button
                  key={i}
                  onClick={() => setEnps(i)}
                  className={cn(
                    'h-8 w-8 rounded-lg border font-mono text-[12px] font-bold transition-all active:scale-90',
                    enps === i ? 'border-pine bg-pine text-white dark:text-bg' : 'border-line text-dim hover:border-faint',
                  )}
                >
                  {i}
                </button>
              ))}
            </div>
            <TextArea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Anything you want leadership to hear? (optional, anonymous)" className="mt-3" />
            <div className="mt-3 flex justify-end">
              <Btn variant="primary" onClick={submit}><Send size={14} /> Log my pulse</Btn>
            </div>
          </motion.div>
        )}
      </div>
    </SectionCard>
  )
}

export function Dashboard() {
  const ws = useWs()
  const tasks = useData((s) => s.tasks)
  const statuses = useData((s) => s.statuses)
  const toggleDone = useData((s) => s.toggleDone)
  const ui = useUI()
  const me = ws.me

  const fMeetings = useFeature('meetings')
  const fGoals = useFeature('goals')
  const fKudos = useFeature('recognition')
  const fSurveys = useFeature('surveys')
  const fTasks = useFeature('tasks')
  const fCommunity = useFeature('community')
  const fFeedback = useFeature('feedback')

  const nextMeeting = useMemo(() => {
    const now = new Date().toISOString()
    return ws.meetings
      .filter((m) => m.status === 'upcoming')
      .sort((a, b) => a.date.localeCompare(b.date))
      .find((m) => m.date >= now || m.date.slice(0, 10) === now.slice(0, 10))
  }, [ws.meetings])

  const doneIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id)), [statuses])
  const myOpenTasks = useMemo(
    () => tasks
      .filter((t) => t.assigneeIds.includes(me.id) && !doneIds.has(t.statusId))
      .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))
      .slice(0, 5),
    [tasks, me.id, doneIds],
  )

  const myGoals = useMemo(() => ws.goals.filter((g) => g.ownerId === me.id && !g.archived && g.status !== 'done').slice(0, 3), [ws.goals, me.id])
  const latestKudos = ws.kudos.slice(0, 3)
  const pendingFeedback = ws.feedback.filter((f) => f.kind === 'request' && f.responderId === me.id && f.status === 'pending').length
  const announcement = ws.posts.find((p) => p.kind === 'announcement')
  const hour = new Date().getHours()
  const greeting = hour < 5 ? 'Burning the lantern late' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="mx-auto max-w-6xl">
      {/* Hero */}
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="fieldnote">{fieldStamp()}</p>
          <h1 className="mt-1.5 font-display text-[28px] font-semibold leading-tight tracking-tight text-ink md:text-[34px]">
            {greeting}, {firstName(me.name)}.
          </h1>
        </div>
        <UserAvatar user={me} size={52} className="hidden shrink-0 md:inline-flex" />
      </div>

      {/* Stat strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {fMeetings && (
          <button onClick={() => ui.setView('meetings')} className="rounded-2xl border border-line bg-surface p-3.5 text-left shadow-card transition-all hover:-translate-y-px hover:shadow-lift">
            <CalendarHeart size={17} className="text-pine" />
            <div className="mt-2 font-display text-[22px] font-semibold leading-none text-ink tabular">
              <CountUp value={ws.meetings.filter((m) => m.status === 'upcoming').length} />
            </div>
            <div className="mt-1 text-[11.5px] font-semibold text-dim">upcoming 1:1s</div>
          </button>
        )}
        {fTasks && (
          <button onClick={() => ui.setView('mytasks')} className="rounded-2xl border border-line bg-surface p-3.5 text-left shadow-card transition-all hover:-translate-y-px hover:shadow-lift">
            <ListChecks size={17} className="text-lake" />
            <div className="mt-2 font-display text-[22px] font-semibold leading-none text-ink tabular">
              <CountUp value={tasks.filter((t) => t.assigneeIds.includes(me.id) && !doneIds.has(t.statusId)).length} />
            </div>
            <div className="mt-1 text-[11.5px] font-semibold text-dim">open tasks</div>
          </button>
        )}
        {fGoals && (
          <button onClick={() => ui.setView('goals')} className="rounded-2xl border border-line bg-surface p-3.5 text-left shadow-card transition-all hover:-translate-y-px hover:shadow-lift">
            <Target size={17} className="text-gold" />
            <div className="mt-2 font-display text-[22px] font-semibold leading-none text-ink tabular">
              <CountUp value={ws.goals.filter((g) => g.ownerId === me.id && !g.archived && g.status !== 'done').length} />
            </div>
            <div className="mt-1 text-[11.5px] font-semibold text-dim">active goals</div>
          </button>
        )}
        {fFeedback && (
          <button onClick={() => ui.setView('feedback')} className="relative rounded-2xl border border-line bg-surface p-3.5 text-left shadow-card transition-all hover:-translate-y-px hover:shadow-lift">
            <MessagesSquare size={17} className="text-ember" />
            <div className="mt-2 font-display text-[22px] font-semibold leading-none text-ink tabular">
              <CountUp value={pendingFeedback} />
            </div>
            <div className="mt-1 text-[11.5px] font-semibold text-dim">feedback asks waiting</div>
            {pendingFeedback > 0 && <span className="absolute right-3 top-3 h-2 w-2 animate-pulse-dot rounded-full bg-ember" />}
          </button>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* Left column */}
        <div className="space-y-4 lg:col-span-2">
          {fSurveys && <PulseCard />}

          {fMeetings && nextMeeting && (
            <SectionCard>
              <SectionHead
                title="Next 1:1"
                action={<Btn size="sm" variant="ghost" onClick={() => ui.setView('meetings')}>All meetings <ChevronRight size={14} /></Btn>}
              />
              <button
                onClick={() => ui.openMeeting(nextMeeting.id)}
                className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition-all hover:border-faint hover:shadow-card"
              >
                <UserAvatar user={userById(ws, nextMeeting.ownerId === me.id ? nextMeeting.withId : nextMeeting.ownerId)} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold text-ink">{nextMeeting.title}</p>
                  <p className="text-xs font-medium text-dim">{fmtWhen(nextMeeting.date)} · {nextMeeting.duration} min</p>
                </div>
                <ArrowRight size={16} className="shrink-0 text-faint" />
              </button>
            </SectionCard>
          )}

          {fTasks && myOpenTasks.length > 0 && (
            <SectionCard>
              <SectionHead title="On your plate" sub="Due soonest first" action={<Btn size="sm" variant="ghost" onClick={() => ui.setView('mytasks')}>All tasks <ChevronRight size={14} /></Btn>} />
              <div className="space-y-1">
                {myOpenTasks.map((t) => (
                  <div key={t.id} className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 transition-colors hover:bg-sunken">
                    <CheckCircle done={false} onToggle={() => toggleDone(t.id)} size={20} />
                    <button className="min-w-0 flex-1 truncate text-left text-[13.5px] font-semibold text-ink" onClick={() => ui.openTask(t.id)}>
                      {t.title}
                    </button>
                    {t.due && <span className={cn('shrink-0 font-mono text-[11px] font-semibold', t.due < format(new Date(), 'yyyy-MM-dd') ? 'text-danger' : 'text-faint')}>{t.due.slice(5)}</span>}
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {fGoals && myGoals.length > 0 && (
            <SectionCard>
              <SectionHead title="Your goals" action={<Btn size="sm" variant="ghost" onClick={() => ui.setView('goals')}>All goals <ChevronRight size={14} /></Btn>} />
              <div className="space-y-3">
                {myGoals.map((g) => (
                  <button key={g.id} onClick={() => ui.openGoal(g.id)} className="block w-full rounded-xl border border-line p-3 text-left transition-all hover:border-faint hover:shadow-card">
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 truncate text-[13.5px] font-bold text-ink">{g.title}</p>
                      <GoalStatusPill status={g.status} />
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <MiniBar value={g.progress} className="flex-1" colorClass={g.status === 'risk' ? 'bg-danger' : g.status === 'behind' ? 'bg-gold' : 'bg-pine'} />
                      <span className="font-mono text-[11px] font-bold tabular text-dim">{g.progress}%</span>
                    </div>
                  </button>
                ))}
              </div>
            </SectionCard>
          )}

          {/* Team snapshot for leaders */}
          {ws.team && ws.team.length > 0 && (
            <SectionCard>
              <SectionHead title="Your team this week" sub="1:1 cadence, goals and recognition" action={<Btn size="sm" variant="ghost" onClick={() => ui.setView('insights')}>Insights <ChevronRight size={14} /></Btn>} />
              <div className="-mx-2 overflow-x-auto px-2">
                <table className="w-full min-w-[480px] text-left">
                  <thead>
                    <tr className="fieldnote">
                      <th className="pb-2 font-medium">Person</th>
                      <th className="pb-2 font-medium">Last 1:1</th>
                      <th className="pb-2 font-medium">Goals</th>
                      <th className="pb-2 font-medium">Kudos 30d</th>
                      <th className="pb-2 text-right font-medium">Pulse</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ws.team.map((t) => {
                      const u = userById(ws, t.userId)
                      return (
                        <tr key={t.userId} className="border-t border-line/70">
                          <td className="py-2"><UserChip user={u} sub={u?.title ?? undefined} onClick={() => ui.openProfile(t.userId)} /></td>
                          <td className="py-2 text-[12px] font-semibold text-dim">{t.lastMeeting ? relTime(t.lastMeeting) : <span className="text-gold">never</span>}</td>
                          <td className="py-2 text-[12px] font-semibold text-dim">
                            {t.openGoals}{t.goalsAtRisk > 0 && <span className="ml-1.5 rounded-md bg-danger/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-danger">{t.goalsAtRisk} at risk</span>}
                          </td>
                          <td className="py-2 text-[12px] font-semibold text-dim">{t.kudos30d === 0 ? <span className="text-gold">0 — send one?</span> : t.kudos30d}</td>
                          <td className="py-2 text-right">{t.pulseDoneThisWeek ? <Check size={15} className="ml-auto text-pine" /> : <span className="font-mono text-[10.5px] font-semibold text-faint">—</span>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {fKudos && (
            <SectionCard>
              <SectionHead title="Fresh kudos" action={<Btn size="sm" variant="ghost" onClick={() => ui.setView('recognition')}><Award size={14} /> Wall</Btn>} />
              <div className="space-y-3">
                {latestKudos.map((k) => {
                  const from = userById(ws, k.fromId)
                  const to = userById(ws, k.toId)
                  const value = ws.org.values.find((v) => v.id === k.valueId)
                  return (
                    <div key={k.id} className="rounded-xl border border-line p-3">
                      <div className="flex items-center gap-2">
                        <UserAvatar user={from} size={22} ring={false} />
                        <span className="min-w-0 truncate text-[12px] font-semibold text-dim">
                          <span className="text-ink">{firstName(from?.name)}</span> → <span className="text-ink">{firstName(to?.name)}</span>
                        </span>
                        <ValueBadge value={value} small className="ml-auto" />
                      </div>
                      <p className="mt-2 line-clamp-2 text-[12.5px] font-medium leading-relaxed text-dim">{k.message}</p>
                    </div>
                  )
                })}
                <Btn variant="primary" className="w-full" onClick={() => ui.setView('recognition')}>
                  <Sparkles size={15} /> Give kudos
                </Btn>
              </div>
            </SectionCard>
          )}

          {fSurveys && ws.pulse.trend.filter((t) => t.avgMood != null).length >= 2 && (
            <SectionCard>
              <SectionHead title="Camp mood" sub="Weekly average, whole org" />
              <TrendLine
                points={ws.pulse.trend.map((t) => ({ label: format(new Date(t.week + 'T12:00:00'), 'MMM d'), value: t.avgMood }))}
                min={1} max={5} height={80}
              />
            </SectionCard>
          )}

          {fCommunity && announcement && (
            <SectionCard className="relative overflow-hidden">
              <div className="absolute right-0 top-0 h-20 w-20 rounded-bl-full bg-ember/10" />
              <SectionHead title={<span className="flex items-center gap-2"><Flame size={16} className="text-ember" /> Community</span>} />
              <p className="text-[13.5px] font-bold leading-snug text-ink">{announcement.title ?? 'Announcement'}</p>
              <p className="mt-1.5 line-clamp-3 text-[12.5px] font-medium leading-relaxed text-dim">{announcement.body}</p>
              <Btn size="sm" className="mt-3" onClick={() => ui.setView('community')}>Open Community <ArrowRight size={13} /></Btn>
            </SectionCard>
          )}
        </div>
      </div>
    </div>
  )
}
