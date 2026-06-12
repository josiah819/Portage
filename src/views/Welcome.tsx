import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { FileSpreadsheet, Plus, Sparkles } from 'lucide-react'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { TopoLines } from '@/components/graphics'
import { useScrollLock } from '@/components/ui'

export function Welcome() {
  const onboarded = useData((s) => s.onboarded)
  const setOnboarded = useData((s) => s.setOnboarded)
  const loadSample = useData((s) => s.loadSample)
  const { setImportOpen, fireConfetti, toast } = useUI()
  const open = !onboarded
  useScrollLock(open)

  const options = [
    {
      icon: FileSpreadsheet,
      accent: 'text-ember',
      title: 'Translate my sheet',
      desc: 'Paste the old Google Sheet. Columns become tasks, locations and people — automatically.',
      action: () => {
        setOnboarded(true)
        setImportOpen(true)
      },
    },
    {
      icon: Sparkles,
      accent: 'text-gold',
      title: 'Explore with sample camp',
      desc: 'A believable week at Muskoka Woods — poke around, drag things, then erase or keep it.',
      action: () => {
        loadSample()
        fireConfetti()
        toast({ kind: 'success', title: 'Welcome to camp', detail: 'Sample data loaded — Settings → Erase when you’re done playing.' })
      },
    },
    {
      icon: Plus,
      accent: 'text-lake',
      title: 'Start empty',
      desc: 'A blank board and a fresh trail. Add locations and tasks as you go.',
      action: () => setOnboarded(true),
    },
  ]

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="welcome"
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[55] overflow-y-auto bg-bg grain"
        >
          <TopoLines className="left-1/2 top-0 h-[460px] w-[760px] -translate-x-1/2 text-pine opacity-[0.07] dark:opacity-[0.1]" />
          <div className="relative mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center px-5 py-14 text-center">
            {/* Brand moment */}
            <motion.svg
              width="76"
              height="76"
              viewBox="0 0 64 64"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              aria-hidden
            >
              <rect width="64" height="64" rx="16" className="fill-pine" />
              <motion.path
                d="M32 10 L43 26 H37 L46 39 H39 L48 52 H16 L25 39 H18 L27 26 H21 Z"
                className="fill-bg"
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', bounce: 0.45, duration: 0.8, delay: 0.25 }}
                style={{ transformOrigin: '50% 60%' }}
              />
              <rect x="29.5" y="48" width="5" height="8" rx="1.5" className="fill-bg" />
            </motion.svg>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="mt-6 font-display text-[44px] font-semibold leading-none tracking-tight text-ink md:text-[56px]"
            >
              Portage
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="fieldnote mt-3"
            >
              Muskoka Woods · Operations HQ
            </motion.p>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 max-w-md text-balance text-[15px] font-medium leading-relaxed text-dim"
            >
              <span className="italic text-ink">por·tage</span> — the trail where you carry the canoe between lakes.
              This is where {`Muskoka Woods'`} work gets carried from <span className="font-bold text-ink">someday</span> to{' '}
              <span className="font-bold text-pine">done</span>.
            </motion.p>

            <div className="mt-9 grid w-full gap-3 sm:grid-cols-3">
              {options.map((o, i) => (
                <motion.button
                  key={o.title}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 + i * 0.09, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={o.action}
                  className="rounded-2xl border border-line bg-surface p-5 text-left shadow-card transition-shadow hover:shadow-lift"
                >
                  <o.icon size={22} className={o.accent} strokeWidth={2.2} />
                  <h3 className="mt-3 text-[15px] font-bold text-ink">{o.title}</h3>
                  <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-dim">{o.desc}</p>
                </motion.button>
              ))}
            </div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.1, duration: 0.6 }}
              className="mt-8 font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint"
            >
              Your data stays on this device · Export anytime · No accounts, no fuss
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
