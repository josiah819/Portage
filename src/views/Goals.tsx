import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { format } from 'date-fns'
import {
  ArrowLeft, ArrowUpRight, Check, ChevronRight, Link2, Mountain, Plus, Send, Target, Trash2, Users,
} from 'lucide-react'
import { cn, fmtDateShort, relTime } from '@/lib/utils'
import type { Goal, GoalStatus, GoalType } from '@/types'
import { ROLE_RANK } from '@/types'
import { act, useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { del, patch, post } from '@/lib/api'
import { EmptyArt } from '@/components/graphics'
import { Btn, EmptyState, Field, Menu, MenuItem, MiniBar, Modal, ModalTitle, ProgressRing, Segmented, SelectTrigger, TextArea, TextInput } from '@/components/ui'
import { GOAL_STATUS_META, GoalStatusPill, PersonPicker, SectionCard, UserAvatar, UserChip, firstName, userById, useWs } from '@/components/grow-bits'

const TYPE_META: Record<GoalType, { label: string; icon: typeof Target }> = {
  individual: { label: 'Personal', icon: Target },
  team: { label: 'Team', icon: Users },
  org: { label: 'Organization', icon: Mountain },
}

function NewGoalModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ws = useWs()
  const me = ws.me
  const canTeam = ROLE_RANK[me.role] >= 1
  const canOrg = ROLE_RANK[me.role] >= 2
  const [type, setType] = useState<GoalType>('individual')
  const [title, setTitle] = useState('')
  const [descr, setDescr] = useState('')
  const [due, setDue] = useState('')
  const [dept, setDept] = useState(me.dept ?? '')
  const [ownerId, setOwnerId] = useState(me.id)
  const [parentId, setParentId] = useState<string | null>(null)
  const [krs, setKrs] = useState<string[]>(['', '', ''])
  const [pickerOpen, setPickerOpen] = useState(false)

  useEffect(() => {
    if (open) {
      setType('individual'); setTitle(''); setDescr(''); setDue(format(new Date(Date.now() + 60 * 86400_000), 'yyyy-MM-dd'))
      setDept(me.dept ?? ''); setOwnerId(me.id); setParentId(null); setKrs(['', '', ''])
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const parents = ws.goals.filter((g) => !g.archived && g.id !== parentId && (g.type === 'org' || g.type === 'team'))
  const owner = userById(ws, ownerId)

  const submit = async () => {
    const ok = await act(
      () => post('/goals', {
        type, title: title.trim(), descr: descr.trim() || null, due: due || null,
        dept: type === 'team' ? dept : null, ownerId: type === 'individual' ? ownerId : undefined,
        parentId, krs: krs.map((k) => k.trim()).filter(Boolean),
      }),
      { title: 'Goal planted 🌱' },
    )
    if (ok) onClose()
  }

  return (
    <>
      <Modal open={open} onClose={onClose} width={560}>
        <ModalTitle onClose={onClose} kicker="New goal">Where are we headed?</ModalTitle>
        <div className="space-y-3.5">
          <Field label="Type">
            <Segmented
              options={[
                { value: 'individual' as GoalType, label: 'Personal' },
                ...(canTeam ? [{ value: 'team' as GoalType, label: 'Team' }] : []),
                ...(canOrg ? [{ value: 'org' as GoalType, label: 'Organization' }] : []),
              ]}
              value={type} onChange={setType} className="w-full"
            />
          </Field>
          <Field label="Goal">
            <TextInput autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Lead two theme nights end-to-end" />
          </Field>
          <Field label="Why it matters (optional)">
            <TextArea value={descr} onChange={(e) => setDescr(e.target.value)} placeholder="A sentence of context…" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target date"><TextInput type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
            {type === 'team' ? (
              <Field label="Department">
                <Menu block width={230} trigger={<SelectTrigger>{dept || 'Pick department'}</SelectTrigger>}>
                  {(close) => ws.org.departments.map((d) => (
                    <MenuItem key={d} selected={dept === d} onClick={() => { setDept(d); close() }}>{d}</MenuItem>
                  ))}
                </Menu>
              </Field>
            ) : type === 'individual' && canTeam ? (
              <Field label="Owner">
                <button type="button" className="block w-full" onClick={() => setPickerOpen(true)}>
                  <SelectTrigger>{owner && <span className="inline-flex items-center gap-2"><UserAvatar user={owner} size={20} ring={false} />{owner.name}</span>}</SelectTrigger>
                </button>
              </Field>
            ) : <div />}
          </div>
          {type !== 'org' && (
            <Field label="Climbs toward (alignment)">
              <Menu block width={320} trigger={<SelectTrigger placeholder="Optional — pick a bigger goal">{parents.find((g) => g.id === parentId)?.title}</SelectTrigger>}>
                {(close) => (
                  <>
                    <MenuItem onClick={() => { setParentId(null); close() }}>No alignment</MenuItem>
                    {parents.map((g) => (
                      <MenuItem key={g.id} selected={parentId === g.id} onClick={() => { setParentId(g.id); close() }}>
                        <span className="truncate">{g.title}</span>
                      </MenuItem>
                    ))}
                  </>
                )}
              </Menu>
            </Field>
          )}
          <Field label="Key results">
            <div className="space-y-2">
              {krs.map((k, i) => (
                <TextInput key={i} value={k} onChange={(e) => setKrs(krs.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Key result ${i + 1}`} />
              ))}
              <Btn size="sm" variant="ghost" onClick={() => setKrs([...krs, ''])}><Plus size={13} /> Add another</Btn>
            </div>
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" disabled={!title.trim()} onClick={() => void submit()}><Target size={14} /> Create goal</Btn>
        </div>
      </Modal>
      <PersonPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={(ids) => ids[0] && setOwnerId(ids[0])} title="Who owns this goal?" />
    </>
  )
}

// ─── Detail ───────────────────────────────────────────────────────────────────

function GoalDetail({ goal }: { goal: Goal }) {
  const ws = useWs()
  const ui = useUI()
  const fireConfetti = useUI((s) => s.fireConfetti)
  const me = ws.me
  const owner = userById(ws, goal.ownerId)
  const parent = ws.goals.find((g) => g.id === goal.parentId)
  const children = ws.goals.filter((g) => g.parentId === goal.id && !g.archived)
  const checkins = ws.goalCheckins.filter((c) => c.goalId === goal.id)
  const canEdit = goal.ownerId === me.id || ROLE_RANK[me.role] >= 2 || ws.users.some((u) => u.id === goal.ownerId && u.managerId === me.id)

  const [ciOpen, setCiOpen] = useState(false)
  const [ciProgress, setCiProgress] = useState(goal.progress)
  const [ciStatus, setCiStatus] = useState<GoalStatus>(goal.status)
  const [ciComment, setCiComment] = useState('')

  const TypeIcon = TYPE_META[goal.type].icon

  const checkIn = async () => {
    const ok = await act(
      () => post(`/goals/${goal.id}/checkins`, { progress: ciProgress, status: ciStatus, comment: ciComment.trim() || null }),
      { title: 'Check-in logged' },
    )
    if (ok) {
      setCiOpen(false)
      if (ciStatus === 'done' || ciProgress === 100) fireConfetti()
    }
  }

  const toggleKr = (krId: string) => {
    const kr = goal.krs.find((k) => k.id === krId)
    void act(() => post(`/goals/${goal.id}/kr/${krId}`)).then((ok) => {
      if (ok && kr && !kr.done && goal.krs.filter((k) => k.done).length + 1 === goal.krs.length) fireConfetti()
    })
  }

  const archive = async () => {
    if (await act(() => patch(`/goals/${goal.id}`, { archived: true }), { title: 'Goal archived' })) {
      ui.openGoal(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={() => ui.openGoal(null)} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-dim transition-colors hover:text-ink">
        <ArrowLeft size={15} /> All goals
      </button>

      <SectionCard>
        <div className="flex items-start gap-4">
          <div className="relative hidden shrink-0 sm:block">
            <ProgressRing value={goal.progress} size={74} stroke={6} barClass={goal.status === 'risk' ? 'stroke-danger' : goal.status === 'behind' ? 'stroke-gold' : 'stroke-pine'} />
            <span className="absolute inset-0 flex items-center justify-center font-mono text-[13px] font-bold tabular text-ink">{goal.progress}%</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-sunken px-2.5 text-[11px] font-bold text-dim">
                <TypeIcon size={12} /> {TYPE_META[goal.type].label}{goal.dept ? ` · ${goal.dept}` : ''}
              </span>
              <GoalStatusPill status={goal.status} />
              {goal.due && <span className="font-mono text-[11px] font-semibold text-faint">due {fmtDateShort(goal.due)}</span>}
            </div>
            <h1 className="mt-2 font-display text-[22px] font-semibold leading-tight tracking-tight text-ink">{goal.title}</h1>
            {goal.descr && <p className="mt-1.5 text-[13.5px] font-medium leading-relaxed text-dim">{goal.descr}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              {owner && <UserChip user={owner} sub={owner.title ?? undefined} onClick={() => ui.openProfile(owner.id)} />}
              {parent && (
                <button onClick={() => ui.openGoal(parent.id)} className="inline-flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-lake transition-colors hover:underline">
                  <Link2 size={12} /> <span className="truncate">climbs toward: {parent.title}</span>
                </button>
              )}
            </div>
          </div>
          {canEdit && (
            <div className="flex shrink-0 flex-col gap-1.5">
              <Btn variant="primary" size="sm" onClick={() => { setCiProgress(goal.progress); setCiStatus(goal.status); setCiComment(''); setCiOpen(true) }}>Check in</Btn>
              <Btn variant="ghost" size="sm" onClick={() => void archive()}><Trash2 size={13} /> Archive</Btn>
            </div>
          )}
        </div>
      </SectionCard>

      {goal.krs.length > 0 && (
        <SectionCard className="mt-4">
          <h2 className="mb-3 font-display text-[15px] font-semibold text-ink">Key results</h2>
          <div className="space-y-1">
            {goal.krs.map((kr) => (
              <button
                key={kr.id}
                disabled={!canEdit}
                onClick={() => toggleKr(kr.id)}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-sunken disabled:pointer-events-none"
              >
                <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors', kr.done ? 'border-pine bg-pine text-white dark:text-bg' : 'border-faint/60')}>
                  {kr.done && <Check size={13} strokeWidth={3.4} />}
                </span>
                <span className={cn('text-[13.5px] font-semibold', kr.done ? 'text-faint line-through' : 'text-ink')}>{kr.text}</span>
              </button>
            ))}
          </div>
        </SectionCard>
      )}

      {children.length > 0 && (
        <SectionCard className="mt-4">
          <h2 className="mb-3 font-display text-[15px] font-semibold text-ink">Goals climbing toward this one</h2>
          <div className="space-y-2">
            {children.map((g) => (
              <button key={g.id} onClick={() => ui.openGoal(g.id)} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition-all hover:border-faint hover:shadow-card">
                <UserAvatar user={userById(ws, g.ownerId)} size={28} ring={false} />
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{g.title}</span>
                <MiniBar value={g.progress} className="w-20" />
                <span className="w-9 text-right font-mono text-[11px] font-bold tabular text-dim">{g.progress}%</span>
              </button>
            ))}
          </div>
        </SectionCard>
      )}

      <SectionCard className="mt-4">
        <h2 className="mb-3 font-display text-[15px] font-semibold text-ink">Check-in trail</h2>
        {!checkins.length && <p className="text-[12.5px] font-medium text-faint">No check-ins yet — the trail starts with the first one.</p>}
        <div className="space-y-3">
          {checkins.map((c) => {
            const by = userById(ws, c.byId)
            return (
              <div key={c.id} className="flex gap-3">
                <UserAvatar user={by} size={28} ring={false} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1 rounded-xl bg-sunken/60 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[12.5px] font-bold text-ink">{by?.name}</span>
                    <span className={cn('font-mono text-[11px] font-bold tabular', GOAL_STATUS_META[c.status].cls.split(' ').pop())}>{c.progress}% · {GOAL_STATUS_META[c.status].label}</span>
                    <span className="ml-auto font-mono text-[10.5px] text-faint">{relTime(c.createdAt)}</span>
                  </div>
                  {c.comment && <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-dim">{c.comment}</p>}
                </div>
              </div>
            )
          })}
        </div>
      </SectionCard>

      <Modal open={ciOpen} onClose={() => setCiOpen(false)} width={480}>
        <ModalTitle onClose={() => setCiOpen(false)} kicker="Check in">Where does it stand?</ModalTitle>
        <Field label={`Progress — ${ciProgress}%`}>
          <input type="range" min={0} max={100} step={5} value={ciProgress} onChange={(e) => setCiProgress(Number(e.target.value))} className="w-full accent-[#1E5B45]" />
        </Field>
        <Field label="Status" className="mt-3">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(GOAL_STATUS_META) as GoalStatus[]).map((s) => (
              <button
                key={s}
                onClick={() => setCiStatus(s)}
                className={cn('h-8 rounded-full border px-3 text-[12.5px] font-bold transition-colors', ciStatus === s ? GOAL_STATUS_META[s].cls + ' border-transparent' : 'border-line text-dim hover:border-faint')}
              >
                {GOAL_STATUS_META[s].label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="What changed?" className="mt-3">
          <TextArea value={ciComment} onChange={(e) => setCiComment(e.target.value)} placeholder="One honest sentence beats a paragraph of spin…" />
        </Field>
        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
          <Btn onClick={() => setCiOpen(false)}>Cancel</Btn>
          <Btn variant="primary" onClick={() => void checkIn()}><Send size={14} /> Log check-in</Btn>
        </div>
      </Modal>
    </div>
  )
}

// ─── List ─────────────────────────────────────────────────────────────────────

export function Goals() {
  const ws = useWs()
  const ui = useUI()
  const detailId = useUI((s) => s.goalDetailId)
  const me = ws.me
  const [tab, setTab] = useState<'mine' | 'team' | 'org' | 'all'>('mine')
  const [newOpen, setNewOpen] = useState(false)

  const detail = ws.goals.find((g) => g.id === detailId)
  if (detail) return <GoalDetail goal={detail} />

  const goals = ws.goals.filter((g) => !g.archived)
  const list = goals.filter((g) => {
    if (tab === 'mine') return g.ownerId === me.id
    if (tab === 'team') return g.type === 'team' && (!me.dept || g.dept === me.dept || tabAllDepts(goals))
    if (tab === 'org') return g.type === 'org'
    return true
  }).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))

  function tabAllDepts(_: Goal[]) { return false }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={[
            { value: 'mine' as const, label: 'Mine' },
            { value: 'team' as const, label: 'Team' },
            { value: 'org' as const, label: 'Organization' },
            { value: 'all' as const, label: 'All' },
          ]}
          value={tab} onChange={setTab}
        />
        <Btn variant="primary" onClick={() => setNewOpen(true)}><Plus size={15} strokeWidth={2.6} /> New goal</Btn>
      </div>

      {!list.length && (
        <EmptyState
          art={<EmptyArt variant="binoculars" className="w-full" />}
          title="Nothing on the horizon here"
          desc="Goals turn good intentions into trail markers. Set one and check in weekly."
          action={<Btn variant="primary" onClick={() => setNewOpen(true)}><Plus size={15} /> Set a goal</Btn>}
        />
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {list.map((g, i) => {
          const owner = userById(ws, g.ownerId)
          const TypeIcon = TYPE_META[g.type].icon
          const doneKrs = g.krs.filter((k) => k.done).length
          return (
            <motion.button
              key={g.id}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.04, 0.3), duration: 0.35 }}
              onClick={() => ui.openGoal(g.id)}
              className="rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition-all hover:-translate-y-px hover:border-faint hover:shadow-lift"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-sunken px-2 text-[10.5px] font-bold text-dim">
                  <TypeIcon size={11} /> {TYPE_META[g.type].label}{g.dept ? ` · ${g.dept}` : ''}
                </span>
                <GoalStatusPill status={g.status} />
              </div>
              <h3 className="mt-2.5 line-clamp-2 text-[14.5px] font-bold leading-snug text-ink">{g.title}</h3>
              <div className="mt-3 flex items-center gap-3">
                <MiniBar value={g.progress} className="flex-1" colorClass={g.status === 'risk' ? 'bg-danger' : g.status === 'behind' ? 'bg-gold' : 'bg-pine'} />
                <span className="font-mono text-[11.5px] font-bold tabular text-dim">{g.progress}%</span>
              </div>
              <div className="mt-3 flex items-center gap-2 text-[11.5px] font-semibold text-faint">
                <UserAvatar user={owner} size={20} ring={false} />
                <span className="truncate">{owner?.name ?? 'Unowned'}</span>
                <span className="ml-auto flex shrink-0 items-center gap-2">
                  {g.krs.length > 0 && <span className="font-mono">{doneKrs}/{g.krs.length} KRs</span>}
                  {g.due && <span className="font-mono">{fmtDateShort(g.due)}</span>}
                  <ChevronRight size={13} />
                </span>
              </div>
            </motion.button>
          )
        })}
      </div>

      <NewGoalModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  )
}
