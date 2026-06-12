import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, Search, Menu, X, ChevronRight } from 'lucide-react'
import { useStore, useCurrentUser, useNotifications } from '../../store'
import { formatRelative, cn } from '../../lib/utils'

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/meetings': 'Meetings',
  '/goals': 'Goals',
  '/feedback': 'Feedback',
  '/recognition': 'Recognition',
  '/team': 'Team',
  '/surveys': 'Pulse Surveys',
  '/analytics': 'Analytics',
  '/development': 'Development Plans',
  '/announcements': 'Announcements',
  '/learning': 'Learning Hub',
  '/prayer': 'Prayer Wall',
  '/profile': 'My Profile',
  '/settings': 'Settings',
  '/admin': 'Admin Panel',
}

export function TopBar({ onMenuToggle }: { onMenuToggle: () => void }) {
  const navigate = useNavigate()
  const location = useLocation()
  const currentUser = useCurrentUser()
  const notifications = useNotifications()
  const { markNotificationRead, markAllNotificationsRead } = useStore()

  const [showNotifications, setShowNotifications] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const pageTitle = Object.entries(PAGE_TITLES).find(([path]) =>
    location.pathname === path || (path !== '/' && location.pathname.startsWith(path))
  )?.[1] || 'LeadrMW'

  const userNotifications = notifications.filter((n) => n.userId === currentUser?.id)
  const unreadCount = userNotifications.filter((n) => !n.isRead).length

  const notificationIcons: Record<string, string> = {
    recognition: '🏆',
    feedback: '💬',
    meeting_reminder: '📅',
    goal_due: '🎯',
    announcement: '📢',
    survey: '⚡',
    action_item: '✅',
    birthday: '🎂',
    anniversary: '🎉',
  }

  return (
    <header className="h-16 flex items-center gap-4 px-4 sm:px-6 border-b border-slate-800/60 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-30"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      {/* Mobile menu button */}
      <button
        onClick={onMenuToggle}
        className="p-2 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors lg:hidden"
      >
        <Menu size={20} />
      </button>

      {/* Page Title */}
      <h1 className="text-base font-semibold text-slate-100 flex-1 truncate">
        {pageTitle}
      </h1>

      {/* Search */}
      <AnimatePresence>
        {showSearch && (
          <motion.div
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 240 }}
            exit={{ opacity: 0, width: 0 }}
            className="overflow-hidden"
          >
            <input
              autoFocus
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="input py-2 text-sm h-9 w-full"
              onBlur={() => { if (!searchQuery) setShowSearch(false) }}
              onKeyDown={(e) => e.key === 'Escape' && setShowSearch(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setShowSearch((v) => !v)}
        className="p-2 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
      >
        {showSearch ? <X size={18} /> : <Search size={18} />}
      </button>

      {/* Notifications */}
      <div className="relative">
        <button
          onClick={() => setShowNotifications((v) => !v)}
          className="relative p-2 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-brand-500 text-slate-950 text-[10px] font-bold flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        <AnimatePresence>
          {showNotifications && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowNotifications(false)}
              />
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-full mt-2 w-80 card overflow-hidden z-50"
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
                  <span className="font-semibold text-sm text-slate-100">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      onClick={() => markAllNotificationsRead()}
                      className="text-xs text-brand-400 hover:text-brand-300 transition-colors"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {userNotifications.length === 0 ? (
                    <div className="py-8 text-center text-slate-500 text-sm">
                      All caught up! 🎉
                    </div>
                  ) : (
                    userNotifications.slice(0, 10).map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          markNotificationRead(n.id)
                          setShowNotifications(false)
                          if (n.link) navigate(n.link)
                        }}
                        className={cn(
                          'w-full text-left flex items-start gap-3 px-4 py-3',
                          'hover:bg-slate-800/50 transition-colors border-b border-slate-800/50 last:border-0',
                          !n.isRead && 'bg-brand-500/5'
                        )}
                      >
                        <span className="text-lg flex-shrink-0 mt-0.5">
                          {notificationIcons[n.type] || '🔔'}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-slate-200">{n.title}</div>
                          <div className="text-xs text-slate-400 mt-0.5 line-clamp-2">{n.message}</div>
                          <div className="text-[10px] text-slate-600 mt-1">{formatRelative(n.date)}</div>
                        </div>
                        {!n.isRead && (
                          <div className="w-2 h-2 rounded-full bg-brand-500 flex-shrink-0 mt-1.5" />
                        )}
                      </button>
                    ))
                  )}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Avatar */}
      <button
        onClick={() => navigate('/profile')}
        className="flex-shrink-0"
      >
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ring-2 ring-slate-800 hover:ring-brand-500/50 transition-all"
          style={{ backgroundColor: currentUser?.color || '#6366f1' }}
        >
          <span className="text-white">{currentUser?.initials || 'MW'}</span>
        </div>
      </button>
    </header>
  )
}
