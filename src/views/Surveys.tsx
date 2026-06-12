import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, BarChart3, CheckCircle2, ClipboardList, Lock, Send, ShieldCheck } from 'lucide-react'
import { cn, fmtDateShort, plural } from '@/lib/utils'
import type { Survey, SurveyResults as SurveyResultsT } from '@/types'
import { ROLE_RANK } from '@/types'
import { act } from '@/store/data'
import { useUI } from '@/store/ui'
import { get, patch, post } from '@/lib/api'
import { EmptyArt } from '@/components/graphics'
import { Btn, EmptyState, MiniBar, Segmented, TextArea } from '@/components/ui'
import { ScoreBar, SectionCard, SectionHead, useWs } from '@/components/grow-bits'

const SCALE = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree']

function TakeSurvey({ survey, onDone }: { survey: Survey; onDone: () => void }) {
  const fireConfetti = useUI((s) => s.fireConfetti)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [comment, setComment] = useState('')
  const answered = Object.keys(answers).length
  const total = survey.questions.length
  const cats = useMemo(() => [...new Set(survey.questions.map((q) => q.cat))], [survey])

  const submit = async () => {
    const ok = await act(() => post(`/surveys/${survey.id}/respond`, { answers, comment: comment.trim() || null }), { title: 'Survey in — thank you', detail: 'Your answers are anonymous.' })
    if (ok) { fireConfetti(); onDone() }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <button onClick={onDone} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-dim transition-colors hover:text-ink">
        <ArrowLeft size={15} /> All surveys
      </button>
      <SectionCard>
        <h1 className="font-display text-[22px] font-semibold tracking-tight text-ink">{survey.title}</h1>
        {survey.descr && <p className="mt-1 text-[13px] font-medium text-dim">{survey.descr}</p>}
        <div className="mt-3 flex items-center gap-3">
          <MiniBar value={(answered / total) * 100} className="flex-1" />
          <span className="font-mono text-[11.5px] font-bold tabular text-dim">{answered}/{total}</span>
        </div>
        <p className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-faint">
          <ShieldCheck size={13} className="text-pine" /> Anonymous — leaders only ever see group averages (3+ people).
        </p>
      </SectionCard>

      {cats.map((cat) => (
        <SectionCard key={cat} className="mt-4">
          <p className="fieldnote mb-3">{cat}</p>
          <div className="space-y-5">
            {survey.questions.filter((q) => q.cat === cat).map((q) => (
              <div key={q.id}>
                <p className="text-[14px] font-semibold leading-snug text-ink">{q.text}</p>
                <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                  {SCALE.map((label, i) => {
                    const v = i + 1
                    const on = answers[q.id] === v
                    return (
                      <button
                        key={v}
                        onClick={() => setAnswers({ ...answers, [q.id]: v })}
                        title={label}
                        className={cn(
                          'flex h-10 items-center justify-center rounded-xl border font-mono text-[13px] font-bold transition-all active:scale-95',
                          on ? 'border-pine bg-pine text-white shadow-card dark:text-bg' : 'border-line text-dim hover:border-faint',
                        )}
                      >
                        {v}
                      </button>
                    )
                  })}
                </div>
                <div className="mt-1 flex justify-between font-mono text-[9px] uppercase tracking-wider text-faint">
                  <span>{SCALE[0]}</span><span>{SCALE[4]}</span>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      ))}

      <SectionCard className="mt-4">
        <p className="fieldnote mb-2">Anything else? (optional, anonymous)</p>
        <TextArea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} placeholder="The comment leaders actually read first…" />
      </SectionCard>

      <div className="sticky bottom-24 mt-4 md:bottom-4">
        <Btn variant="primary" size="lg" className="w-full shadow-lift" disabled={answered < total} onClick={() => void submit()}>
          <Send size={16} /> {answered < total ? `${total - answered} to go…` : 'Submit survey'}
        </Btn>
      </div>
    </div>
  )
}

function ResultsView({ survey, onBack }: { survey: Survey; onBack: () => void }) {
  const [data, setData] = useState<SurveyResultsT | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    get<SurveyResultsT>(`/surveys/${survey.id}/results`)
      .then(setData)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Couldn’t load results'))
  }, [survey.id])

  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-dim transition-colors hover:text-ink">
        <ArrowLeft size={15} /> All surveys
      </button>
      <SectionCard>
        <SectionHead title={survey.title} sub={data ? `${data.n} responses · ${data.participation}% participation` : 'Loading…'} />
        {err && <p className="text-[13px] font-semibold text-danger">{err}</p>}
        {data?.tooSmall && (
          <p className="rounded-xl bg-gold/10 p-3 text-[13px] font-semibold text-gold">
            <Lock size={13} className="mr-1.5 inline" /> Fewer than 3 responses in your scope — numbers stay hidden to protect anonymity.
          </p>
        )}
        {data && !data.tooSmall && (
          <div className="flex items-baseline gap-2">
            <span className={cn('font-display text-[44px] font-semibold leading-none tabular', (data.overall ?? 0) >= 75 ? 'text-pine' : (data.overall ?? 0) >= 60 ? 'text-gold' : 'text-danger')}>{data.overall}%</span>
            <span className="text-[12px] font-semibold text-faint">overall favourability</span>
          </div>
        )}
      </SectionCard>

      {data && !data.tooSmall && data.categories && (
        <SectionCard className="mt-4">
          <SectionHead title="By category" />
          <div className="space-y-4">
            {data.categories.map((c) => (
              <div key={c.cat}>
                <ScoreBar label={c.cat} value={c.score} barClass={(c.score ?? 0) >= 75 ? 'bg-pine' : (c.score ?? 0) >= 60 ? 'bg-gold' : 'bg-danger'} />
                <div className="mt-1.5 space-y-1 pl-1">
                  {c.questions.map((q) => (
                    <div key={q.text} className="flex items-baseline justify-between gap-3 text-[11.5px] font-medium text-faint">
                      <span className="min-w-0 truncate">{q.text}</span>
                      <span className="font-mono tabular">{q.score ?? '—'}%</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {data?.byDept && (
        <SectionCard className="mt-4">
          <SectionHead title="Department heatmap" sub="Groups under 3 people stay hidden" />
          <div className="-mx-2 overflow-x-auto px-2">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="fieldnote">
                  <th className="pb-2 pr-2 font-medium">Department</th>
                  {data.categories?.map((c) => <th key={c.cat} className="pb-2 pr-2 text-center font-medium">{c.cat.slice(0, 6)}</th>)}
                  <th className="pb-2 text-right font-medium">Overall</th>
                </tr>
              </thead>
              <tbody>
                {data.byDept.map((d) => (
                  <tr key={d.dept} className="border-t border-line/70">
                    <td className="py-2 pr-2 text-[12.5px] font-bold text-ink">{d.dept} <span className="font-mono text-[10px] font-medium text-faint">({d.n}/{d.size})</span></td>
                    {d.tooSmall ? (
                      <td colSpan={(data.categories?.length ?? 0) + 1} className="py-2 text-[11.5px] font-medium italic text-faint">Too few responses to show</td>
                    ) : (
                      <>
                        {d.categories?.map((c) => (
                          <td key={c.cat} className="px-1 py-2 text-center">
                            <span
                              className="inline-flex h-7 w-11 items-center justify-center rounded-lg font-mono text-[11px] font-bold tabular"
                              style={{
                                backgroundColor: c.score == null ? undefined : `rgb(${c.score >= 75 ? '30 91 69' : c.score >= 60 ? '178 132 38' : '178 64 46'} / ${0.12 + ((c.score ?? 0) / 100) * 0.25})`,
                                color: c.score == null ? undefined : `rgb(${c.score >= 75 ? '30 91 69' : c.score >= 60 ? '178 132 38' : '178 64 46'})`,
                              }}
                            >
                              {c.score ?? '—'}
                            </span>
                          </td>
                        ))}
                        <td className="py-2 text-right font-mono text-[12px] font-bold tabular text-ink">{d.overall}%</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {data?.comments && data.comments.length > 0 && (
        <SectionCard className="mt-4">
          <SectionHead title="Anonymous comments" sub="Shuffled, never attributed" />
          <div className="space-y-2">
            {data.comments.map((c, i) => (
              <p key={i} className="rounded-xl bg-sunken/70 p-3 text-[13px] font-medium leading-relaxed text-ink">“{c}”</p>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  )
}

export function Surveys() {
  const ws = useWs()
  const detailId = useUI((s) => s.surveyDetailId)
  const openSurvey = useUI((s) => s.openSurvey)
  const [mode, setMode] = useState<'take' | 'results' | null>(null)
  const canSeeResults = ROLE_RANK[ws.me.role] >= 1
  const isAdmin = ws.me.role === 'admin'

  const detail = ws.surveys.find((s) => s.id === detailId)
  useEffect(() => {
    if (detail && !mode) setMode(detail.status === 'open' && !detail.myDone ? 'take' : 'results')
  }, [detail, mode])

  if (detail && mode === 'take') return <TakeSurvey survey={detail} onDone={() => { openSurvey(null); setMode(null) }} />
  if (detail && mode === 'results' && canSeeResults) return <ResultsView survey={detail} onBack={() => { openSurvey(null); setMode(null) }} />
  if (detail) { openSurvey(null); setMode(null) }

  return (
    <div className="mx-auto max-w-3xl">
      {!ws.surveys.length && (
        <EmptyState art={<EmptyArt variant="binoculars" className="w-full" />} title="No surveys yet" desc="When People & Culture launches one, it shows up here." />
      )}
      <div className="space-y-3">
        {ws.surveys.map((s) => {
          const open = s.status === 'open'
          return (
            <SectionCard key={s.id} className={cn(open && !s.myDone && 'border-pine/40')}>
              <div className="flex flex-wrap items-center gap-3">
                <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', open ? 'bg-pine/10 text-pine' : 'bg-sunken text-faint')}>
                  <ClipboardList size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-bold text-ink">{s.title}</h3>
                    <span className={cn('rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider', open ? 'bg-pine/10 text-pine' : 'bg-sunken text-faint')}>
                      {open ? 'Open' : 'Closed'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] font-medium text-dim">
                    {s.questions.length} questions
                    {s.closesAt && open && <> · closes {fmtDateShort(s.closesAt)}</>}
                    {s.myDone && <span className="ml-1.5 inline-flex items-center gap-1 font-bold text-pine"><CheckCircle2 size={12} /> you’re in</span>}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {open && !s.myDone && <Btn variant="primary" size="sm" onClick={() => { setMode('take'); openSurvey(s.id) }}>Take it · 5 min</Btn>}
                  {open && s.myDone && <Btn size="sm" onClick={() => { setMode('take'); openSurvey(s.id) }}>Edit answers</Btn>}
                  {canSeeResults && <Btn size="sm" variant={open ? 'soft' : 'primary'} onClick={() => { setMode('results'); openSurvey(s.id) }}><BarChart3 size={14} /> Results</Btn>}
                  {isAdmin && (
                    <Btn size="sm" variant="ghost" onClick={() => void act(() => patch(`/surveys/${s.id}`, { status: open ? 'closed' : 'open' }), { title: open ? 'Survey closed' : 'Survey reopened' })}>
                      {open ? 'Close' : 'Reopen'}
                    </Btn>
                  )}
                </div>
              </div>
            </SectionCard>
          )
        })}
      </div>
      <p className="mt-6 text-center font-mono text-[10.5px] uppercase tracking-[0.13em] text-faint">
        Weekly pulse lives on your Home screen · surveys are the deep dive
      </p>
    </div>
  )
}
