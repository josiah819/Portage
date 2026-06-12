import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Award, Crown, Send, Sparkles, X } from 'lucide-react'
import { cn, plural, relTime } from '@/lib/utils'
import { act } from '@/store/data'
import { useUI } from '@/store/ui'
import { post } from '@/lib/api'
import { EmptyArt } from '@/components/graphics'
import { Btn, EmptyState, Field, Modal, ModalTitle, TextArea } from '@/components/ui'
import { PersonPicker, SectionCard, SectionHead, UserAvatar, ValueBadge, firstName, userById, useWs } from '@/components/grow-bits'

const REACTIONS = ['👏', '❤️', '🔥', '🎉'] as const

function GiveKudosModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ws = useWs()
  const fireConfetti = useUI((s) => s.fireConfetti)
  const [toIds, setToIds] = useState<string[]>([])
  const [valueId, setValueId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)

  useEffect(() => { if (open) { setToIds([]); setValueId(ws.org.values[0]?.id ?? null); setMessage('') } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    const ok = await act(() => post('/kudos', { toIds, valueId, message: message.trim() }), { title: 'Kudos sent 🎉' })
    if (ok) { fireConfetti(); onClose() }
  }

  return (
    <>
      <Modal open={open} onClose={onClose} width={540}>
        <ModalTitle onClose={onClose} kicker="Recognition">Give kudos</ModalTitle>
        <Field label="To">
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
        <Field label="Which value did they live out?" className="mt-3.5">
          <div className="flex flex-wrap gap-1.5">
            {ws.org.values.map((v) => (
              <button
                key={v.id}
                onClick={() => setValueId(v.id)}
                title={v.desc}
                className={cn('inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-bold transition-all active:scale-95', valueId === v.id ? 'border-gold/70 bg-gold/15 text-gold' : 'border-line text-dim hover:border-faint')}
              >
                <span aria-hidden>{v.emoji}</span> {v.name}
              </button>
            ))}
          </div>
        </Field>
        <Field label="The story" className="mt-3.5">
          <TextArea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} placeholder="What did they do? Why did it matter? Details make it land." />
        </Field>
        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" disabled={!toIds.length || !message.trim()} onClick={() => void submit()}><Send size={14} /> Post to the wall</Btn>
        </div>
      </Modal>
      <PersonPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={(ids) => setToIds([...new Set([...toIds, ...ids])])} multi exclude={[ws.me.id, ...toIds]} title="Who earned it?" />
    </>
  )
}

