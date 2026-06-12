import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Award, CalendarHeart, ClipboardList, Columns3, Compass, Database, Download, Flame,
  GraduationCap, KeyRound, ListChecks, MessagesSquare, Plus, RotateCcw, ScrollText,
  Shield, Sliders, Target, TrendingUp, UserPlus, Users,
} from 'lucide-react'
import { cn, download, relTime } from '@/lib/utils'
import type { FeatureKey, Role, User } from '@/types'
import { ROLE_LABEL } from '@/types'
import { act, useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { get, patch, post, put } from '@/lib/api'
import { Btn, Field, Modal, ModalTitle, Segmented, TextInput, TextArea } from '@/components/ui'
import { RoleBadge, SectionCard, SectionHead, UserAvatar, useWs } from '@/components/grow-bits'

const FEATURE_META: Record<FeatureKey, { label: string; desc: string; icon: typeof Users }> = {
  meetings: { label: '1:1 Meetings', desc: 'Agendas, action items, notes and cadence for every pair.', icon: CalendarHeart },
  goals: { label: 'Goals', desc: 'Org → team → personal goals with key results and check-ins.', icon: Target },
  feedback: { label: 'Feedback', desc: 'Request and give feedback, privately or with leaders.', icon: MessagesSquare },
  recognition: { label: 'Kudos', desc: 'The recognition wall, values badges and leaderboards.', icon: Award },
  surveys: { label: 'Surveys & Pulse', desc: 'Weekly pulse, engagement surveys, eNPS — all anonymous.', icon: ClipboardList },
  reviews: { label: 'Reviews', desc: 'Self + leader growth conversations each season.', icon: Compass },
  learning: { label: 'Learning', desc: 'Course library, required training and assignments.', icon: GraduationCap },
  tasks: { label: 'My Tasks', desc: 'Personal action items, fed by 1:1s and assignments.', icon: ListChecks },
  ops: { label: 'Camp Ops', desc: 'The board, ops tasks, locations and sheet import.', icon: Columns3 },
  insights: { label: 'Insights', desc: 'Leadership dashboards: engagement, 1:1s, recognition.', icon: TrendingUp },
  community: { label: 'Community', desc: 'Announcements, prayer & praise, events, celebrations.', icon: Flame },
}

function FeaturesTab() {
  const ws = useWs()
  const toggle = (key: FeatureKey, on: boolean) =>
    void act(() => put('/admin/features', { key, on }), { title: on ? `${FEATURE_META[key].label} turned on` : `${FEATURE_META[key].label} turned off`, detail: 'Applies to everyone instantly' })

  return (
    <>
      <p className="mb-4 text-[13px] font-medium text-dim">
        One click hides a module for the whole workspace — navigation, shortcuts and its API. Nothing is deleted; flip it back anytime.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {(Object.keys(FEATURE_META) as FeatureKey[]).map((key, i) => {
          const meta = FEATURE_META[key]
          const on = ws.org.features[key]
          return (
            <motion.div
              key={key}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.03, 0.25) }}
              className={cn('flex items-center gap-3.5 rounded-2xl border bg-surface p-4 shadow-card transition-colors', on ? 'border-line' : 'border-line/60 opacity-75')}
            >
              <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors', on ? 'bg-pine/10 text-pine' : 'bg-sunken text-faint')}>
                <meta.icon size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-ink">{meta.label}</p>
                <p className="mt-0.5 text-[11.5px] font-medium leading-snug text-dim">{meta.desc}</p>
              </div>
              <button
                role="switch"
                aria-checked={on}
                onClick={() => toggle(key, !on)}
                className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', on ? 'bg-pine' : 'bg-line')}
              >
                <motion.span
                  layout
                  transition={{ type: 'spring', bounce: 0.3, duration: 0.3 }}
                  className={cn('absolute top-1 h-5 w-5 rounded-full bg-white shadow-card', on ? 'right-1' : 'left-1')}
                />
              </button>
            </motion.div>
          )
        })}
      </div>
    </>
  )
}

