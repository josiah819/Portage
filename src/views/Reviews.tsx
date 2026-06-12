import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, CheckCircle2, ChevronRight, Compass, FilePen, Plus, Send } from 'lucide-react'
import { cn, fmtDateShort, relTime } from '@/lib/utils'
import type { Assessment, ReviewCycle } from '@/types'
import { ROLE_RANK } from '@/types'
import { act } from '@/store/data'
import { useUI } from '@/store/ui'
import { patch, post, put } from '@/lib/api'
import { EmptyArt } from '@/components/graphics'
import { Btn, EmptyState, Field, Modal, ModalTitle, TextArea, TextInput } from '@/components/ui'
import { SectionCard, SectionHead, UserAvatar, UserChip, firstName, userById, useWs } from '@/components/grow-bits'

function RatingDots({ value, onChange, readonly }: { value?: number; onChange?: (v: number) => void; readonly?: boolean }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((v) => (
        <button
          key={v}
          type="button"
          disabled={readonly}
          onClick={() => onChange?.(v)}
          aria-label={`${v} of 5`}
          className={cn(
            'h-6 w-6 rounded-full border-2 font-mono text-[10px] font-bold transition-all',
            !readonly && 'active:scale-90 hover:border-pine',
            value && v <= value ? 'border-pine bg-pine text-white dark:text-bg' : 'border-line text-faint',
          )}
        >
          {v}
        </button>
      ))}
    </div>
  )
}

