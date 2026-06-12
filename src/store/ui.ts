import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GroupBy, SortBy, TaskFilters, ThemeMode, ToastSpec, View } from '@/types'

export const emptyFilters: TaskFilters = {
  q: '',
  statusIds: [],
  locationIds: [],
  assigneeIds: [],
  priorities: [],
  tags: [],
  due: 'any',
  showDone: true,
}

export interface QuickAddPreset {
  statusId?: string
  locationId?: string
  assigneeId?: string
}

interface UIStore {
  view: View
  theme: ThemeMode
  groupBy: GroupBy
  sortBy: SortBy
  setView: (v: View) => void
  setTheme: (t: ThemeMode) => void
  setGroupBy: (g: GroupBy) => void
  setSortBy: (s: SortBy) => void

  drawerTaskId: string | null
  openTask: (id: string) => void
  closeTask: () => void

  quickAdd: QuickAddPreset | null
  openQuickAdd: (preset?: QuickAddPreset) => void
  closeQuickAdd: () => void

  paletteOpen: boolean
  setPaletteOpen: (v: boolean) => void

  importOpen: boolean
  setImportOpen: (v: boolean) => void

  locationDetailId: string | null
  setLocationDetail: (id: string | null) => void
  personDetailId: string | null
  setPersonDetail: (id: string | null) => void

  moreOpen: boolean
  setMoreOpen: (v: boolean) => void

  filters: TaskFilters
  setFilters: (patch: Partial<TaskFilters>) => void
  resetFilters: () => void

  toasts: ToastSpec[]
  toast: (t: Omit<ToastSpec, 'id'>) => void
  dismissToast: (id: number) => void

  confettiTick: number
  fireConfetti: () => void

  // ── People-development navigation ──────────────────────────────────────────
  meetingDetailId: string | null
  openMeeting: (id: string | null) => void
  goalDetailId: string | null
  openGoal: (id: string | null) => void
  courseDetailId: string | null
  openCourse: (id: string | null) => void
  surveyDetailId: string | null
  openSurvey: (id: string | null) => void
  profileUserId: string | null
  openProfile: (id: string | null) => void

  notifOpen: boolean
  setNotifOpen: (v: boolean) => void

  /** Navigate from a server route string like "/meetings/m_x" or "/recognition". */
  goRoute: (route: string | null) => void
}

let toastSeq = 1

export const useUI = create<UIStore>()(
  persist(
    (set, get) => ({
      view: 'dashboard',
      theme: 'auto',
      groupBy: 'status',
      sortBy: 'due',
      setView: (view) =>
        set({
          view,
          locationDetailId: null,
          personDetailId: null,
          meetingDetailId: null,
          goalDetailId: null,
          courseDetailId: null,
          surveyDetailId: null,
          profileUserId: null,
        }),
      setTheme: (theme) => set({ theme }),
      setGroupBy: (groupBy) => set({ groupBy }),
      setSortBy: (sortBy) => set({ sortBy }),

      drawerTaskId: null,
      openTask: (id) => set({ drawerTaskId: id }),
      closeTask: () => set({ drawerTaskId: null }),

      quickAdd: null,
      openQuickAdd: (preset) => set({ quickAdd: preset ?? {} }),
      closeQuickAdd: () => set({ quickAdd: null }),

      paletteOpen: false,
      setPaletteOpen: (paletteOpen) => set({ paletteOpen }),

      importOpen: false,
      setImportOpen: (importOpen) => set({ importOpen }),

      locationDetailId: null,
      setLocationDetail: (locationDetailId) => set({ locationDetailId }),
      personDetailId: null,
      setPersonDetail: (personDetailId) => set({ personDetailId }),

      moreOpen: false,
      setMoreOpen: (moreOpen) => set({ moreOpen }),

      filters: emptyFilters,
      setFilters: (patch) => set({ filters: { ...get().filters, ...patch } }),
      resetFilters: () => set({ filters: emptyFilters }),

      toasts: [],
      toast: (t) => {
        const id = toastSeq++
        set((st) => ({ toasts: [...st.toasts.slice(-2), { ...t, id }] }))
        window.setTimeout(() => get().dismissToast(id), t.undo ? 7000 : 4200)
      },
      dismissToast: (id) => set((st) => ({ toasts: st.toasts.filter((x) => x.id !== id) })),

      confettiTick: 0,
      fireConfetti: () => set((st) => ({ confettiTick: st.confettiTick + 1 })),

      meetingDetailId: null,
      openMeeting: (meetingDetailId) => set({ view: 'meetings', meetingDetailId }),
      goalDetailId: null,
      openGoal: (goalDetailId) => set({ view: 'goals', goalDetailId }),
      courseDetailId: null,
      openCourse: (courseDetailId) => set({ view: 'learning', courseDetailId }),
      surveyDetailId: null,
      openSurvey: (surveyDetailId) => set({ view: 'surveys', surveyDetailId }),
      profileUserId: null,
      openProfile: (profileUserId) => set({ view: 'people', profileUserId }),

      notifOpen: false,
      setNotifOpen: (notifOpen) => set({ notifOpen }),

      goRoute: (route) => {
        if (!route) return
        const [, head, id] = route.split('/')
        const s = get()
        switch (head) {
          case 'meetings': return id ? s.openMeeting(id) : s.setView('meetings')
          case 'goals': return id ? s.openGoal(id) : s.setView('goals')
          case 'learning': return id ? s.openCourse(id) : s.setView('learning')
          case 'surveys': return id ? s.openSurvey(id) : s.setView('surveys')
          case 'people': return id ? s.openProfile(id) : s.setView('people')
          case 'recognition': return s.setView('recognition')
          case 'feedback': return s.setView('feedback')
          case 'reviews': return s.setView('reviews')
          case 'community': return s.setView('community')
          case 'tasks': return s.setView('mytasks')
          case 'board': return s.setView('board')
          case 'insights': return s.setView('insights')
          case 'admin': return s.setView('admin')
          default: return s.setView('dashboard')
        }
      },
    }),
    {
      name: 'portage-ui-v1',
      partialize: (st) => ({ theme: st.theme, view: st.view, groupBy: st.groupBy, sortBy: st.sortBy }),
    },
  ),
)
