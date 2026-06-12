import { useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Award, Bell, CalendarHeart, ClipboardList, Columns3, Compass, FileSpreadsheet, Flame,
  GraduationCap, LayoutDashboard, List, ListChecks, LogOut, MapPin, MessagesSquare, Moon,
  MoreHorizontal, Plus, Search, Settings, Shield, Sun, SunMoon, Target, TrendingUp, Users, WifiOff,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FeatureKey, Role, ThemeMode, View } from '@/types'
import { ROLE_RANK } from '@/types'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { PineMark, TopoLines } from './graphics'
import { UserAvatar } from './grow-bits'
import { Btn, IconBtn, Kbd, Menu, MenuItem, MenuLabel, Modal } from './ui'

interface NavItem {
  view: View
  label: string
  icon: typeof List
  feature?: FeatureKey
  minRole?: Role
}

const GROW_NAV: NavItem[] = [
  { view: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { view: 'meetings', label: '1:1 Meetings', icon: CalendarHeart, feature: 'meetings' },
  { view: 'goals', label: 'Goals', icon: Target, feature: 'goals' },
  { view: 'feedback', label: 'Feedback', icon: MessagesSquare, feature: 'feedback' },
  { view: 'recognition', label: 'Kudos', icon: Award, feature: 'recognition' },
  { view: 'surveys', label: 'Surveys & Pulse', icon: ClipboardList, feature: 'surveys' },
  { view: 'reviews', label: 'Reviews', icon: Compass, feature: 'reviews' },
  { view: 'learning', label: 'Learning', icon: GraduationCap, feature: 'learning' },
  { view: 'mytasks', label: 'My Tasks', icon: ListChecks, feature: 'tasks' },
]

const CAMP_NAV: NavItem[] = [
  { view: 'community', label: 'Community', icon: Flame, feature: 'community' },
  { view: 'overview', label: 'Ops Overview', icon: TrendingUp, feature: 'ops' },
  { view: 'board', label: 'Ops Board', icon: Columns3, feature: 'ops' },
  { view: 'tasks', label: 'Ops Tasks', icon: List, feature: 'ops' },
  { view: 'locations', label: 'Locations', icon: MapPin, feature: 'ops' },
]

const ORG_NAV: NavItem[] = [
  { view: 'people', label: 'People', icon: Users },
  { view: 'insights', label: 'Insights', icon: TrendingUp, feature: 'insights', minRole: 'lead' },
  { view: 'admin', label: 'Admin', icon: Shield, minRole: 'admin' },
  { view: 'settings', label: 'Ops Settings', icon: Settings, feature: 'ops' },
]

export function useNav() {
  const ws = useData((s) => s.ws)
  return useMemo(() => {
    const visible = (items: NavItem[]) =>
      items.filter((i) => {
        if (i.feature && !ws?.org.features[i.feature]) return false
        if (i.minRole && ROLE_RANK[ws?.me.role ?? 'staff'] < ROLE_RANK[i.minRole]) return false
        return true
      })
    return { grow: visible(GROW_NAV), camp: visible(CAMP_NAV), org: visible(ORG_NAV) }
  }, [ws])
}

const THEME_ORDER: ThemeMode[] = ['auto', 'light', 'dark']

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useUI((s) => s.theme)
  const setTheme = useUI((s) => s.setTheme)
  const next = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % 3]
  const Icon = theme === 'auto' ? SunMoon : theme === 'light' ? Sun : Moon
  return (
    <IconBtn label={`Theme: ${theme} (tap for ${next})`} onClick={() => setTheme(next)} className={className}>
      <Icon size={18} />
    </IconBtn>
  )
}