function AssessmentEditor({ cycle, subjectId, type, existing, onBack }: {
  cycle: ReviewCycle
  subjectId: string
  type: 'self' | 'manager'
  existing?: Assessment
  onBack: () => void
}) {
  const ws = useWs()
  const fireConfetti = useUI((s) => s.fireConfetti)
  const subject = userById(ws, subjectId)
  const [ratings, setRatings] = useState<Record<string, number>>(existing?.ratings ?? {})
  const [wins, setWins] = useState(existing?.wins ?? '')
  const [growth, setGrowth] = useState(existing?.growth ?? '')
  const [nextGoals, setNextGoals] = useState(existing?.nextGoals ?? '')
  const submitted = existing?.status === 'submitted'
  const complete = cycle.competencies.every((c) => ratings[c])

  // The other side, once submitted, shows beside yours
  const counterpart = ws.assessments.find(
    (a) => a.cycleId === cycle.id && a.subjectId === subjectId && a.type === (type === 'self' ? 'manager' : 'self') && a.status === 'submitted',
  )

  const save = async (submit: boolean) => {
    const ok = await act(
      () => put('/reviews/assessment', { cycleId: cycle.id, subjectId, type, ratings, wins, growth, nextGoals, submit }),
      submit ? { title: 'Assessment submitted 🎉' } : { title: 'Draft saved' },
    )
    if (ok && submit) { fireConfetti(); onBack() }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-dim transition-colors hover:text-ink">
        <ArrowLeft size={15} /> {cycle.name}
      </button>

      <SectionCard>
        <div className="flex items-center gap-3">
          <UserAvatar user={subject} size={44} />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[19px] font-semibold tracking-tight text-ink">
              {type === 'self' ? 'Self-assessment' : `Reviewing ${firstName(subject?.name)}`}
            </h1>
            <p className="text-[12px] font-medium text-dim">{cycle.name}{cycle.due && <> · due {fmtDateShort(cycle.due)}</>}</p>
          </div>
          {submitted && <span className="inline-flex items-center gap-1.5 rounded-full bg-pine/10 px-2.5 py-1 text-[11.5px] font-bold text-pine"><CheckCircle2 size={13} /> Submitted</span>}
        </div>
      </SectionCard>

      <SectionCard className="mt-4">
        <SectionHead title="Competencies" sub="1 — finding the trail · 5 — blazing it for others" />
        <div className="space-y-3.5">
          {cycle.competencies.map((c) => (
            <div key={c} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-ink">{c}</span>
              <div className="flex items-center gap-4">
                {counterpart && (
                  <span className="hidden items-center gap-1.5 sm:flex">
                    <span className="font-mono text-[9.5px] uppercase text-faint">{type === 'self' ? 'leader' : 'self'}:</span>
                    <span className="font-mono text-[12px] font-bold text-lake">{counterpart.ratings[c] ?? '—'}</span>
                  </span>
                )}
                <RatingDots value={ratings[c]} onChange={(v) => setRatings({ ...ratings, [c]: v })} readonly={submitted} />
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="mt-4 space-y-4">
        {([
          ['Wins of the season', wins, setWins, 'What are you proud of? Be specific.'],
          ['Growth edges', growth, setGrowth, 'Where is the stretch? What would the next level look like?'],
          ['Focus for next season', nextGoals, setNextGoals, 'Two or three commitments, not ten.'],
        ] as const).map(([label, value, setter, ph]) => (
          <SectionCard key={label}>
            <p className="fieldnote mb-2">{label}</p>
            {submitted ? (
              <p className="whitespace-pre-wrap text-[13.5px] font-medium leading-relaxed text-ink">{value || <span className="italic text-faint">—</span>}</p>
            ) : (
              <TextArea value={value} onChange={(e) => setter(e.target.value)} rows={3} placeholder={ph} />
            )}
            {counterpart && (
              <div className="mt-3 rounded-xl bg-lake/[0.07] p-3">
                <p className="fieldnote mb-1 text-lake">{type === 'self' ? `${firstName(userById(ws, counterpart.authorId)?.name)}’s view` : 'Their self-assessment'}</p>
                <p className="whitespace-pre-wrap text-[13px] font-medium leading-relaxed text-ink">
                  {(label === 'Wins of the season' ? counterpart.wins : label === 'Growth edges' ? counterpart.growth : counterpart.nextGoals) || <span className="italic text-faint">—</span>}
                </p>
              </div>
            )}
          </SectionCard>
        ))}
      </div>

      {!submitted && cycle.status === 'active' && (
        <div className="sticky bottom-24 mt-4 flex gap-2 md:bottom-4">
          <Btn size="lg" className="flex-1 shadow-card" onClick={() => void save(false)}>Save draft</Btn>
          <Btn variant="primary" size="lg" className="flex-1 shadow-lift" disabled={!complete} onClick={() => void save(true)}>
            <Send size={15} /> {complete ? 'Submit' : 'Rate everything first'}
          </Btn>
        </div>
      )}
    </div>
  )
}

export function Reviews() {
  const ws = useWs()
  const me = ws.me
  const isDirector = ROLE_RANK[me.role] >= 2
  const myReports = ws.users.filter((u) => u.managerId === me.id && u.active)
  const [editor, setEditor] = useState<{ cycle: ReviewCycle; subjectId: string; type: 'self' | 'manager' } | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDue, setNewDue] = useState('')

  if (editor) {
    const existing = ws.assessments.find((a) => a.cycleId === editor.cycle.id && a.subjectId === editor.subjectId && a.type === editor.type && (editor.type === 'self' ? a.subjectId === me.id || a.authorId === a.subjectId : true))
    return <AssessmentEditor key={`${editor.cycle.id}-${editor.subjectId}-${editor.type}`} cycle={editor.cycle} subjectId={editor.subjectId} type={editor.type} existing={existing ?? undefined} onBack={() => setEditor(null)} />
  }

  const createCycle = async () => {
    if (await act(() => post('/reviews/cycles', { name: newName.trim(), due: newDue || null }), { title: 'Cycle opened', detail: 'Everyone got a nudge' })) {
      setNewOpen(false); setNewName(''); setNewDue('')
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      {isDirector && (
        <div className="mb-4 flex justify-end">
          <Btn variant="primary" onClick={() => setNewOpen(true)}><Plus size={15} /> New cycle</Btn>
        </div>
      )}

      {!ws.cycles.length && (
        <EmptyState art={<EmptyArt variant="cabin" className="w-full" />} title="No review cycles yet" desc="Growth conversations beat annual surprises. Directors can open a cycle." />
      )}

      <div className="space-y-4">
        {ws.cycles.map((cycle) => {
          const mySelf = ws.assessments.find((a) => a.cycleId === cycle.id && a.subjectId === me.id && a.type === 'self')
          const mgrOfMe = ws.assessments.find((a) => a.cycleId === cycle.id && a.subjectId === me.id && a.type === 'manager' && a.status === 'submitted')
          const active = cycle.status === 'active'
          return (
            <SectionCard key={cycle.id}>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl', active ? 'bg-pine/10 text-pine' : 'bg-sunken text-faint')}>
                  <Compass size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[15.5px] font-bold text-ink">{cycle.name}</h3>
                  <p className="text-[11.5px] font-medium text-dim">
                    {active ? <>open{cycle.due && <> · due {fmtDateShort(cycle.due)}</>}</> : 'closed'}
                  </p>
                </div>
                {isDirector && active && (
                  <Btn size="sm" variant="ghost" onClick={() => void act(() => patch(`/reviews/cycles/${cycle.id}`, { status: 'closed' }), { title: 'Cycle closed' })}>Close cycle</Btn>
                )}
              </div>

              {/* Me */}
              <div className="mt-4 space-y-2">
                <button
                  onClick={() => setEditor({ cycle, subjectId: me.id, type: 'self' })}
                  className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition-all hover:border-faint hover:shadow-card"
                >
                  <FilePen size={17} className={mySelf?.status === 'submitted' ? 'text-pine' : 'text-gold'} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-bold text-ink">My self-assessment</span>
                    <span className="block text-[11.5px] font-medium text-dim">
                      {mySelf?.status === 'submitted' ? `submitted ${relTime(mySelf.submittedAt!)}` : mySelf ? 'draft in progress' : active ? 'not started — your story, first draft' : 'never started'}
                    </span>
                  </span>
                  {mgrOfMe && <span className="shrink-0 rounded-full bg-lake/10 px-2 py-0.5 text-[10.5px] font-bold text-lake">leader’s view ready</span>}
                  <ChevronRight size={15} className="shrink-0 text-faint" />
                </button>

                {/* My reports */}
                {myReports.map((r) => {
                  const their = ws.assessments.find((a) => a.cycleId === cycle.id && a.subjectId === r.id && a.type === 'manager')
                  const theirSelf = ws.assessments.find((a) => a.cycleId === cycle.id && a.subjectId === r.id && a.type === 'self' && a.status === 'submitted')
                  return (
                    <button
                      key={r.id}
                      onClick={() => setEditor({ cycle, subjectId: r.id, type: 'manager' })}
                      className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition-all hover:border-faint hover:shadow-card"
                    >
                      <UserAvatar user={r} size={30} ring={false} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13.5px] font-bold text-ink">{r.name}</span>
                        <span className="block text-[11.5px] font-medium text-dim">
                          {their?.status === 'submitted' ? `your review submitted ${relTime(their.submittedAt!)}` : their ? 'your draft in progress' : 'your review — not started'}
                        </span>
                      </span>
                      {theirSelf && <span className="shrink-0 rounded-full bg-pine/10 px-2 py-0.5 text-[10.5px] font-bold text-pine">self in</span>}
                      <ChevronRight size={15} className="shrink-0 text-faint" />
                    </button>
                  )
                })}
              </div>

              {/* Director progress strip */}
              {isDirector && (
                <CycleProgress cycle={cycle} />
              )}
            </SectionCard>
          )
        })}
      </div>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} width={460}>
        <ModalTitle onClose={() => setNewOpen(false)} kicker="Reviews">Open a cycle</ModalTitle>
        <Field label="Name"><TextInput autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Fall 2026 Growth Conversations" /></Field>
        <Field label="Due date" className="mt-3"><TextInput type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} /></Field>
        <p className="mt-3 text-[11.5px] font-medium text-faint">Everyone gets a self-assessment; every leader gets one per direct report. Standard Woods competencies.</p>
        <div className="mt-4 flex justify-end gap-2 border-t border-line pt-4">
          <Btn onClick={() => setNewOpen(false)}>Cancel</Btn>
          <Btn variant="primary" disabled={!newName.trim()} onClick={() => void createCycle()}>Open cycle</Btn>
        </div>
      </Modal>
    </div>
  )
}

function CycleProgress({ cycle }: { cycle: ReviewCycle }) {
  const ws = useWs()
  const submitted = ws.assessments.filter((a) => a.cycleId === cycle.id && a.status === 'submitted')
  const selfs = submitted.filter((a) => a.type === 'self').length
  const mgrs = submitted.filter((a) => a.type === 'manager').length
  const headcount = ws.users.filter((u) => u.active).length
  return (
    <div className="mt-3 flex flex-wrap gap-4 rounded-xl bg-sunken/60 px-3.5 py-2.5 font-mono text-[11px] font-semibold text-dim">
      <span>self-assessments: <span className="text-ink">{selfs}/{headcount}</span></span>
      <span>leader reviews: <span className="text-ink">{mgrs}</span></span>
      <span className="ml-auto hidden text-faint sm:inline">visible org-wide to directors once submitted</span>
    </div>
  )
}
