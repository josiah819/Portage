import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { AlertTriangle, Award, CalendarHeart, GraduationCap, RefreshCw, ShieldCheck, Target } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { InsightsData } from '@/types'
import { ROLE_RANK } from '@/types'
import { get } from '@/lib/api'
import { useUI } from '@/store/ui'
import { Btn, Segmented } from '@/components/ui'
import { EnpsBar, ScoreBar, SectionCard, SectionHead, StatTile, TrendLine, useWs } from '@/components/grow-bits'

export function Insights() {
  const ws = useWs()
  const ui = useUI()
  const me = ws.me
  const isDirector = ROLE_RANK[me.role] >= 2
  const hasTeam = ws.users.some((u) => u.managerId === me.id && u.active)
  const [scope, setScope] = useState<'team' | 'dept' | 'org'>(hasTeam ? 'team' : 'org')
  const [dept, setDept] = useState(me.dept ?? ws.org.departments[0])
  const [data, setData] = useState<InsightsData | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = () => {
    setLoading(true)
    setErr(null)
    get<InsightsData>(`/insights?scope=${scope}${scope === 'dept' ? `&dept=${encodeURIComponent(dept)}` : ''}`)
      .then(setData)
      .catch((e) => { setErr(e instanceof Error ? e.message : 'Couldn’t load insights'); setData(null) })
      .finally(() => setLoading(false))
  }
  useEffect(load, [scope, dept]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          options={[
            ...(hasTeam ? [{ value: 'team' as const, label: 'My team' }] : []),
            ...(isDirector ? [{ value: 'dept' as const, label: 'Department' }, { value: 'org' as const, label: 'Whole org' }] : []),
          ]}
          value={scope} onChange={setScope}
        />
        {scope === 'dept' && (
          <select
            value={dept} onChange={(e) => setDept(e.target.value)}
            className="h-9 rounded-xl border border-line bg-surface px-3 text-[13px] font-semibold text-ink focus:outline-none"
          >
            {ws.org.departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        )}
        <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-faint">
          <ShieldCheck size={12} className="text-pine" /> groups under {data?.minGroup ?? 3} stay anonymous
        </span>
        <Btn size="sm" variant="ghost" onClick={load}><RefreshCw size={13} className={cn(loading && 'animate-spin')} /></Btn>
      </div>

      {err && <p className="rounded-xl bg-danger/10 p-4 text-[13px] font-semibold text-danger">{err}</p>}
      {!data && !err && <p className="py-16 text-center text-sm font-medium text-faint">Reading the trail signs…</p>}

      {data && (
        <>
          {/* KPI strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label="Engagement"
              value={data.engagement && !data.engagement.tooSmall ? `${data.engagement.overall}%` : '—'}
              sub={data.engagement?.tooSmall ? 'group too small' : data.engagement ? `${data.engagement.surveyTitle.split(' ').slice(0, 2).join(' ')} · ${data.engagement.participation}% in` : 'no surveys yet'}
              tone={data.engagement && !data.engagement.tooSmall && (data.engagement.overall ?? 0) >= 75 ? 'pine' : 'ink'}
            />
            <StatTile
              label="1:1 consistency"
              value={data.oneOnOne.pct != null ? `${data.oneOnOne.pct}%` : '—'}
              sub={`${data.oneOnOne.total - data.oneOnOne.missingCount}/${data.oneOnOne.total} pairs met in 35 days`}
              tone={data.oneOnOne.pct != null && data.oneOnOne.pct >= 80 ? 'pine' : data.oneOnOne.pct != null && data.oneOnOne.pct < 50 ? 'danger' : 'ink'}
            />
            <StatTile
              label="Goals on track"
              value={data.goals.total ? `${Math.round(((data.goals.on + data.goals.done) / data.goals.total) * 100)}%` : '—'}
              sub={`${data.goals.total} goals · ${data.goals.avgProgress}% avg progress`}
            />
            <StatTile
              label="Kudos · 30 days"
              value={data.recognition.sent30d}
              sub={data.recognition.noKudosCount > 0 ? `${data.recognition.noKudosCount} ${data.recognition.noKudosCount === 1 ? 'person' : 'people'} uncelebrated` : 'everyone celebrated 🎉'}
              tone={data.recognition.noKudosCount === 0 ? 'pine' : 'ink'}
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <SectionCard>
              <SectionHead title="Mood trend" sub={`${data.label} · weekly pulse average`} />
              <TrendLine
                points={data.moodTrend.map((m) => ({ label: format(new Date(m.week + 'T12:00:00'), 'MMM d'), value: m.avg }))}
                min={1} max={5} height={110}
              />
              <div className="mt-3 flex items-center justify-between text-[11.5px] font-semibold text-dim">
                <span>This week: {data.pulseParticipation}% participation</span>
                {data.lowMoodCount != null && data.lowMoodCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-gold"><AlertTriangle size={12} /> {data.lowMoodCount} rated ≤2 (anonymous)</span>
                )}
              </div>
            </SectionCard>

            <SectionCard>
              <SectionHead title="Would they recommend the Woods?" />
              <EnpsBar enps={data.enps} />
              <div className="mt-4 border-t border-line pt-3.5">
                <p className="fieldnote mb-2">Feedback volume · 8 weeks</p>
                <div className="flex h-14 items-end gap-1">
                  {data.feedbackTrend.map((f) => {
                    const max = Math.max(1, ...data.feedbackTrend.map((x) => x.count))
                    return (
                      <div key={f.week} className="flex-1" title={`${f.week}: ${f.count}`}>
                        <div className="w-full rounded-t-md bg-lake/70 transition-all" style={{ height: `${Math.max(6, (f.count / max) * 56)}px`, opacity: f.count ? 1 : 0.25 }} />
                      </div>
                    )
                  })}
                </div>
              </div>
            </SectionCard>

            {data.engagement && !data.engagement.tooSmall && data.engagement.categories && (
              <SectionCard>
                <SectionHead title="Engagement by category" sub={data.engagement.surveyTitle} />
                <div className="space-y-3.5">
                  {data.engagement.categories.map((c) => (
                    <ScoreBar key={c.cat} label={c.cat} value={c.score} barClass={(c.score ?? 0) >= 75 ? 'bg-pine' : (c.score ?? 0) >= 60 ? 'bg-gold' : 'bg-danger'} />
                  ))}
                </div>
              </SectionCard>
            )}

            <SectionCard>
              <SectionHead title={<span className="flex items-center gap-2"><Target size={15} className="text-gold" /> Goals needing attention</span>} />
              {!data.goals.atRisk.length && <p className="text-[12.5px] font-medium text-faint">Nothing behind or at risk. Smooth water.</p>}
              <div className="space-y-2">
                {data.goals.atRisk.map((g) => (
                  <button key={g.id} onClick={() => ui.openGoal(g.id)} className="flex w-full items-center gap-3 rounded-xl border border-line p-2.5 text-left transition-all hover:border-faint">
                    <span className={cn('h-2 w-2 shrink-0 rounded-full', g.status === 'risk' ? 'bg-danger' : 'bg-gold')} />
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">{g.title}</span>
                    <span className="shrink-0 font-mono text-[11px] font-bold tabular text-dim">{g.progress}%</span>
                  </button>
                ))}
              </div>

              {data.oneOnOne.missing && data.oneOnOne.missing.length > 0 && (
                <>
                  <p className="fieldnote mb-2 mt-4 flex items-center gap-1.5"><CalendarHeart size={12} /> No 1:1 in 35 days</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.oneOnOne.missing.map((m) => (
                      <button key={m.userId} onClick={() => ui.openProfile(m.userId)} className="rounded-full border border-gold/40 bg-gold/10 px-2.5 py-1 text-[11.5px] font-bold text-gold">
                        {m.name}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </SectionCard>

            <SectionCard>
              <SectionHead title={<span className="flex items-center gap-2"><Award size={15} className="text-pine" /> Recognition</span>} sub="Last 30 days" />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="fieldnote mb-1.5">Most celebrated</p>
                  {data.recognition.topReceivers.slice(0, 4).map((r) => (
                    <div key={r.userId} className="flex items-baseline justify-between py-0.5 text-[12.5px]">
                      <span className="font-semibold text-ink">{r.name}</span>
                      <span className="font-mono font-bold tabular text-gold">{r.count}</span>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="fieldnote mb-1.5">Most generous</p>
                  {data.recognition.topGivers.slice(0, 4).map((r) => (
                    <div key={r.userId} className="flex items-baseline justify-between py-0.5 text-[12.5px]">
                      <span className="font-semibold text-ink">{r.name}</span>
                      <span className="font-mono font-bold tabular text-pine">{r.count}</span>
                    </div>
                  ))}
                </div>
              </div>
              {data.recognition.noKudos30d && data.recognition.noKudos30d.length > 0 && (
                <>
                  <p className="fieldnote mb-1.5 mt-3.5">Recognition gaps — send one today</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.recognition.noKudos30d.map((m) => (
                      <button key={m.userId} onClick={() => ui.setView('recognition')} className="rounded-full border border-line px-2.5 py-1 text-[11.5px] font-bold text-dim hover:border-faint">
                        {m.name}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </SectionCard>

            <SectionCard>
              <SectionHead title={<span className="flex items-center gap-2"><GraduationCap size={15} className="text-lake" /> Learning</span>} />
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-sunken/60 p-3">
                  <p className="font-display text-[22px] font-semibold tabular text-ink">{data.learning.enrolled}</p>
                  <p className="text-[10.5px] font-bold text-faint">enrollments</p>
                </div>
                <div className="rounded-xl bg-sunken/60 p-3">
                  <p className="font-display text-[22px] font-semibold tabular text-ink">{data.learning.completed}</p>
                  <p className="text-[10.5px] font-bold text-faint">completed</p>
                </div>
                <div className="rounded-xl bg-sunken/60 p-3">
                  <p className={cn('font-display text-[22px] font-semibold tabular', (data.learning.requiredCompliance ?? 0) >= 90 ? 'text-pine' : 'text-gold')}>
                    {data.learning.requiredCompliance != null ? `${data.learning.requiredCompliance}%` : '—'}
                  </p>
                  <p className="text-[10.5px] font-bold text-faint">safeguarding done</p>
                </div>
              </div>
            </SectionCard>
          </div>

          <p className="mt-6 text-center font-mono text-[10px] uppercase tracking-[0.13em] text-faint">
            {data.label} · {data.headcount} people · generated {format(new Date(data.generatedAt), 'h:mm a')}
          </p>
        </>
      )}
    </div>
  )
}
