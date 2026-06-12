import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Eye, HandHeart, Inbox, MessageCirclePlus, Send, Sparkles, Sprout, X } from 'lucide-react'
import { cn, relTime } from '@/lib/utils'
import { act } from '@/store/data'
import { post } from '@/lib/api'
import { EmptyArt } from '@/components/graphics'
import { Btn, EmptyState, Field, Modal, ModalTitle, Segmented, TextArea } from '@/components/ui'
import { PersonPicker, SectionCard, UserAvatar, UserChip, firstName, userById, useWs } from '@/components/grow-bits'

const PROMPTS = [
  'What’s one thing I should keep doing, and one thing I should do differently?',
  'How did my part of the last project land for you?',
  'Where do you see me holding back?',
  'What’s one skill you think I should invest in this season?',
]

function RequestModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ws = useWs()
  const [toIds, setToIds] = useState<string[]>([])
  const [prompt, setPrompt] = useState(PROMPTS[0])
  const [custom, setCustom] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)

  useEffect(() => { if (open) { setToIds([]); setPrompt(PROMPTS[0]); setCustom('') } }, [open])

  const finalPrompt = custom.trim() || prompt
  const submit = async () => {
    if (await act(() => post('/feedback/request', { toIds, prompt: finalPrompt }), { title: 'Feedback requested', detail: `${toIds.length} ${toIds.length === 1 ? 'person' : 'people'} asked` })) onClose()
  }

  return (
    <>
      <Modal open={open} onClose={onClose} width={540}>
        <ModalTitle onClose={onClose} kicker="Ask for it">Request feedback</ModalTitle>
        <Field label="From">
          <div className="flex flex-wrap items-center gap-1.5">
            {toIds.map((id) => {
              const u = userById(ws, id)
              return (
                <span key={id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-sunken py-1 pl-1 pr-2 text-[12px] font-semibold text-ink">
                  <UserAvatar user={u} size={20} ring={false} /> {firstName(u?.name)}
                  <button onClick={() => setToIds(toIds.filter((x) => x !== id))} aria-label="Remove"><X size={12} className="text-faint" /></button>
                </span>
              )
            })}
            <Btn size="sm" variant="outline" onClick={() => setPickerOpen(true)}>+ Add people</Btn>
          </div>
        </Field>
        <Field label="The question" className="mt-3.5">
          <div className="space-y-1.5">
            {PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => { setPrompt(p); setCustom('') }}
                className={cn('block w-full rounded-xl border px-3 py-2 text-left text-[12.5px] font-medium leading-snug transition-colors', !custom.trim() && prompt === p ? 'border-pine/60 bg-pine/[0.07] text-ink' : 'border-line text-dim hover:border-faint')}
              >
                {p}
              </button>
            ))}
            <TextArea value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="…or write your own question" />
          </div>
        </Field>
        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" disabled={!toIds.length || !finalPrompt} onClick={() => void submit()}><Send size={14} /> Ask</Btn>
        </div>
      </Modal>
      <PersonPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={(ids) => setToIds([...new Set([...toIds, ...ids])])} multi exclude={[ws.me.id, ...toIds]} title="Who should weigh in?" />
    </>
  )
}

function GiveModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ws = useWs()
  const [toId, setToId] = useState<string | null>(null)
  const [fbType, setFbType] = useState<'praise' | 'growth'>('praise')
  const [message, setMessage] = useState('')
  const [visibility, setVisibility] = useState<'private' | 'manager'>('private')
  const [pickerOpen, setPickerOpen] = useState(false)
  useEffect(() => { if (open) { setToId(null); setFbType('praise'); setMessage(''); setVisibility('private') } }, [open])
  const to = userById(ws, toId)

  const submit = async () => {
    if (!toId) return
    if (await act(() => post('/feedback/give', { toId, fbType, message: message.trim(), visibility }), { title: 'Feedback shared', detail: `${firstName(to?.name)} will see it privately` })) onClose()
  }

  return (
    <>
      <Modal open={open} onClose={onClose} width={520}>
        <ModalTitle onClose={onClose} kicker="Offer it">Give feedback</ModalTitle>
        <div className="space-y-3.5">
          <Field label="To">
            <Btn variant="outline" className="w-full justify-start" onClick={() => setPickerOpen(true)}>
              {to ? <span className="inline-flex items-center gap-2"><UserAvatar user={to} size={20} ring={false} />{to.name}</span> : 'Pick a teammate'}
            </Btn>
          </Field>
          <Field label="Kind">
            <Segmented
              options={[
                { value: 'praise' as const, label: <span className="inline-flex items-center gap-1.5"><Sparkles size={13} /> Praise</span> },
                { value: 'growth' as const, label: <span className="inline-flex items-center gap-1.5"><Sprout size={13} /> Growth</span> },
              ]}
              value={fbType} onChange={setFbType} className="w-full"
            />
          </Field>
          <Field label={fbType === 'praise' ? 'What did they do well?' : 'What would make them even better?'}>
            <TextArea
              value={message} onChange={(e) => setMessage(e.target.value)} rows={4}
              placeholder={fbType === 'praise' ? 'Name the behaviour and the impact…' : 'Specific, kind and forward-looking…'}
            />
          </Field>
          <Field label="Who can see it">
            <Segmented
              options={[
                { value: 'private' as const, label: 'Just them' },
                { value: 'manager' as const, label: 'Them + their leader' },
              ]}
              value={visibility} onChange={setVisibility} className="w-full"
            />
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" disabled={!toId || !message.trim()} onClick={() => void submit()}><Send size={14} /> Share</Btn>
        </div>
      </Modal>
      <PersonPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={(ids) => setToId(ids[0] ?? null)} exclude={[ws.me.id]} title="Feedback for…" />
    </>
  )
}