function NavButton({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'group relative flex h-9 w-full items-center gap-3 rounded-xl px-3 text-[13.5px] font-semibold transition-colors',
        active ? 'text-pine' : 'text-dim hover:text-ink',
      )}
    >
      {active && (
        <motion.span layoutId="sidebar-active" className="absolute inset-0 rounded-xl bg-pine/10" transition={{ type: 'spring', bounce: 0.18, duration: 0.45 }} />
      )}
      <item.icon size={17} className="relative z-10 shrink-0" />
      <span className="relative z-10 truncate">{item.label}</span>
    </button>
  )
}

// ─── Desktop sidebar ──────────────────────────────────────────────────────────

export function Sidebar() {
  const view = useUI((s) => s.view)
  const setView = useUI((s) => s.setView)
  const setImportOpen = useUI((s) => s.setImportOpen)
  const workspaceName = useData((s) => s.workspaceName)
  const opsOn = useData((s) => s.ws?.org.features.ops ?? false)
  const nav = useNav()

  return (
    <aside className="relative z-30 hidden w-[236px] shrink-0 flex-col border-r border-line bg-surface md:flex">
      <button className="flex shrink-0 items-center gap-3 px-5 pb-4 pt-6 text-left" onClick={() => setView('dashboard')} aria-label="Portage home">
        <PineMark size={38} />
        <div>
          <div className="font-display text-[19px] font-semibold leading-none tracking-tight text-ink">Portage</div>
          <div className="mt-1 truncate font-mono text-[10.5px] uppercase tracking-[0.13em] text-faint">{workspaceName}</div>
        </div>
      </button>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <div className="fieldnote px-3 pb-1 pt-2">Grow</div>
        {nav.grow.map((item) => (
          <NavButton key={item.view} item={item} active={view === item.view} onClick={() => setView(item.view)} />
        ))}
        {nav.camp.length > 0 && <div className="fieldnote px-3 pb-1 pt-4">Camp</div>}
        {nav.camp.map((item) => (
          <NavButton key={item.view} item={item} active={view === item.view} onClick={() => setView(item.view)} />
        ))}
        <div className="fieldnote px-3 pb-1 pt-4">Organization</div>
        {nav.org.map((item) => (
          <NavButton key={item.view} item={item} active={view === item.view} onClick={() => setView(item.view)} />
        ))}
      </nav>

      <div className="relative shrink-0 overflow-hidden">
        <TopoLines className="inset-x-0 bottom-0 h-40 w-full text-pine opacity-[0.10] dark:opacity-[0.14]" />
        <div className="relative px-4 pb-4">
          {opsOn && (
            <div className="rounded-2xl border border-line bg-bg/85 p-3 shadow-card backdrop-blur-sm">
              <div className="mb-1 flex items-center gap-2 text-[12.5px] font-bold text-ink">
                <FileSpreadsheet size={14} className="text-ember" />
                Leaving the old sheet?
              </div>
              <p className="text-[11.5px] leading-relaxed text-dim">Paste it in — columns become tasks &amp; locations.</p>
              <Btn size="sm" variant="primary" className="mt-2 w-full" onClick={() => setImportOpen(true)}>
                Translate my sheet
              </Btn>
            </div>
          )}
          <div className="mt-3 flex items-center justify-between px-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.13em] text-faint">Lake Rosseau, ON</span>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </aside>
  )
}

// ─── Top bar ──────────────────────────────────────────────────────────────────

