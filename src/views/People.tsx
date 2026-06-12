import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { format, parseISO } from 'date-fns'
import {
  ArrowLeft, Award, CalendarHeart, Compass, Mail, MapPin, MessageCirclePlus, Pencil,
  Phone, Save, Search, Sparkles, Network, Cake,
} from 'lucide-react'
import { cn, initials } from '@/lib/utils'
import type { User } from '@/types'
import { act, useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { patch, post } from '@/lib/api'
import { Btn, Field, MiniBar, Modal, ModalTitle, Segmented, TextArea, TextInput } from '@/components/ui'
import { GoalStatusPill, RoleBadge, SectionCard, SectionHead, UserAvatar, ValueBadge, firstName, userById, useFeature, useWs } from '@/components/grow-bits'

function tenure(startDate: string | null): string | null {
  if (!startDate) return null
  const years = (Date.now() - parseISO(startDate).getTime()) / (365.25 * 86400_000)
  if (years < 1) return `${Math.max(1, Math.round(years * 12))} months at the Woods`
  return `${Math.floor(years)} ${Math.floor(years) === 1 ? 'year' : 'years'} at the Woods`
}

function EditProfileModal({ user, open, onClose }: { user: User; open: boolean; onClose: () => void }) {
  const [bio, setBio] = useState(user.bio ?? '')
  const [funFact, setFunFact] = useState(user.funFact ?? '')
  const [phone, setPhone] = useState(user.phone ?? '')
  const [disc, setDisc] = useState(user.personality.disc ?? '')
  const [ennea, setEnnea] = useState(user.personality.enneagram ?? '')
  const [strengths, setStrengths] = useState((user.personality.strengths ?? []).join(', '))
  const [style, setStyle] = useState(user.personality.style ?? '')

  const save = async () => {
    const ok = await act(() => patch('/me', {
      bio: bio.trim() || null, funFact: funFact.trim() || null, phone: phone.trim() || null,
      personality: { disc: disc.trim() || null, enneagram: ennea.trim() || null, strengths: strengths.split(',').map((s) => s.trim()).filter(Boolean), style: style.trim() || null },
    }), { title: 'Profile updated' })
    if (ok) onClose()
  }

  return (
    <Modal open={open} onClose={onClose} width={540}>
      <ModalTitle onClose={onClose} kicker="Your best self">Edit profile</ModalTitle>
      <div className="space-y-3.5">
        <Field label="Bio"><TextArea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A line or two about you…" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone"><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Field label="Fun fact"><TextInput value={funFact} onChange={(e) => setFunFact(e.target.value)} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="DISC"><TextInput value={disc} onChange={(e) => setDisc(e.target.value)} placeholder="e.g. S/C — Steady Hand" /></Field>
          <Field label="Enneagram"><TextInput value={ennea} onChange={(e) => setEnnea(e.target.value)} placeholder="e.g. 9 — The Peacemaker" /></Field>
        </div>
        <Field label="Top strengths (comma-separated)"><TextInput value={strengths} onChange={(e) => setStrengths(e.target.value)} placeholder="Empathy, Focus, Humour" /></Field>
        <Field label="How to work with me"><TextArea value={style} onChange={(e) => setStyle(e.target.value)} placeholder="Mornings are for deep work; radio beats email…" /></Field>
      </div>
      <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
        <Btn onClick={onClose}>Cancel</Btn>
        <Btn variant="primary" onClick={() => void save()}><Save size={14} /> Save</Btn>
      </div>
    </Modal>
  )
}

function Profile({ user }: { user: User }) {
  const ws = useWs()
  const ui = useUI()
  const me = ws.me
  const isMe = user.id === me.id
  const manager = userById(ws, user.managerId)
  const reports = ws.users.filter((u) => u.managerId === user.id && u.active)
  const goals = ws.goals.filter((g) => g.ownerId === user.id && !g.archived)
  const kudosReceived = ws.kudos.filter((k) => k.toId === user.id)
  const [editOpen, setEditOpen] = useState(false)
  const fMeetings = useFeature('meetings')
  const fKudos = useFeature('recognition')
  const fFeedback = useFeature('feedback')
  const t = tenure(user.startDate)

  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={() => ui.openProfile(null)} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-dim transition-colors hover:text-ink">
        <ArrowLeft size={15} /> Everyone
      </button>

      <SectionCard className="relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-16" style={{ background: `linear-gradient(120deg, ${user.color ?? '#1E5B45'}22, transparent 70%)` }} />
        <div className="relative flex flex-wrap items-end gap-4 pt-4">
          <UserAvatar user={user} size={76} className="text-[26px]" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[24px] font-semibold tracking-tight text-ink">{user.name}</h1>
              <RoleBadge role={user.role} />
            </div>
            <p className="text-[13.5px] font-semibold text-dim">{user.title} · {user.dept}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px] text-faint">
              {t && <span>{t}</span>}
              {user.birthday && <span className="inline-flex items-center gap-1"><Cake size={11} /> {format(new Date(2000, Number(user.birthday.slice(0, 2)) - 1, Number(user.birthday.slice(3, 5))), 'MMMM d')}</span>}
              {user.location && <span className="inline-flex items-center gap-1"><MapPin size={11} /> {user.location}</span>}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {isMe && <Btn size="sm" variant="outline" onClick={() => setEditOpen(true)}><Pencil size={13} /> Edit profile</Btn>}
            {!isMe && fMeetings && <Btn size="sm" variant="outline" onClick={() => ui.setView('meetings')}><CalendarHeart size={13} /> Book 1:1</Btn>}
            {!isMe && fKudos && <Btn size="sm" variant="primary" onClick={() => ui.setView('recognition')}><Sparkles size={13} /> Kudos</Btn>}
            {!isMe && fFeedback && <Btn size="sm" onClick={() => ui.setView('feedback')}><MessageCirclePlus size={13} /> Feedback</Btn>}
          </div>
        </div>
        {user.bio && <p className="relative mt-4 text-[13.5px] font-medium leading-relaxed text-dim">{user.bio}</p>}
        <div className="relative mt-4 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line pt-3.5 text-[12px] font-semibold text-dim">
          <a href={`mailto:${user.email}`} className="inline-flex items-center gap-1.5 hover:text-pine"><Mail size={13} /> {user.email}</a>
          {user.phone && <a href={`tel:${user.phone}`} className="inline-flex items-center gap-1.5 hover:text-pine"><Phone size={13} /> {user.phone}</a>}
          {manager && (
            <button onClick={() => ui.openProfile(manager.id)} className="inline-flex items-center gap-1.5 hover:text-pine">
              <Network size={13} /> reports to {manager.name}
            </button>
          )}
        </div>
      </SectionCard>

      {/* Best self */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <SectionCard>
          <SectionHead title={<span className="flex items-center gap-2"><Compass size={15} className="text-lake" /> Working with {firstName(user.name)}</span>} />
          <div className="space-y-3">
            {user.personality.disc && (
              <div><p className="fieldnote">DISC</p><p className="mt-0.5 text-[13.5px] font-bold text-ink">{user.personality.disc}</p></div>
            )}
            {user.personality.enneagram && (
              <div><p className="fieldnote">Enneagram</p><p className="mt-0.5 text-[13.5px] font-bold text-ink">{user.personality.enneagram}</p></div>
            )}
            {(user.personality.strengths?.length ?? 0) > 0 && (
              <div>
                <p className="fieldnote mb-1.5">Strengths</p>
                <div className="flex flex-wrap gap-1.5">
                  {user.personality.strengths!.map((s) => (
                    <span key={s} className="rounded-full bg-pine/[0.09] px-2.5 py-1 text-[11.5px] font-bold text-pine">{s}</span>
                  ))}
                </div>
              </div>
            )}
            {user.personality.style && (
              <div><p className="fieldnote">Style notes</p><p className="mt-0.5 text-[13px] font-medium leading-relaxed text-dim">{user.personality.style}</p></div>
            )}
            {user.funFact && (
              <div className="rounded-xl bg-gold/[0.09] p-3"><p className="fieldnote text-gold">Fun fact</p><p className="mt-0.5 text-[13px] font-semibold text-ink">{user.funFact}</p></div>
            )}
          </div>
        </SectionCard>

        <div className="space-y-4">
          {goals.length > 0 && (
            <SectionCard>
              <SectionHead title="Goals" />
              <div className="space-y-2.5">
                {goals.slice(0, 4).map((g) => (
                  <button key={g.id} onClick={() => ui.openGoal(g.id)} className="block w-full rounded-xl border border-line p-3 text-left transition-all hover:border-faint hover:shadow-card">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-[12.5px] font-bold text-ink">{g.title}</span>
                      <GoalStatusPill status={g.status} />
                    </div>
                    <MiniBar value={g.progress} className="mt-2" />
                  </button>
                ))}
              </div>
            </SectionCard>
          )}
          {reports.length > 0 && (
            <SectionCard>
              <SectionHead title={`Leads ${reports.length} ${reports.length === 1 ? 'person' : 'people'}`} />
              <div className="flex flex-wrap gap-2">
                {reports.map((r) => (
                  <button key={r.id} onClick={() => ui.openProfile(r.id)} className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 transition-colors hover:bg-sunken">
                    <UserAvatar user={r} size={24} ring={false} />
                    <span className="text-[12px] font-semibold text-ink">{firstName(r.name)}</span>
                  </button>
                ))}
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      {/* Kudos shelf */}
      {fKudos && kudosReceived.length > 0 && (
        <SectionCard className="mt-4">
          <SectionHead title={<span className="flex items-center gap-2"><Award size={15} className="text-gold" /> Kudos shelf · {kudosReceived.length}</span>} />
          <div className="space-y-2.5">
            {kudosReceived.slice(0, 4).map((k) => {
              const from = userById(ws, k.fromId)
              const value = ws.org.values.find((v) => v.id === k.valueId)
              return (
                <div key={k.id} className="rounded-xl border border-line p-3">
                  <div className="flex items-center gap-2">
                    <UserAvatar user={from} size={20} ring={false} />
                    <span className="text-[11.5px] font-semibold text-dim">from {from?.name}</span>
                    <ValueBadge value={value} small className="ml-auto" />
                  </div>
                  <p className="mt-1.5 text-[12.5px] font-medium leading-relaxed text-ink">{k.message}</p>
                </div>
              )
            })}
          </div>
        </SectionCard>
      )}

      {isMe && <EditProfileModal user={user} open={editOpen} onClose={() => setEditOpen(false)} />}
    </div>
  )
}

function OrgChartNode({ user, depth }: { user: User; depth: number }) {
  const ws = useWs()
  const ui = useUI()
  const reports = ws.users.filter((u) => u.managerId === user.id && u.active)
  return (
    <div className={cn(depth > 0 && 'ml-5 border-l-2 border-line pl-4 md:ml-7 md:pl-5')}>
      <button
        onClick={() => ui.openProfile(user.id)}
        className="my-1 flex w-full max-w-md items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2 text-left shadow-card transition-all hover:border-faint hover:shadow-lift"
      >
        <UserAvatar user={user} size={30} ring={false} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold text-ink">{user.name}</span>
          <span className="block truncate text-[10.5px] font-semibold text-faint">{user.title}</span>
        </span>
        {reports.length > 0 && <span className="shrink-0 rounded-full bg-sunken px-2 py-0.5 font-mono text-[10px] font-bold text-dim">{reports.length}</span>}
      </button>
      {reports.map((r) => <OrgChartNode key={r.id} user={r} depth={depth + 1} />)}
    </div>
  )
}

export function People() {
  const ws = useWs()
  const ui = useUI()
  const profileId = useUI((s) => s.profileUserId)
  const [tab, setTab] = useState<'directory' | 'org'>('directory')
  const [q, setQ] = useState('')
  const [dept, setDept] = useState<string | null>(null)

  const profile = ws.users.find((u) => u.id === profileId)
  if (profile) return <Profile user={profile} />

  const people = ws.users
    .filter((u) => u.active)
    .filter((u) => !dept || u.dept === dept)
    .filter((u) => !q || (u.name + ' ' + (u.title ?? '') + ' ' + (u.dept ?? '')).toLowerCase().includes(q.toLowerCase()))

  const roots = ws.users.filter((u) => u.active && (!u.managerId || !ws.users.some((m) => m.id === u.managerId && m.active)))

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          options={[{ value: 'directory' as const, label: 'Directory' }, { value: 'org' as const, label: <span className="inline-flex items-center gap-1.5"><Network size={13} /> Org chart</span> }]}
          value={tab} onChange={setTab}
        />
        {tab === 'directory' && (
          <div className="relative ml-auto w-full sm:w-60">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input
              value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people…"
              className="h-9 w-full rounded-xl border border-line bg-surface pl-8 pr-3 text-[13px] font-medium text-ink placeholder:text-faint focus:border-pine/60 focus:outline-none focus:ring-2 focus:ring-pine/20"
            />
          </div>
        )}
      </div>

      {tab === 'directory' && (
        <>
          <div className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
            <button onClick={() => setDept(null)} className={cn('h-8 shrink-0 rounded-full border px-3 text-[12px] font-bold transition-colors', !dept ? 'border-pine/60 bg-pine/10 text-pine' : 'border-line text-dim')}>
              Everyone · {ws.users.filter((u) => u.active).length}
            </button>
            {ws.org.departments.map((d) => {
              const n = ws.users.filter((u) => u.active && u.dept === d).length
              if (!n) return null
              return (
                <button key={d} onClick={() => setDept(dept === d ? null : d)} className={cn('h-8 shrink-0 rounded-full border px-3 text-[12px] font-bold transition-colors', dept === d ? 'border-pine/60 bg-pine/10 text-pine' : 'border-line text-dim')}>
                  {d} · {n}
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {people.map((u, i) => (
              <motion.button
                key={u.id}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.025, 0.3) }}
                onClick={() => ui.openProfile(u.id)}
                className="flex flex-col items-center rounded-2xl border border-line bg-surface p-4 text-center shadow-card transition-all hover:-translate-y-0.5 hover:border-faint hover:shadow-lift"
              >
                <UserAvatar user={u} size={52} className="text-[18px]" />
                <span className="mt-2.5 w-full truncate text-[13px] font-bold text-ink">{u.name}</span>
                <span className="mt-0.5 w-full truncate text-[10.5px] font-semibold text-faint">{u.title}</span>
                <RoleBadge role={u.role} className="mt-2" />
              </motion.button>
            ))}
          </div>
          {!people.length && <p className="py-12 text-center text-sm font-medium text-faint">No one matches “{q}”.</p>}
        </>
      )}

      {tab === 'org' && (
        <div className="overflow-x-auto pb-4">
          {roots.map((r) => <OrgChartNode key={r.id} user={r} depth={0} />)}
        </div>
      )}
    </div>
  )
}
