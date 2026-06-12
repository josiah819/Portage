import { NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Calendar, Target, MessageSquare, Award, Users, BarChart2,
  BookOpen, Megaphone, Star, Heart, Map, Settings, LogOut, ChevronLeft,
  ChevronRight, Flame, Zap, X, TreePine
} from 'lucide-react'
import { useStore, useCurrentUser, useFeatures } from '../../store'
import { cn } from '../../lib/utils'
import toast from 'react-hot-toast'

interface NavItem {
  to: string
  icon: React.FC<{ size?: number; className?: string }>
  label: string
  featureKey?: string
  badge?: number
}

export function Sidebar({ onClose }: { onClose?: () => void }) {
  const location = useLocation()
  const currentUser = useCurrentUser()
  const features = useFeatures()
  const { logout, setSidebarOpen, sidebarOpen, notifications } = useStore()

  const unreadCount = notifications.filter(
    (n) => !n.isRead && n.userId === currentUser?.id
  ).length

  const navItems: NavItem[] = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/meetings', icon: Calendar, label: 'Meetings', featureKey: 'meetings' },
    { to: '/goals', icon: Target, label: 'Goals', featureKey: 'goals' },
    { to: '/feedback', icon: MessageSquare, label: 'Feedback', featureKey: 'feedback' },
    { to: '/recognition', icon: Award, label: 'Recognition', featureKey: 'recognition' },
    { to: '/team', icon: Users, label: 'Team' },
    { to: '/surveys', icon: Zap, label: 'Pulse Surveys', featureKey: 'pulseSurveys' },
    { to: '/analytics', icon: BarChart2, label: 'Analytics', featureKey: 'analytics' },
    { to: '/development', icon: Star, label: 'Development', featureKey: 'developmentPlans' },
    { to: '/announcements', icon: Megaphone, label: 'Announcements', featureKey: 'announcements' },
    { to: '/learning', icon: BookOpen, label: 'Learning Hub', featureKey: 'learningHub' },
    { to: '/prayer', icon: Heart, label: 'Prayer Wall', featureKey: 'prayerRequests' },
  ]

  const filteredItems = navItems.filter((item) => {
    if (!item.featureKey) return true
    return features[item.featureKey as keyof typeof features] !== false
  })

  const adminItems: NavItem[] = [
    { to: '/admin', icon: Map, label: 'Admin Panel' },
    { to: '/settings', icon: Settings, label: 'Settings' },
  ]

  const isAdmin = currentUser?.role === 'super_admin' || currentUser?.role === 'admin'

  const handleLogout = () => {
    logout()
    toast.success('Signed out successfully')
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-slate-800/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 flex items-center justify-center shadow-glow-sm">
            <TreePine size={16} className="text-slate-950" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-100 tracking-tight">LeadrMW</div>
            <div className="text-[10px] text-slate-500 -mt-0.5">Muskoka Woods</div>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors lg:hidden"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5 scroll-touch">
        {filteredItems.map((item) => {
          const isActive = location.pathname === item.to ||
            (item.to !== '/dashboard' && location.pathname.startsWith(item.to))

          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={cn(isActive ? 'nav-item-active' : 'nav-item')}
            >
              <item.icon size={16} />
              <span className="flex-1">{item.label}</span>
              {item.badge != null && item.badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-brand-500 text-slate-950 min-w-[18px] text-center">
                  {item.badge}
                </span>
              )}
            </NavLink>
          )
        })}

        {isAdmin && (
          <>
            <div className="divider" />
            <div className="px-3 py-1">
              <span className="text-[10px] font-semibold text-slate-600 uppercase tracking-widest">Admin</span>
            </div>
            {adminItems.map((item) => {
              const isActive = location.pathname === item.to || location.pathname.startsWith(item.to)
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={cn(isActive ? 'nav-item-active' : 'nav-item')}
                >
                  <item.icon size={16} />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </>
        )}
      </nav>

      {/* User Profile Footer */}
      <div className="border-t border-slate-800/60 p-3">
        <NavLink
          to="/profile"
          onClick={onClose}
          className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-800 transition-colors group cursor-pointer"
        >
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
            style={{ backgroundColor: currentUser?.color || '#6366f1' }}
          >
            <span className="text-white">{currentUser?.initials || 'MW'}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-slate-200 truncate">{currentUser?.name}</div>
            <div className="text-xs text-slate-500 truncate">{currentUser?.position}</div>
          </div>
          <Flame size={14} className="text-slate-600 group-hover:text-brand-400 transition-colors flex-shrink-0" />
        </NavLink>
        <button
          onClick={handleLogout}
          className="mt-1 w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <LogOut size={14} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  )
}
