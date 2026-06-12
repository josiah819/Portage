import { useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import {
  ArrowLeft, CalendarPlus, Check, CheckCircle2, ChevronRight, Download, Flag, Lock, Plus,
  Repeat, Send, Trash2, Users,
} from 'lucide-react'
import { cn, download, relTime } from '@/lib/utils'
import type { Meeting } from '@/types'
import { act, useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { del, patch, post, put } from '@/lib/api'
import { EmptyArt } from '@/components/graphics'
import { Btn, Field, IconBtn, Menu, MenuItem, Modal, ModalTitle, Segmented, SelectTrigger, TextArea, TextInput, EmptyState } from '@/components/ui'
import { PersonPicker, SectionCard, UserAvatar, UserChip, firstName, fmtWhen, userById, useWs } from '@/components/grow-bits'

const TEMPLATES = ['Weekly Check-in', 'Monthly Growth', 'Season Debrief', 'Blank'] as const

function NewMeetingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ws = useWs()
  const ui = useUI()
  const [withId, setWithId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('10:00')
  const [duration, setDuration] = useState(30)
  const [recurrence, setRecurrence] = useState<'weekly' | 'biweekly' | 'monthly' | 'none'>('weekly')
  const [template, setTemplate] = useState<(typeof TEMPLATES)[number]>('Weekly Check-in')

  useEffect(() => {
    if (open) {
      setWithId(ws.me.managerId ?? null)
      setDate(format(new Date(Date.now() + 86400_000), 'yyyy-MM-dd'))
      setTime('10:00')
      setDuration(30)
      setRecurrence('weekly')
      setTemplate('Weekly Check-in')
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const other = userById(ws, withId)
  const submit = async () => {
    if (!withId || !date) return
    const iso = new Date(`${date}T${time || '10:00'}`).toISOString()
    const r = await act(
      () => post<{ ok: true; id: string }>('/meetings', { withId, date: iso, duration, recurrence, template: template === 'Blank' ? null : template }),
      { title: '1:1 on the calendar', detail: `${firstName(other?.name)} got a heads-up` },
    )
    if (r) onClose()
  }

  return (
    <>
      <Modal open={open} onClose={onClose} width={520}>
        <ModalTitle onClose={onClose} kicker="Schedule">New 1:1</ModalTitle>
        <div className="space-y-3.5">
          <Field label="With">
            <button type="button" className="block w-full" onClick={() => setPickerOpen(true)}>
              <SelectTrigger placeholder="Pick a teammate">
                {other && <span className="inline-flex items-center gap-2"><UserAvatar user={other} size={20} ring={false} />{other.name}</span>}
              </SelectTrigger>
            </button>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Time"><TextInput type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Length">
              <Segmented options={[{ value: 15, label: '15m' }, { value: 30, label: '30m' }, { value: 45, label: '45m' }, { value: 60, label: '1h' }]} value={duration} onChange={setDuration} className="w-full" />
            </Field>
            <Field label="Repeats">
              <Menu block width={200} trigger={<SelectTrigger>{{ weekly: 'Weekly', biweekly: 'Every 2 weeks', monthly: 'Monthly', none: 'Doesn’t repeat' }[recurrence]}</SelectTrigger>}>
                {(close) => (['weekly', 'biweekly', 'monthly', 'none'] as const).map((r) => (
                  <MenuItem key={r} selected={recurrence === r} onClick={() => { setRecurrence(r); close() }}>
                    {{ weekly: 'Weekly', biweekly: 'Every 2 weeks', monthly: 'Monthly', none: 'Doesn’t repeat' }[r]}
                  </MenuItem>
                ))}
              </Menu>
            </Field>
          </div>
          <Field label="Agenda template">
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATES.map((t) => (
                <button
                  key={t}
                  onClick={() => setTemplate(t)}
                  className={cn('h-8 rounded-full border px-3 text-[12.5px] font-semibold transition-colors', template === t ? 'border-pine/60 bg-pine/10 text-pine' : 'border-line text-dim hover:border-faint')}
                >
                  {t}
                </button>
              ))}
            </div>
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" disabled={!withId || !date} onClick={() => void submit()}><CalendarPlus size={15} /> Schedule</Btn>
        </div>
      </Modal>
      <PersonPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={(ids) => setWithId(ids[0] ?? null)} exclude={[ws.me.id]} title="Who’s the 1:1 with?" />
    </>
  )
}

// ─── Detail ───────────────────────────────────────────────────────────────────

function MeetingDetail({ meeting }: { meeting: Meeting }) {
  const ws = useWs()
  const ui = useUI()
  const me = ws.me
  const addTask = useData((s) => s.addTask)
  const other = userById(ws, meeting.ownerId === me.id ? meeting.withId : meeting.ownerId)
  const points = ws.meetingPoints.filter((p) => p.meetingId === meeting.id).sort((a, b) => a.ord - b.ord)
  const actionTasks = useData((s) => s.tasks.filter((t) => t.sourceMeetingId === meeting.id))
  const statuses = useData((s) => s.statuses)
  const toggleDone = useData((s) => s.toggleDone)
  const doneIds = useMemo(() => new Set(statuses.filter((s) => s.kind === 'done').map((s) => s.id)), [statuses])

  const [newPoint, setNewPoint] = useState('')
  const [newAction, setNewAction] = useState('')
  const [shared, setShared] = useState(meeting.sharedNotes)
  const [privateNote, setPrivateNote] = useState(ws.myNotes[meeting.id] ?? '')
  const [endOpen, setEndOpen] = useState(false)
  const [summary, setSummary] = useState('')
  const [rollover, setRollover] = useState(true)
  const [scheduleNext, setScheduleNext] = useState(meeting.recurrence !== 'none' && !!meeting.recurrence)
  const sharedTimer = useRef<number>()
  const privTimer = useRef<number>()
  const isPast = meeting.status === 'past'

  const saveShared = (v: string) => {
    setShared(v)
    window.clearTimeout(sharedTimer.current)
    sharedTimer.current = window.setTimeout(() => void patch(`/meetings/${meeting.id}`, { sharedNotes: v }).catch(() => {}), 600)
  }
  const savePrivate = (v: string) => {
    setPrivateNote(v)
    window.clearTimeout(privTimer.current)
    privTimer.current = window.setTimeout(() => void put(`/meetings/${meeting.id}/private-note`, { text: v }).catch(() => {}), 600)
  }

  const addPoint = () => {
    const t = newPoint.trim()
    if (!t) return
    setNewPoint('')
    void act(() => post(`/meetings/${meeting.id}/points`, { text: t }))
  }
  const addActionItem = () => {
    const t = newAction.trim()
    if (!t) return
    setNewAction('')
    addTask({ title: t, personal: true, assigneeIds: [me.id], sourceMeetingId: meeting.id, tags: ['one-on-one'] })
  }

  const downloadIcs = () => {
    const dt = (d: Date) => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
    const start = new Date(meeting.date)
    const end = new Date(start.getTime() + meeting.duration * 60_000)
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Portage//EN', 'BEGIN:VEVENT',
      `UID:${meeting.id}@portage`, `DTSTAMP:${dt(new Date())}`, `DTSTART:${dt(start)}`, `DTEND:${dt(end)}`,
      `SUMMARY:${meeting.title.replace(/[,;]/g, ' ')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
    download(`${meeting.title.slice(0, 40)}.ics`, ics, 'text/calendar')
  }

  const endMeeting = async () => {
    const ok = await act(
      () => post(`/meetings/${meeting.id}/end`, { summary: summary.trim() || null, rollover, scheduleNext }),
      { title: 'Meeting wrapped', detail: scheduleNext ? 'Next one is on the calendar' : undefined },
    )
    if (ok) { setEndOpen(false); ui.openMeeting(null); ui.setView('meetings') }
  }

  const removeMeeting = async () => {
    if (await act(() => del(`/meetings/${meeting.id}`), { title: 'Meeting removed' })) {
      ui.openMeeting(null)
      ui.setView('meetings')
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={() => ui.openMeeting(null)} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-dim transition-colors hover:text-ink">
        <ArrowLeft size={15} /> All meetings
      </button>

      <SectionCard className="relative overflow-hidden">
        <div className="flex flex-wrap items-center gap-3">
          <UserAvatar user={other} size={46} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-[20px] font-semibold tracking-tight text-ink">{meeting.title}</h1>
            <p className="text-[12.5px] font-medium text-dim">
              {fmtWhen(meeting.date)} · {meeting.duration} min
              {meeting.recurrence && meeting.recurrence !== 'none' && <span className="ml-1.5 inline-flex items-center gap-1"><Repeat size={11} />{meeting.recurrence}</span>}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <IconBtn label="Add to calendar (.ics)" onClick={downloadIcs}><Download size={17} /></IconBtn>
            <IconBtn label="Delete meeting" onClick={() => void removeMeeting()}><Trash2 size={17} className="text-danger" /></IconBtn>
            {!isPast && <Btn variant="primary" size="sm" onClick={() => { setSummary(''); setEndOpen(true) }}><Flag size={14} /> Wrap up</Btn>}
          </div>
        </div>
        {isPast && meeting.summary && (
          <div className="mt-4 rounded-xl bg-pine/[0.07] p-3.5">
            <p className="fieldnote mb-1">Summary</p>
            <p className="text-[13.5px] font-medium leading-relaxed text-ink">{meeting.summary}</p>
          </div>
        )}
      </SectionCard>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {/* Talking points */}
        <SectionCard>
          <h2 className="mb-3 flex items-center gap-2 font-display text-[15px] font-semibold text-ink"><Users size={15} className="text-pine" /> Talking points</h2>
          <div className="space-y-1">
            {points.map((p) => {
              const author = userById(ws, p.authorId)
              return (
                <div key={p.id} className="group flex items-start gap-2.5 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-sunken">
                  <button
                    onClick={() => void act(() => patch(`/meetings/${meeting.id}/points/${p.id}`, { done: !p.done }))}
                    className={cn('mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border-2 transition-colors', p.done ? 'border-pine bg-pine text-white dark:text-bg' : 'border-faint/60 hover:border-pine')}
                    aria-label={p.done ? 'Reopen point' : 'Mark discussed'}
                  >
                    {p.done && <Check size={12} strokeWidth={3.5} />}
                  </button>
                  <span className={cn('min-w-0 flex-1 text-[13.5px] font-medium leading-snug', p.done ? 'text-faint line-through' : 'text-ink')}>{p.text}</span>
                  <UserAvatar user={author} size={18} ring={false} className="mt-0.5 opacity-70" />
                  <button
                    onClick={() => void act(() => del(`/meetings/${meeting.id}/points/${p.id}`))}
                    className="mt-0.5 hidden shrink-0 text-faint transition-colors hover:text-danger group-hover:block"
                    aria-label="Remove point"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )
            })}
            {!points.length && <p className="px-1.5 py-3 text-[12.5px] font-medium text-faint">No agenda yet — add the first talking point.</p>}
          </div>
          {!isPast && (
            <div className="mt-2 flex gap-2">
              <TextInput value={newPoint} onChange={(e) => setNewPoint(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addPoint()} placeholder="Add a talking point…" />
              <Btn variant="soft" onClick={addPoint} disabled={!newPoint.trim()}><Plus size={15} /></Btn>
            </div>
          )}
        </SectionCard>

        {/* Action items */}
        <SectionCard>
          <h2 className="mb-3 flex items-center gap-2 font-display text-[15px] font-semibold text-ink"><CheckCircle2 size={15} className="text-lake" /> Action items</h2>
          <div className="space-y-1">
            {actionTasks.map((t) => {
              const done = doneIds.has(t.statusId)
              return (
                <div key={t.id} className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-sunken">
                  <button
                    onClick={() => toggleDone(t.id)}
                    className={cn('flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-colors', done ? 'border-pine bg-pine text-white dark:text-bg' : 'border-faint/60 hover:border-pine')}
                    aria-label="Toggle done"
                  >
                    {done && <Check size={12} strokeWidth={3.5} />}
                  </button>
                  <span className={cn('min-w-0 flex-1 truncate text-[13.5px] font-medium', done ? 'text-faint line-through' : 'text-ink')}>{t.title}</span>
                  <UserAvatar user={userById(ws, t.assigneeIds[0])} size={18} ring={false} className="opacity-70" />
                </div>
              )
            })}
            {!actionTasks.length && <p className="px-1.5 py-3 text-[12.5px] font-medium text-faint">Decisions become action items here — they land in My Tasks too.</p>}
          </div>
          <div className="mt-2 flex gap-2">
            <TextInput value={newAction} onChange={(e) => setNewAction(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addActionItem()} placeholder="Add an action item…" />
            <Btn variant="soft" onClick={addActionItem} disabled={!newAction.trim()}><Plus size={15} /></Btn>
          </div>
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <SectionCard>
          <h2 className="mb-2 font-display text-[15px] font-semibold text-ink">Shared notes</h2>
          <p className="mb-2 text-[11.5px] font-medium text-faint">Both of you see and edit these.</p>
          <TextArea value={shared} onChange={(e) => saveShared(e.target.value)} rows={5} placeholder="Decisions, context, things worth remembering…" />
        </SectionCard>
        <SectionCard>
          <h2 className="mb-2 flex items-center gap-2 font-display text-[15px] font-semibold text-ink"><Lock size={14} className="text-gold" /> Private notes</h2>
          <p className="mb-2 text-[11.5px] font-medium text-faint">Only you. {firstName(other?.name)} keeps their own.</p>
          <TextArea value={privateNote} onChange={(e) => savePrivate(e.target.value)} rows={5} placeholder="Observations, coaching ideas, things to watch…" />
        </SectionCard>
      </div>

      {/* Wrap up */}
      <Modal open={endOpen} onClose={() => setEndOpen(false)} width={500}>
        <ModalTitle onClose={() => setEndOpen(false)} kicker="Wrap up">How did it land?</ModalTitle>
        <Field label="Summary (both of you will see this)">
          <TextArea value={summary} onChange={(e) => setSummary(e.target.value)} rows={4} placeholder="What was decided, what's next…" />
        </Field>
        <div className="mt-3 space-y-2.5">
          {meeting.recurrence && meeting.recurrence !== 'none' && (
            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-ink">
              <input type="checkbox" checked={scheduleNext} onChange={(e) => setScheduleNext(e.target.checked)} className="h-4 w-4 accent-[#1E5B45]" />
              Schedule the next one ({meeting.recurrence})
            </label>
          )}
          <label className={cn('flex cursor-pointer items-center gap-2.5 text-[13px] font-semibold', scheduleNext ? 'text-ink' : 'text-faint')}>
            <input type="checkbox" disabled={!scheduleNext} checked={rollover && scheduleNext} onChange={(e) => setRollover(e.target.checked)} className="h-4 w-4 accent-[#1E5B45]" />
            Carry unfinished talking points forward
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
          <Btn onClick={() => setEndOpen(false)}>Not yet</Btn>
          <Btn variant="primary" onClick={() => void endMeeting()}><Send size={14} /> Wrap up</Btn>
        </div>
      </Modal>
    </div>
  )
}

// ─── List ─────────────────────────────────────────────────────────────────────

export function Meetings() {
  const ws = useWs()
  const ui = useUI()
  const detailId = useUI((s) => s.meetingDetailId)
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming')
  const [newOpen, setNewOpen] = useState(false)
  const me = ws.me

  const detail = ws.meetings.find((m) => m.id === detailId)
  if (detail) return <MeetingDetail meeting={detail} />

  const list = ws.meetings
    .filter((m) => m.status === tab)
    .sort((a, b) => (tab === 'upcoming' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)))

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Segmented
          options={[
            { value: 'upcoming' as const, label: `Upcoming · ${ws.meetings.filter((m) => m.status === 'upcoming').length}` },
            { value: 'past' as const, label: 'Past' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <Btn variant="primary" onClick={() => setNewOpen(true)}><Plus size={15} strokeWidth={2.6} /> New 1:1</Btn>
      </div>

      {!list.length && (
        <EmptyState
          art={<EmptyArt variant="canoe" className="w-full" />}
          title={tab === 'upcoming' ? 'No 1:1s on the calendar' : 'No past meetings yet'}
          desc={tab === 'upcoming' ? 'The best leaders at the Woods share one habit: a real conversation with each person, every week.' : 'Wrapped meetings keep their notes and summaries here.'}
          action={tab === 'upcoming' ? <Btn variant="primary" onClick={() => setNewOpen(true)}><Plus size={15} /> Schedule your first</Btn> : undefined}
        />
      )}

      <div className="space-y-2">
        {list.map((m) => {
          const other = userById(ws, m.ownerId === me.id ? m.withId : m.ownerId)
          const points = ws.meetingPoints.filter((p) => p.meetingId === m.id)
          const openPoints = points.filter((p) => !p.done).length
          return (
            <button
              key={m.id}
              onClick={() => ui.openMeeting(m.id)}
              className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 text-left shadow-card transition-all hover:-translate-y-px hover:border-faint hover:shadow-lift"
            >
              <UserAvatar user={other} size={42} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-bold text-ink">{m.title}</p>
                <p className="text-[12px] font-medium text-dim">
                  {fmtWhen(m.date)} · {m.duration} min
                  {tab === 'upcoming' && openPoints > 0 && <span className="ml-2 rounded-md bg-pine/10 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-pine">{openPoints} to discuss</span>}
                  {tab === 'past' && m.endedAt && <span className="ml-2 font-mono text-[10.5px] text-faint">wrapped {relTime(m.endedAt)}</span>}
                </p>
              </div>
              <ChevronRight size={16} className="shrink-0 text-faint" />
            </button>
          )
        })}
      </div>

      <NewMeetingModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  )
}