const VIEW_TITLES: Record<View, { title: string; sub: string }> = {
  dashboard: { title: 'Home', sub: 'Your week at the Woods' },
  meetings: { title: '1:1 Meetings', sub: 'Conversations that carry people forward' },
  goals: { title: 'Goals', sub: 'From summit dreams to trail markers' },
  feedback: { title: 'Feedback', sub: 'Ask. Offer. Grow.' },
  recognition: { title: 'Kudos', sub: 'Catch people doing it right' },
  surveys: { title: 'Surveys & Pulse', sub: 'How the team is really doing' },
  reviews: { title: 'Reviews', sub: 'Growth conversations, every season' },
  learning: { title: 'Learning', sub: 'Trail guides for the craft' },
  mytasks: { title: 'My Tasks', sub: 'Action items & assignments' },
  people: { title: 'People', sub: 'The whole crew, one directory' },
  insights: { title: 'Insights', sub: 'Leadership weather report' },
  community: { title: 'Community', sub: 'Announcements, prayer & celebrations' },
  admin: { title: 'Admin', sub: 'Features, people, organization, data' },
  overview: { title: 'Ops Overview', sub: 'The whole property at a glance' },
  board: { title: 'Ops Board', sub: 'Carry work across the line' },
  tasks: { title: 'Ops Tasks', sub: 'Every job, sliceable any way' },
  locations: { title: 'Locations', sub: 'Buildings, grounds & waterfront' },
  team: { title: 'Team', sub: 'Who carries what' },
  settings: { title: 'Ops Settings', sub: 'Statuses, categories & tags' },
}

