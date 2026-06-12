import { FormEvent, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, KeyRound, Loader2, Mail } from 'lucide-react'
import { cn, initials } from '@/lib/utils'
import type { Persona } from '@/types'
import { ROLE_LABEL } from '@/types'
import { get, post } from '@/lib/api'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { TopoLines } from '@/components/graphics'

export function Login() {
  const boot = useData((s) => s.boot)
  const toast = useUI((s) => s.toast)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [personas, setPersonas] = useState<Persona[]>([])
  const [demoPass, setDemoPass] = useState<string | null>(null)

  useEffect(() => {
    get<{ enabled: boolean; password?: string; personas: Persona[] }>('/auth/personas')
      .then((r) => {
        if (r.enabled) {
          setPersonas(r.personas)
          setDemoPass(r.password ?? null)
        }
      })
      .catch(() => { /* personas are a nicety */ })
  }, [])

  const signIn = async (em: string, pw: string) => {
    setBusy(true)
    try {
      await post('/auth/login', { email: em, password: pw })
      await boot()
    } catch (e) {
      toast({ kind: 'danger', title: 'Couldn’t sign in', detail: e instanceof Error ? e.message : 'Try again' })
      setBusy(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (email.trim() && password) void signIn(email.trim(), password)
  }

  return (
    <div className="grain relative min-h-dvh overflow-y-auto bg-bg">
      <TopoLines className="left-1/2 top-0 h-[460px] w-[820px] -translate-x-1/2 text-pine opacity-[0.07] dark:opacity-[0.1]" />
      <div
        className="relative mx-auto flex min-h-dvh w-full max-w-5xl flex-col items-center justify-center px-5 py-12"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 48px)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 48px)' }}
      >
        {/* Brand moment */}
        <motion.svg width="72" height="72" viewBox="0 0 64 64" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} aria-hidden>
          <rect width="64" height="64" rx="16" className="fill-pine" />
          <motion.path
            d="M32 10 L43 26 H37 L46 39 H39 L48 52 H16 L25 39 H18 L27 26 H21 Z"
            className="fill-bg"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', bounce: 0.45, duration: 0.8, delay: 0.2 }}
            style={{ transformOrigin: '50% 60%' }}
          />
          <rect x="29.5" y="48" width="5" height="8" rx="1.5" className="fill-bg" />
        </motion.svg>

        <motion.h1
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 font-display text-[40px] font-semibold leading-none tracking-tight text-ink md:text-[52px]"
        >
          Portage
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.28, duration: 0.5 }} className="fieldnote mt-3">
          Muskoka Woods · People & Camp HQ
        </motion.p>
        <motion.p
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.36, duration: 0.5 }}
          className="mt-4 max-w-md text-balance text-center text-[14.5px] font-medium leading-relaxed text-dim"
        >
          <span className="italic text-ink">por·tage</span> — the trail where you carry the canoe between lakes.
          Here, people and their work get carried from <span className="font-bold text-ink">someday</span> to <span className="font-bold text-pine">done</span>.
        </motion.p>

        {/* Sign-in form */}
        <motion.form
          onSubmit={submit}
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mt-9 w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-lift"
        >
          <label className="block">
            <span className="fieldnote mb-1.5 block">Email</span>
            <div className="relative">
              <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input
                type="email" autoComplete="email" inputMode="email" required
                value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="you@muskokawoods.test"
                className="h-[42px] w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm font-medium text-ink placeholder:text-faint focus:border-pine/60 focus:outline-none focus:ring-2 focus:ring-pine/20"
              />
            </div>
          </label>
          <label className="mt-3 block">
            <span className="fieldnote mb-1.5 block">Password</span>
            <div className="relative">
              <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input
                type="password" autoComplete="current-password" required
                value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder={demoPass ?? '••••••••'}
                className="h-[42px] w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm font-medium text-ink placeholder:text-faint focus:border-pine/60 focus:outline-none focus:ring-2 focus:ring-pine/20"
              />
            </div>
          </label>
          <button
            type="submit"
            disabled={busy || !email.trim() || !password}
            className="mt-4 flex h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-pine text-sm font-bold text-white shadow-card transition-all hover:bg-pine-deep active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 dark:text-bg"
          >
            {busy ? <Loader2 size={17} className="animate-spin" /> : <>Sign in <ArrowRight size={16} /></>}
          </button>
        </motion.form>

        {/* Demo personas */}
        {personas.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.5 }} className="mt-8 w-full max-w-2xl">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px flex-1 bg-line" />
              <span className="fieldnote">or hop in as someone</span>
              <span className="h-px flex-1 bg-line" />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {personas.map((p, i) => (
                <motion.button
                  key={p.id}
                  initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.65 + i * 0.06, duration: 0.4 }}
                  whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
                  disabled={busy}
                  onClick={() => demoPass && void signIn(p.email, demoPass)}
                  className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface p-3 text-left shadow-card transition-shadow hover:shadow-lift disabled:opacity-50"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ backgroundColor: p.color, fontSize: 13 }}>
                    {initials(p.name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-bold text-ink">{p.name}</span>
                    <span className={cn('block truncate text-[10.5px] font-semibold', p.role === 'admin' ? 'text-ember' : p.role === 'director' ? 'text-gold' : p.role === 'lead' ? 'text-lake' : 'text-faint')}>
                      {ROLE_LABEL[p.role]} · {p.title}
                    </span>
                  </span>
                </motion.button>
              ))}
            </div>
            <p className="mt-4 text-center font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">
              Demo workspace · password for everyone: {demoPass}
            </p>
          </motion.div>
        )}
      </div>
    </div>
  )
}
