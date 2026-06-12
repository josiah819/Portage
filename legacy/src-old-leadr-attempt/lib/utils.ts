import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNow, isToday, isYesterday, parseISO } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function formatDate(date: string | Date, fmt = 'MMM d, yyyy'): string {
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    return format(d, fmt)
  } catch {
    return String(date)
  }
}

export function formatRelative(date: string | Date): string {
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    if (isToday(d)) return formatDistanceToNow(d, { addSuffix: true })
    if (isYesterday(d)) return 'Yesterday'
    return format(d, 'MMM d')
  } catch {
    return String(date)
  }
}

export function formatDateTime(date: string | Date): string {
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    return format(d, 'MMM d, yyyy • h:mm a')
  } catch {
    return String(date)
  }
}

export function getGreeting(name?: string): string {
  const hour = new Date().getHours()
  const firstName = name?.split(' ')[0] || ''
  if (hour < 12) return `Good morning${firstName ? `, ${firstName}` : ''}! ☀️`
  if (hour < 17) return `Good afternoon${firstName ? `, ${firstName}` : ''}! 👋`
  return `Good evening${firstName ? `, ${firstName}` : ''}! 🌙`
}

export function getMotivationalQuote(): string {
  const quotes = [
    '"People don\'t care how much you know until they know how much you care." — Theodore Roosevelt',
    '"The best leaders are those most interested in surrounding themselves with assistants and associates smarter than they are." — John C. Maxwell',
    '"Servant leaders don\'t have all the answers. They ask the right questions." — Ken Blanchard',
    '"The greatest among you will be your servant." — Matthew 23:11',
    '"Leadership is not about being in charge. It is about taking care of those in your charge." — Simon Sinek',
    '"You don\'t build a business — you build people — and people build the business." — Zig Ziglar',
    '"A true leader has the confidence to stand alone, the courage to make tough decisions, and the compassion to listen to others." — General Douglas MacArthur',
    '"Before you are a leader, success is all about growing yourself. When you become a leader, success is all about growing others." — Jack Welch',
  ]
  return quotes[new Date().getDate() % quotes.length]
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    completed: 'badge-green',
    in_progress: 'badge-blue',
    at_risk: 'badge-red',
    not_started: 'badge-slate',
    cancelled: 'badge-slate',
    scheduled: 'badge-blue',
    active: 'badge-green',
    draft: 'badge-slate',
    closed: 'badge-slate',
  }
  return map[status] || 'badge-slate'
}

export function getStatusLabel(status: string): string {
  const map: Record<string, string> = {
    completed: 'Completed',
    in_progress: 'In Progress',
    at_risk: 'At Risk',
    not_started: 'Not Started',
    cancelled: 'Cancelled',
    scheduled: 'Scheduled',
    active: 'Active',
    draft: 'Draft',
    closed: 'Closed',
  }
  return map[status] || status
}

export function getMeetingTypeLabel(type: string): string {
  const map: Record<string, string> = {
    '1on1': '1:1 Meeting',
    team: 'Team Meeting',
    department: 'Department Meeting',
    performance: 'Performance Review',
    skip_level: 'Skip Level',
  }
  return map[type] || type
}

export function getCoreValueColor(value: string): string {
  const map: Record<string, string> = {
    'Servant Leadership': 'from-indigo-500 to-purple-600',
    'Growing Together': 'from-brand-500 to-teal-500',
    'Excellence in All Things': 'from-amber-500 to-orange-500',
    'Bringing Life': 'from-pink-500 to-rose-500',
    'Going the Extra Mile': 'from-blue-500 to-cyan-500',
    'Courageous Faith': 'from-violet-500 to-indigo-600',
    'Joyful Spirit': 'from-yellow-400 to-amber-500',
    'Radical Hospitality': 'from-brand-500 to-emerald-600',
  }
  return map[value] || 'from-slate-500 to-slate-600'
}

export function generateId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36)
}

export function getProgressColor(progress: number): string {
  if (progress >= 80) return '#1ECC78'
  if (progress >= 50) return '#3b82f6'
  if (progress >= 25) return '#f59e0b'
  return '#ef4444'
}

export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str
  return str.slice(0, maxLen) + '...'
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? `${count} ${singular}` : `${count} ${plural || singular + 's'}`
}

export function getRoleLabel(role: string): string {
  const map: Record<string, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    manager: 'Manager',
    staff: 'Staff',
    seasonal: 'Seasonal',
  }
  return map[role] || role
}

export function getRoleBadge(role: string): string {
  const map: Record<string, string> = {
    super_admin: 'badge-purple',
    admin: 'badge-amber',
    manager: 'badge-blue',
    staff: 'badge-green',
    seasonal: 'badge-slate',
  }
  return map[role] || 'badge-slate'
}