export function TopBar() {
  const view = useUI((s) => s.view)
  const setPaletteOpen = useUI((s) => s.setPaletteOpen)
  const setNotifOpen = useUI((s) => s.setNotifOpen)
  const openQuickAdd = useUI((s) => s.openQuickAdd)
  const setView = useUI((s) => s.setView)
  const openProfile = useUI((s) => s.openProfile)
  const me = useData((s) => s.ws?.me)
  const offline = useData((s) => s.offline)
  const unread = useData((s) => (s.ws?.notifications ?? []).filter((n) => !n.read).length)
  const logout = useData((s) => s.logout)
  const opsOn = useData((s) => s.ws?.org.features.ops ?? false)
  const meta = VIEW_TITLES[view] ?? VIEW_TITLES.dashboard

  return (
    <header
      className="sticky top-0 z-40 shrink-0 border-b border-line bg-bg/85 px-4 backdrop-blur-md md:px-7"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="flex h-[58px] items-center gap-2 md:gap-3">
        <button className="flex items-center gap-2.5 md:hidden" onClick={() => setView('dashboard')} aria-label="Portage home">
          <PineMark size={30} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate font-display text-[17px] font-semibold leading-tight tracking-tight text-ink md:text-[19px]">{meta.title}</h1>
          <p className="hidden truncate text-[11.5px] font-medium text-faint md:block">{meta.sub}</p>
        </div>

        {offline && (
          <span className="ml-1 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-gold/15 px-2.5 text-[11px] font-bold text-gold">
            <WifiOff size={12} strokeWidth={2.6} />
            <span className="hidden sm:inline">Offline</span>
          </span>
        )}

        <div className="ml-auto flex items-center gap-1.5 md:gap-2">
          <button
            onClick={() => setPaletteOpen(true)}
            className="hidden h-[38px] items-center gap-2.5 rounded-xl border border-line bg-surface pl-3 pr-2 text-sm text-faint shadow-card transition-colors hover:border-faint hover:text-dim sm:flex md:w-56"
            aria-label="Search (Ctrl+K)"
          >
            <Search size={15} />
            <span className="flex-1 text-left font-medium">Search…</span>
            <Kbd>⌘K</Kbd>
          </button>
          <IconBtn label="Search" className="sm:hidden" onClick={() => setPaletteOpen(true)}>
            <Search size={19} />
          </IconBtn>

          <IconBtn label="Notifications" className="relative" onClick={() => setNotifOpen(true)}>
            <Bell size={19} />
            {unread > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ember px-1 font-mono text-[9.5px] font-bold text-white">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </IconBtn>

          {opsOn && ['overview', 'board', 'tasks', 'locations'].includes(view) && (
            <Btn variant="primary" className="hidden md:inline-flex" onClick={() => openQuickAdd()}>
              <Plus size={16} strokeWidth={2.6} />
              New task
            </Btn>
          )}

          <Menu
            align="end"
            width={232}
            trigger={
              <button className="ml-0.5 flex items-center rounded-full transition-transform active:scale-95" aria-label="Account menu">
                <UserAvatar user={me} size={34} ring={false} />
              </button>
            }
          >
            {(close) => (
              <>
                <div className="px-2.5 pb-2 pt-2">
                  <div className="truncate text-[13.5px] font-bold text-ink">{me?.name}</div>
                  <div className="truncate text-[11px] font-medium text-faint">{me?.title}</div>
                </div>
                <MenuItem onClick={() => { close(); if (me) openProfile(me.id) }}>
                  <Users size={15} className="text-dim" /> My profile
                </MenuItem>
                <MenuLabel>Appearance</MenuLabel>
                <div className="flex items-center justify-between px-2.5 pb-1">
                  <span className="text-[12.5px] font-medium text-dim">Theme</span>
                  <ThemeToggle />
                </div>
                <div className="my-1 border-t border-line" />
                <MenuItem onClick={() => { close(); void logout() }}>
                  <LogOut size={15} className="text-danger" />
                  <span className="text-danger">Sign out</span>
                </MenuItem>
              </>
            )}
          </Menu>
        </div>
      </div>
    </header>
  )
}

// ─── Mobile bottom nav + More sheet ───────────────────────────────────────────

export function MobileNav() {
  const view = useUI((s) => s.view)
  const setView = useUI((s) => s.setView)
  const moreOpen = useUI((s) => s.moreOpen)
  const setMoreOpen = useUI((s) => s.setMoreOpen)
  const setImportOpen = useUI((s) => s.setImportOpen)
  const nav = useNav()
  const opsOn = useData((s) => s.ws?.org.features.ops ?? false)

  const tabs = nav.grow.slice(0, 4)
  const tabViews = new Set(tabs.map((t) => t.view))
  const rest = [...nav.grow.slice(4), ...nav.camp, ...nav.org]
  const moreActive = !tabViews.has(view)

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5">
          {tabs.map((item) => {
            const active = view === item.view
            return (
              <button
                key={item.view}
                onClick={() => setView(item.view)}
                className={cn(
                  'relative flex h-[60px] flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors',
                  active ? 'text-pine' : 'text-faint',
                )}
              >
                {active && (
                  <motion.span layoutId="mobilenav-dot" className="absolute top-1.5 h-1 w-5 rounded-full bg-pine" transition={{ type: 'spring', bounce: 0.3, duration: 0.5 }} />
                )}
                <item.icon size={20} strokeWidth={active ? 2.4 : 2} />
                {item.label.split(' ')[0]}
              </button>
            )
          })}
          <button
            onClick={() => setMoreOpen(true)}
            className={cn(
              'relative flex h-[60px] flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors',
              moreActive ? 'text-pine' : 'text-faint',
            )}
          >
            {moreActive && (
              <motion.span layoutId="mobilenav-dot" className="absolute top-1.5 h-1 w-5 rounded-full bg-pine" transition={{ type: 'spring', bounce: 0.3, duration: 0.5 }} />
            )}
            <MoreHorizontal size={20} strokeWidth={moreActive ? 2.4 : 2} />
            More
          </button>
        </div>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)}>
        <div className="grid grid-cols-3 gap-2 pt-2 xs:grid-cols-4">
          {rest.map((item) => (
            <button
              key={item.view}
              onClick={() => { setView(item.view); setMoreOpen(false) }}
              className={cn(
                'flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3.5 text-center text-[11px] font-semibold transition-colors',
                view === item.view ? 'border-pine/50 bg-pine/10 text-pine' : 'border-line text-dim hover:bg-sunken',
              )}
            >
              <item.icon size={20} />
              <span className="w-full truncate">{item.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-line px-1 pt-3">
          {opsOn ? (
            <button onClick={() => { setMoreOpen(false); setImportOpen(true) }} className="flex items-center gap-2 text-sm font-semibold text-dim">
              <FileSpreadsheet size={17} /> Translate my sheet
            </button>
          ) : <span />}
          <ThemeToggle />
        </div>
      </Modal>
    </>
  )
}