export function Recognition() {
  const ws = useWs()
  const ui = useUI()
  const me = ws.me
  const [giveOpen, setGiveOpen] = useState(false)
  const [valueFilter, setValueFilter] = useState<string | null>(null)

  const kudos = valueFilter ? ws.kudos.filter((k) => k.valueId === valueFilter) : ws.kudos

  const leaders = useMemo(() => {
    const cutoff = new Date(Date.now() - 30 * 86400_000).toISOString()
    const recent = ws.kudos.filter((k) => k.createdAt > cutoff)
    const count = (sel: (k: typeof recent[number]) => string) => {
      const m = new Map<string, number>()
      for (const k of recent) m.set(sel(k), (m.get(sel(k)) ?? 0) + 1)
      return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
    }
    return { received: count((k) => k.toId), given: count((k) => k.fromId), total: recent.length }
  }, [ws.kudos])

  const react = (id: string, emoji: string) => void act(() => post(`/kudos/${id}/react`, { emoji }))

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setValueFilter(null)}
          className={cn('h-8 rounded-full border px-3 text-[12.5px] font-bold transition-colors', !valueFilter ? 'border-pine/60 bg-pine/10 text-pine' : 'border-line text-dim hover:border-faint')}
        >
          All values
        </button>
        {ws.org.values.map((v) => (
          <button
            key={v.id}
            onClick={() => setValueFilter(valueFilter === v.id ? null : v.id)}
            className={cn('inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-bold transition-colors', valueFilter === v.id ? 'border-gold/70 bg-gold/15 text-gold' : 'border-line text-dim hover:border-faint')}
          >
            <span aria-hidden>{v.emoji}</span> {v.name}
          </button>
        ))}
        <Btn variant="primary" className="ml-auto" onClick={() => setGiveOpen(true)}>
          <Sparkles size={15} /> Give kudos
        </Btn>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Wall */}
        <div className="space-y-3 lg:col-span-2">
          {!kudos.length && (
            <EmptyState
              art={<EmptyArt variant="campfire" className="w-full" />}
              title="The wall is waiting"
              desc="Someone did something great this week. You saw it. Say it."
              action={<Btn variant="primary" onClick={() => setGiveOpen(true)}><Sparkles size={15} /> Give the first kudos</Btn>}
            />
          )}
          {kudos.map((k, i) => {
            const from = userById(ws, k.fromId)
            const to = userById(ws, k.toId)
            const value = ws.org.values.find((v) => v.id === k.valueId)
            return (
              <motion.div key={k.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.05, 0.3), duration: 0.35 }}>
                <SectionCard className="relative overflow-hidden">
                  <div className="absolute -right-7 -top-7 h-20 w-20 rounded-full bg-gold/[0.08]" />
                  <div className="flex items-center gap-2.5">
                    <button onClick={() => from && ui.openProfile(from.id)}><UserAvatar user={from} size={34} ring={false} /></button>
                    <div className="min-w-0 flex-1 text-[13px] font-semibold leading-tight text-dim">
                      <button className="font-bold text-ink hover:underline" onClick={() => from && ui.openProfile(from.id)}>{from?.name}</button>
                      {' '}sent kudos to{' '}
                      <button className="font-bold text-ink hover:underline" onClick={() => to && ui.openProfile(to.id)}>{to?.name}</button>
                      <span className="mt-0.5 block font-mono text-[10.5px] font-medium text-faint">{relTime(k.createdAt)}</span>
                    </div>
                    <ValueBadge value={value} />
                  </div>
                  <p className="mt-3 text-[14px] font-medium leading-relaxed text-ink">{k.message}</p>
                  <div className="mt-3 flex items-center gap-1.5">
                    {REACTIONS.map((emoji) => {
                      const reactors = k.reactions[emoji] ?? []
                      const mine = reactors.includes(me.id)
                      return (
                        <button
                          key={emoji}
                          onClick={() => react(k.id, emoji)}
                          className={cn(
                            'inline-flex h-7 items-center gap-1 rounded-full border px-2 text-[13px] transition-all active:scale-90',
                            mine ? 'border-pine/50 bg-pine/10' : reactors.length ? 'border-line bg-sunken' : 'border-transparent opacity-50 hover:opacity-100 hover:border-line',
                          )}
                          aria-label={`React ${emoji}`}
                        >
                          {emoji}
                          {reactors.length > 0 && <span className="font-mono text-[10.5px] font-bold text-dim">{reactors.length}</span>}
                        </button>
                      )
                    })}
                  </div>
                </SectionCard>
              </motion.div>
            )
          })}
        </div>

        {/* Leaderboard */}
        <div className="space-y-4">
          <SectionCard>
            <SectionHead title={<span className="flex items-center gap-2"><Crown size={15} className="text-gold" /> Last 30 days</span>} sub={plural(leaders.total, 'kudos sent', 'kudos sent')} />
            <p className="fieldnote mb-2">Most celebrated</p>
            <div className="space-y-1.5">
              {leaders.received.map(([id, n], i) => {
                const u = userById(ws, id)
                return (
                  <button key={id} onClick={() => ui.openProfile(id)} className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-sunken">
                    <span className="w-4 font-mono text-[11px] font-bold text-faint">{i + 1}</span>
                    <UserAvatar user={u} size={26} ring={false} />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{u?.name}</span>
                    <span className="font-mono text-[11.5px] font-bold tabular text-gold">{n}</span>
                  </button>
                )
              })}
            </div>
            <p className="fieldnote mb-2 mt-4">Most generous</p>
            <div className="space-y-1.5">
              {leaders.given.map(([id, n], i) => {
                const u = userById(ws, id)
                return (
                  <button key={id} onClick={() => ui.openProfile(id)} className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-sunken">
                    <span className="w-4 font-mono text-[11px] font-bold text-faint">{i + 1}</span>
                    <UserAvatar user={u} size={26} ring={false} />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{u?.name}</span>
                    <span className="font-mono text-[11.5px] font-bold tabular text-pine">{n}</span>
                  </button>
                )
              })}
            </div>
          </SectionCard>

          <SectionCard>
            <SectionHead title={<span className="flex items-center gap-2"><Award size={15} className="text-pine" /> Values in the wild</span>} />
            <div className="space-y-2.5">
              {ws.org.values.map((v) => {
                const n = ws.kudos.filter((k) => k.valueId === v.id).length
                const max = Math.max(1, ...ws.org.values.map((x) => ws.kudos.filter((k) => k.valueId === x.id).length))
                return (
                  <div key={v.id}>
                    <div className="mb-1 flex items-center justify-between text-[12px] font-semibold">
                      <span className="text-ink">{v.emoji} {v.name}</span>
                      <span className="font-mono tabular text-dim">{n}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-sunken">
                      <motion.div className="h-full rounded-full bg-gold/80" initial={{ width: 0 }} animate={{ width: `${(n / max) * 100}%` }} transition={{ duration: 0.8 }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </SectionCard>
        </div>
      </div>

      <GiveKudosModal open={giveOpen} onClose={() => setGiveOpen(false)} />
    </div>
  )
}