export function Feedback() {
  const ws = useWs()
  const me = ws.me
  const [tab, setTab] = useState<'inbox' | 'received' | 'given'>('inbox')
  const [reqOpen, setReqOpen] = useState(false)
  const [giveOpen, setGiveOpen] = useState(false)
  const [respondId, setRespondId] = useState<string | null>(null)
  const [response, setResponse] = useState('')

  const inbox = ws.feedback.filter((f) => f.kind === 'request' && f.responderId === me.id && f.status === 'pending')
  const received = ws.feedback.filter((f) =>
    (f.kind === 'request' && f.requesterId === me.id) ||
    (f.kind === 'given' && f.toId === me.id) ||
    (f.kind === 'given' && f.visibility === 'manager' && ws.users.some((u) => u.id === f.toId && u.managerId === me.id)),
  )
  const given = ws.feedback.filter((f) => (f.kind === 'request' && f.responderId === me.id && f.status !== 'pending') || (f.kind === 'given' && f.fromId === me.id))

  const respondTo = ws.feedback.find((f) => f.id === respondId)
  const sendResponse = async () => {
    if (!respondId) return
    if (await act(() => post(`/feedback/${respondId}/respond`, { response: response.trim() }), { title: 'Response sent' })) {
      setRespondId(null); setResponse('')
    }
  }

  const list = tab === 'inbox' ? inbox : tab === 'received' ? received : given

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={[
            { value: 'inbox' as const, label: <span className="inline-flex items-center gap-1.5"><Inbox size={13} /> Inbox{inbox.length ? ` · ${inbox.length}` : ''}</span> },
            { value: 'received' as const, label: 'For me' },
            { value: 'given' as const, label: 'From me' },
          ]}
          value={tab} onChange={setTab}
        />
        <div className="flex gap-2">
          <Btn onClick={() => setGiveOpen(true)}><HandHeart size={15} /> Give</Btn>
          <Btn variant="primary" onClick={() => setReqOpen(true)}><MessageCirclePlus size={15} /> Ask</Btn>
        </div>
      </div>

      {!list.length && (
        <EmptyState
          art={<EmptyArt variant="campfire" className="w-full" />}
          title={tab === 'inbox' ? 'Nothing waiting on you' : tab === 'received' ? 'No feedback yet' : 'Nothing shared yet'}
          desc={tab === 'inbox' ? 'When teammates ask for your perspective, it lands here.' : 'Feedback is a gift — ask for one.'}
          action={tab !== 'inbox' ? <Btn variant="primary" onClick={() => setReqOpen(true)}><MessageCirclePlus size={15} /> Request feedback</Btn> : undefined}
        />
      )}

      <div className="space-y-3">
        {list.map((f, i) => {
          const isRequest = f.kind === 'request'
          const counterpart = isRequest
            ? userById(ws, tab === 'inbox' || tab === 'given' ? f.requesterId : f.responderId)
            : userById(ws, tab === 'given' ? f.toId : f.fromId)
          return (
            <motion.div
              key={f.id}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.04, 0.25) }}
            >
              <SectionCard className={cn(tab === 'inbox' && 'border-pine/40')}>
                <div className="flex items-center gap-2.5">
                  <UserChip user={counterpart} sub={counterpart?.title ?? undefined} />
                  <span className="ml-auto flex shrink-0 items-center gap-2">
                    {f.kind === 'given' && (
                      <span className={cn('inline-flex h-6 items-center gap-1 rounded-full px-2 text-[10.5px] font-bold', f.fbType === 'praise' ? 'bg-gold/15 text-gold' : 'bg-lake/15 text-lake')}>
                        {f.fbType === 'praise' ? <Sparkles size={11} /> : <Sprout size={11} />}
                        {f.fbType === 'praise' ? 'Praise' : 'Growth'}
                      </span>
                    )}
                    {f.visibility === 'manager' && <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-faint"><Eye size={11} /> +leader</span>}
                    <span className="font-mono text-[10.5px] text-faint">{relTime(f.createdAt)}</span>
                  </span>
                </div>

                {isRequest ? (
                  <>
                    <p className="mt-3 rounded-xl bg-sunken/70 p-3 text-[13px] font-semibold leading-relaxed text-ink">“{f.prompt}”</p>
                    {f.status === 'answered' && f.response && (
                      <p className="mt-2.5 text-[13.5px] font-medium leading-relaxed text-dim">{f.response}</p>
                    )}
                    {f.status === 'declined' && <p className="mt-2.5 text-[12.5px] font-medium italic text-faint">Politely declined.</p>}
                    {f.status === 'pending' && tab === 'inbox' && (
                      <div className="mt-3 flex gap-2">
                        <Btn variant="primary" size="sm" onClick={() => { setRespondId(f.id); setResponse('') }}>Respond</Btn>
                        <Btn variant="ghost" size="sm" onClick={() => void act(() => post(`/feedback/${f.id}/decline`), { title: 'Declined politely' })}>Decline</Btn>
                      </div>
                    )}
                    {f.status === 'pending' && tab === 'received' && <p className="mt-2.5 text-[12px] font-semibold text-faint">Waiting on {firstName(userById(ws, f.responderId)?.name)}…</p>}
                  </>
                ) : (
                  <p className="mt-3 text-[13.5px] font-medium leading-relaxed text-ink">{f.message}</p>
                )}
              </SectionCard>
            </motion.div>
          )
        })}
      </div>

      <RequestModal open={reqOpen} onClose={() => setReqOpen(false)} />
      <GiveModal open={giveOpen} onClose={() => setGiveOpen(false)} />

      <Modal open={!!respondTo} onClose={() => setRespondId(null)} width={520}>
        <ModalTitle onClose={() => setRespondId(null)} kicker={`For ${firstName(userById(ws, respondTo?.requesterId)?.name)}`}>Your honest take</ModalTitle>
        <p className="mb-3 rounded-xl bg-sunken/70 p-3 text-[13px] font-semibold leading-relaxed text-ink">“{respondTo?.prompt}”</p>
        <TextArea autoFocus value={response} onChange={(e) => setResponse(e.target.value)} rows={5} placeholder="Specific beats vague. Kind beats nice." />
        <div className="mt-4 flex justify-end gap-2 border-t border-line pt-4">
          <Btn onClick={() => setRespondId(null)}>Later</Btn>
          <Btn variant="primary" disabled={!response.trim()} onClick={() => void sendResponse()}><Send size={14} /> Send</Btn>
        </div>
      </Modal>
    </div>
  )
}
