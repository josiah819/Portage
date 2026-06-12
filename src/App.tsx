import { useEffect } from 'react'
import { motion, MotionConfig } from 'framer-motion'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { MobileNav, Sidebar, TopBar } from '@/components/layout'
import { Confetti, Toasts } from '@/components/feedback'
import { CommandPalette } from '@/components/CommandPalette'
import { QuickAdd } from '@/components/QuickAdd'
import { TaskDrawer } from '@/components/TaskDrawer'
import { NotificationsPanel } from '@/components/grow-bits'
import { PineMark } from '@/components/graphics'
import { Overview } from '@/views/Overview'
import { Board } from '@/views/Board'
import { Tasks } from '@/views/Tasks'
import { Locations } from '@/views/Locations'
import { Team } from '@/views/Team'
import { SettingsView } from '@/views/SettingsView'
import { ImportWizard } from '@/views/ImportWizard'
import { Login } from '@/views/Login'
import { Dashboard } from '@/views/Dashboard'
import { Meetings } from '@/views/Meetings'
import { Goals } from '@/views/Goals'
import { Feedback } from '@/views/Feedback'
import { Recognition } from '@/views/Recognition'
import { Surveys } from '@/views/Surveys'
import { Reviews } from '@/views/Reviews'
import { Learning } from '@/views/Learning'
import { MyTasks } from '@/views/MyTasks'
import { People } from '@/views/People'
import { Insights } from '@/views/Insights'
import { Community } from '@/views/Community'
import { Admin } from '@/views/Admin'
import type { FeatureKey, View } from '@/types'
import { ROLE_RANK } from '@/types'

const VIEWS: Record<View, () => JSX.Element> = {
  dashboard: Dashboard,
  meetings: Meetings,
  goals: Goals,
  feedback: Feedback,
  recognition: Recognition,
  surveys: Surveys,
  reviews: Reviews,
  learning: Learning,
  mytasks: MyTasks,
  people: People,
  insights: Insights,
  community: Community,
  admin: Admin,
  overview: Overview,
  board: Board,
  tasks: Tasks,
  locations: Locations,
  team: Team,
  settings: SettingsView,
}

/** Feature/role requirements per view — guests of a disabled feature land Home. */
const VIEW_GUARD: Partial<Record<View, { feature?: FeatureKey; minRole?: 'lead' | 'director' | 'admin' }>> = {
  meetings: { feature: 'meetings' },
  goals: { feature: 'goals' },
  feedback: { feature: 'feedback' },
  recognition: { feature: 'recognition' },
  surveys: { feature: 'surveys' },
  reviews: { feature: 'reviews' },
  learning: { feature: 'learning' },
  mytasks: { feature: 'tasks' },
  community: { feature: 'community' },
  overview: { feature: 'ops' },
  board: { feature: 'ops' },
  tasks: { feature: 'ops' },
  locations: { feature: 'ops' },
  team: { feature: 'ops' },
  settings: { feature: 'ops' },
  insights: { feature: 'insights', minRole: 'lead' },
  admin: { minRole: 'admin' },
}

/** Keeps the <html> class + theme-color meta in sync with the chosen theme. */
function useThemeSync() {
  const theme = useUI((s) => s.theme)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'auto' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0E1411' : '#F4F1E8')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

/** Global shortcuts: ⌘/Ctrl+K palette · N new ops task (on ops views). */
function useHotkeys() {
  const ui = useUI
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { setPaletteOpen, paletteOpen, openQuickAdd, quickAdd, drawerTaskId, importOpen, view } = ui.getState()
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(!paletteOpen)
        return
      }
      const target = e.target as HTMLElement
      const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return
      if (paletteOpen || quickAdd || drawerTaskId || importOpen) return
      if (e.key.toLowerCase() === 'n' && ['overview', 'board', 'tasks', 'locations'].includes(view)) {
        e.preventDefault()
        openQuickAdd()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ui])
}

/** PWA shortcut targets: /?view=meetings etc. (consumed once on boot). */
function useShortcutParam() {
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get('view') as View | null
    if (v && v in VIEWS) {
      useUI.getState().setView(v)
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [])
}

function BootSplash() {
  return (
    <div className="grain flex h-dvh flex-col items-center justify-center gap-4 bg-bg">
      <motion.div animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}>
        <PineMark size={64} />
      </motion.div>
      <p className="fieldnote">Portage · Muskoka Woods</p>
    </div>
  )
}

export default function App() {
  const view = useUI((s) => s.view)
  const booted = useData((s) => s.booted)
  const authed = useData((s) => s.authed)
  const ws = useData((s) => s.ws)
  const boot = useData((s) => s.boot)

  useThemeSync()
  useHotkeys()
  useShortcutParam()

  useEffect(() => {
    void boot()
  }, [boot])

  if (!booted) {
    return (
      <MotionConfig reducedMotion="user">
        <BootSplash />
      </MotionConfig>
    )
  }

  if (!authed || !ws) {
    return (
      <MotionConfig reducedMotion="user">
        <Login />
        <Toasts />
      </MotionConfig>
    )
  }

  // Guard the current view against disabled features / missing role
  const guard = VIEW_GUARD[view]
  let active: View = view
  if (guard) {
    const featureOk = !guard.feature || ws.org.features[guard.feature]
    const roleOk = !guard.minRole || ROLE_RANK[ws.me.role] >= ROLE_RANK[guard.minRole]
    if (!featureOk || !roleOk) active = 'dashboard'
  }
  const ViewComp = VIEWS[active] ?? Dashboard

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh overflow-hidden">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="flex-1 overflow-y-auto overscroll-contain px-4 pb-28 pt-4 md:px-7 md:pb-8 md:pt-5">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <ViewComp />
            </motion.div>
          </main>
        </div>
      </div>

      <MobileNav />
      <TaskDrawer />
      <QuickAdd />
      <CommandPalette />
      <ImportWizard />
      <NotificationsPanel />
      <Toasts />
      <Confetti />
    </MotionConfig>
  )
}