function PeopleTab() {
  const ws = useWs()
  const me = ws.me
  const [addOpen, setAddOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [title, setTitle] = useState('')
  const [dept, setDept] = useState(ws.org.departments[0] ?? '')
  const [role, setRole] = useState<Role>('staff')
  const [managerId, setManagerId] = useState('')
  const [password, setPassword] = useState('')
  const [tempPass, setTempPass] = useState<{ name: string; password: string } | null>(null)

  const setUserRole = (u: User, newRole: Role) =>
    void act(() => patch(`/admin/users/${u.id}`, { role: newRole }), { title: `${u.name} is now ${ROLE_LABEL[newRole]}` })
  const setManager = (u: User, mid: string) =>
    void act(() => patch(`/admin/users/${u.id}`, { managerId: mid || null }), { title: 'Reporting line updated' })
  const setActive = (u: User, active: boolean) =>
    void act(() => patch(`/admin/users/${u.id}`, { active }), { title: active ? `${u.name} reactivated` : `${u.name} deactivated` })
  const doResetPassword = async (u: User) => {
    try {
      const r = await post<{ ok: true; password: string }>(`/admin/users/${u.id}/reset-password`)
      setTempPass({ name: u.name, password: r.password })
    } catch (e) {
      /* toast via act pattern */
      void act(() => Promise.reject(e))
    }
  }

  const create = async () => {
    const ok = await act(() => post('/admin/users', { name: name.trim(), email: email.trim(), title: title.trim() || null, dept, role, managerId: managerId || null, password }), { title: 'Welcome aboard 🌲', detail: name })
    if (ok) { setAddOpen(false); setName(''); setEmail(''); setTitle(''); setPassword('') }
  }

  const sorted = [...ws.users].sort((a, b) => (a.active === b.active ? a.name.localeCompare(b.name) : a.active ? -1 : 1))

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-[13px] font-medium text-dim">{ws.users.filter((u) => u.active).length} active · roles control what people can see and do.</p>
        <Btn variant="primary" size="sm" onClick={() => setAddOpen(true)}><UserPlus size={14} /> Add person</Btn>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-card">
        <table className="w-full min-w-[760px] text-left">
          <thead>
            <tr className="border-b border-line">
              {['Person', 'Role', 'Reports to', 'Status', ''].map((h) => <th key={h} className="fieldnote px-4 py-2.5 font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {sorted.map((u) => (
              <tr key={u.id} className={cn('border-b border-line/60 last:border-0', !u.active && 'opacity-50')}>
                <td className="px-4 py-2.5">
                  <span className="flex items-center gap-2.5">
                    <UserAvatar user={u} size={30} ring={false} />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-bold text-ink">{u.name}{u.id === me.id && <span className="ml-1.5 font-mono text-[9.5px] text-faint">(you)</span>}</span>
                      <span className="block truncate text-[10.5px] font-medium text-faint">{u.title} · {u.dept}</span>
                    </span>
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <select
                    value={u.role}
                    disabled={u.id === me.id}
                    onChange={(e) => setUserRole(u, e.target.value as Role)}
                    className="h-8 rounded-lg border border-line bg-surface px-2 text-[12px] font-semibold text-ink focus:outline-none disabled:opacity-60"
                  >
                    {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                </td>
                <td className="px-4 py-2.5">
                  <select
                    value={u.managerId ?? ''}
                    onChange={(e) => setManager(u, e.target.value)}
                    className="h-8 max-w-[160px] rounded-lg border border-line bg-surface px-2 text-[12px] font-semibold text-ink focus:outline-none"
                  >
                    <option value="">No one</option>
                    {ws.users.filter((m) => m.active && m.id !== u.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </td>
                <td className="px-4 py-2.5">
                  <RoleBadge role={u.role} />
                </td>
                <td className="px-4 py-2.5 text-right">
                  <span className="inline-flex gap-1.5">
                    <Btn size="sm" variant="ghost" onClick={() => void doResetPassword(u)} title="Reset password"><KeyRound size={13} /></Btn>
                    {u.id !== me.id && (
                      <Btn size="sm" variant={u.active ? 'ghost' : 'soft'} onClick={() => setActive(u, !u.active)}>
                        {u.active ? 'Deactivate' : 'Reactivate'}
                      </Btn>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} width={520}>
        <ModalTitle onClose={() => setAddOpen(false)} kicker="New account">Add a person</ModalTitle>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Full name"><TextInput value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Email"><TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Title"><TextInput value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <Field label="Department">
              <select value={dept} onChange={(e) => setDept(e.target.value)} className="h-[38px] w-full rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink focus:outline-none">
                {ws.org.departments.map((d) => <option key={d}>{d}</option>)}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role">
              <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="h-[38px] w-full rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink focus:outline-none">
                {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            </Field>
            <Field label="Reports to">
              <select value={managerId} onChange={(e) => setManagerId(e.target.value)} className="h-[38px] w-full rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink focus:outline-none">
                <option value="">No one</option>
                {ws.users.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Temporary password (8+ characters)"><TextInput value={password} onChange={(e) => setPassword(e.target.value)} placeholder="They can change it after signing in" /></Field>
        </div>
        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
          <Btn onClick={() => setAddOpen(false)}>Cancel</Btn>
          <Btn variant="primary" disabled={!name.trim() || !email.includes('@') || password.length < 8} onClick={() => void create()}><UserPlus size={14} /> Create account</Btn>
        </div>
      </Modal>

      <Modal open={!!tempPass} onClose={() => setTempPass(null)} width={420}>
        <ModalTitle onClose={() => setTempPass(null)} kicker="One-time view">New password for {tempPass?.name}</ModalTitle>
        <p className="rounded-xl bg-sunken p-4 text-center font-mono text-[16px] font-bold tracking-wide text-ink">{tempPass?.password}</p>
        <p className="mt-3 text-[12px] font-medium text-dim">Share it securely — it won’t be shown again. Their old sessions were signed out.</p>
      </Modal>
    </>
  )
}

function OrgTab() {
  const ws = useWs()
  const [name, setName] = useState(ws.org.name)
  const [values, setValues] = useState(ws.org.values)
  const [departments, setDepartments] = useState(ws.org.departments)
  const [newDept, setNewDept] = useState('')

  const save = () => void act(() => put('/admin/org', { name: name.trim(), values, departments }), { title: 'Organization updated' })

  return (
    <div className="space-y-4">
      <SectionCard>
        <SectionHead title="Workspace" />
        <Field label="Organization name">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </SectionCard>

      <SectionCard>
        <SectionHead title="Values" sub="These power the kudos wall — keep them yours" />
        <div className="space-y-2">
          {values.map((v, i) => (
            <div key={v.id} className="flex items-center gap-2">
              <TextInput value={v.emoji} onChange={(e) => setValues(values.map((x, j) => j === i ? { ...x, emoji: e.target.value } : x))} className="w-14 text-center" aria-label="Emoji" />
              <TextInput value={v.name} onChange={(e) => setValues(values.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} className="w-44" aria-label="Value name" />
              <TextInput value={v.desc} onChange={(e) => setValues(values.map((x, j) => j === i ? { ...x, desc: e.target.value } : x))} aria-label="Description" />
              <Btn size="sm" variant="ghost" onClick={() => setValues(values.filter((_, j) => j !== i))}>✕</Btn>
            </div>
          ))}
          <Btn size="sm" variant="outline" onClick={() => setValues([...values, { id: `v_new_${Date.now()}`, emoji: '⭐', name: '', desc: '' }])}><Plus size={13} /> Add value</Btn>
        </div>
      </SectionCard>

      <SectionCard>
        <SectionHead title="Departments" />
        <div className="flex flex-wrap gap-1.5">
          {departments.map((d) => (
            <span key={d} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-sunken px-3 text-[12.5px] font-semibold text-ink">
              {d}
              <button onClick={() => setDepartments(departments.filter((x) => x !== d))} className="text-faint hover:text-danger" aria-label={`Remove ${d}`}>✕</button>
            </span>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <TextInput value={newDept} onChange={(e) => setNewDept(e.target.value)} placeholder="New department" onKeyDown={(e) => { if (e.key === 'Enter' && newDept.trim()) { setDepartments([...departments, newDept.trim()]); setNewDept('') } }} />
          <Btn variant="soft" disabled={!newDept.trim()} onClick={() => { setDepartments([...departments, newDept.trim()]); setNewDept('') }}><Plus size={15} /></Btn>
        </div>
      </SectionCard>

      <div className="flex justify-end">
        <Btn variant="primary" onClick={save}>Save organization</Btn>
      </div>
    </div>
  )
}

function DataTab() {
  const ws = useWs()
  const [confirmReset, setConfirmReset] = useState(false)

  const exportAll = async () => {
    try {
      const res = await fetch('/api/admin/export', { headers: { 'X-Portage': '1' } })
      if (!res.ok) throw new Error('Export failed')
      download(`portage-export-${new Date().toISOString().slice(0, 10)}.json`, await res.text(), 'application/json')
    } catch (e) {
      void act(() => Promise.reject(e))
    }
  }

  const reset = async () => {
    if (await act(() => post('/admin/reset-demo'), { title: 'Demo workspace restored', detail: 'Fresh trails, fresh data' })) setConfirmReset(false)
  }

  return (
    <div className="space-y-4">
      <SectionCard>
        <SectionHead title={<span className="flex items-center gap-2"><Download size={15} className="text-pine" /> Export everything</span>} sub="Full JSON dump of every table (passwords excluded)" />
        <Btn variant="primary" onClick={() => void exportAll()}><Download size={14} /> Download export</Btn>
        <p className="mt-3 text-[11.5px] font-medium text-faint">For real backups, snapshot the Postgres volume: <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[10.5px]">docker exec portage-db pg_dump -U portage portage &gt; backup.sql</code></p>
      </SectionCard>

      <SectionCard className="border-danger/30">
        <SectionHead title={<span className="flex items-center gap-2 text-danger"><RotateCcw size={15} /> Reset demo data</span>} sub="Wipes every table and re-seeds the full Muskoka Woods demo" />
        {!confirmReset ? (
          <Btn variant="danger" onClick={() => setConfirmReset(true)}>Reset workspace…</Btn>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-2 text-[13px] font-bold text-danger">Everything currently in Portage will be replaced. Sure?</p>
            <Btn onClick={() => setConfirmReset(false)}>Keep my data</Btn>
            <Btn variant="danger" onClick={() => void reset()}>Yes, reset it all</Btn>
          </div>
        )}
      </SectionCard>

      <SectionCard>
        <SectionHead title="Server" />
        <div className="grid grid-cols-2 gap-3 text-[12.5px] font-semibold text-dim md:grid-cols-3">
          <div className="rounded-xl bg-sunken/60 p-3"><p className="fieldnote">People</p><p className="mt-1 text-ink">{ws.users.length} accounts</p></div>
          <div className="rounded-xl bg-sunken/60 p-3"><p className="fieldnote">Database</p><p className="mt-1 text-ink">PostgreSQL 16</p></div>
          <div className="rounded-xl bg-sunken/60 p-3"><p className="fieldnote">Live sync</p><p className="mt-1 text-ink">Server-sent events</p></div>
        </div>
      </SectionCard>
    </div>
  )
}

function AuditTab() {
  const ws = useWs()
  const [entries, setEntries] = useState<{ id: string; byId: string | null; action: string; detail: string; createdAt: string }[]>([])
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    get<{ entries: typeof entries }>('/admin/audit').then((r) => setEntries(r.entries)).catch((e) => setErr(e.message))
  }, [])

  return (
    <SectionCard pad={false}>
      {err && <p className="p-4 text-[13px] font-semibold text-danger">{err}</p>}
      {!entries.length && !err && <p className="p-6 text-center text-sm font-medium text-faint">Nothing logged yet.</p>}
      <div className="divide-y divide-line/70">
        {entries.map((a) => {
          const by = ws.users.find((u) => u.id === a.byId)
          return (
            <div key={a.id} className="flex items-center gap-3 px-4 py-2.5">
              <UserAvatar user={by} size={26} ring={false} />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-ink">
                  <span className="font-mono text-[11px] text-pine">{a.action}</span>
                  {a.detail && <span className="ml-2 text-dim">{a.detail}</span>}
                </p>
                <p className="font-mono text-[10px] text-faint">{by?.name ?? 'system'} · {relTime(a.createdAt)}</p>
              </div>
            </div>
          )
        })}
      </div>
    </SectionCard>
  )
}

export function Admin() {
  const [tab, setTab] = useState<'features' | 'people' | 'org' | 'data' | 'audit'>('features')
  return (
    <div className="mx-auto max-w-4xl">
      <div className="no-scrollbar -mx-4 mb-5 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Segmented
          options={[
            { value: 'features' as const, label: <span className="inline-flex items-center gap-1.5"><Sliders size={13} /> Features</span> },
            { value: 'people' as const, label: <span className="inline-flex items-center gap-1.5"><Users size={13} /> People & Roles</span> },
            { value: 'org' as const, label: <span className="inline-flex items-center gap-1.5"><Shield size={13} /> Organization</span> },
            { value: 'data' as const, label: <span className="inline-flex items-center gap-1.5"><Database size={13} /> Data</span> },
            { value: 'audit' as const, label: <span className="inline-flex items-center gap-1.5"><ScrollText size={13} /> Audit</span> },
          ]}
          value={tab} onChange={setTab}
        />
      </div>
      {tab === 'features' && <FeaturesTab />}
      {tab === 'people' && <PeopleTab />}
      {tab === 'org' && <OrgTab />}
      {tab === 'data' && <DataTab />}
      {tab === 'audit' && <AuditTab />}
    </div>
  )
}
