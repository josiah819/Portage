import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type {
  AppState, User, Meeting, Goal, Feedback, Recognition,
  Survey, SurveyResponse, Announcement, DevelopmentPlan,
  Comment, Notification, PrayerRequest, FeatureFlags
} from '../types'
import {
  MOCK_USERS, MOCK_MEETINGS, MOCK_GOALS, MOCK_FEEDBACK,
  MOCK_RECOGNITIONS, MOCK_SURVEYS, MOCK_ANNOUNCEMENTS,
  MOCK_DEVELOPMENT_PLANS, MOCK_LEARNING_RESOURCES,
  MOCK_PRAYER_REQUESTS, MOCK_NOTIFICATIONS, DEFAULT_FEATURES
} from '../data/mockData'

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      // ─── Auth ────────────────────────────────────────────────────────
      currentUser: null,
      isAuthenticated: false,

      // ─── Data ────────────────────────────────────────────────────────
      users: MOCK_USERS,
      meetings: MOCK_MEETINGS,
      goals: MOCK_GOALS,
      feedback: MOCK_FEEDBACK,
      recognitions: MOCK_RECOGNITIONS,
      surveys: MOCK_SURVEYS,
      announcements: MOCK_ANNOUNCEMENTS,
      developmentPlans: MOCK_DEVELOPMENT_PLANS,
      learningResources: MOCK_LEARNING_RESOURCES,
      prayerRequests: MOCK_PRAYER_REQUESTS,
      notifications: MOCK_NOTIFICATIONS,

      // ─── UI State ────────────────────────────────────────────────────
      features: DEFAULT_FEATURES,
      sidebarOpen: true,
      theme: 'dark',

      // ─── Auth Actions ────────────────────────────────────────────────
      login: (user: User) => set({ currentUser: user, isAuthenticated: true }),
      logout: () => set({ currentUser: null, isAuthenticated: false }),

      // ─── Feature Flags ────────────────────────────────────────────────
      setFeature: (key: keyof FeatureFlags, value: boolean) =>
        set((state) => ({ features: { ...state.features, [key]: value } })),

      // ─── UI ──────────────────────────────────────────────────────────
      setSidebarOpen: (open: boolean) => set({ sidebarOpen: open }),

      // ─── Meetings ────────────────────────────────────────────────────
      addMeeting: (meeting: Meeting) =>
        set((state) => ({ meetings: [...state.meetings, meeting] })),

      updateMeeting: (id: string, updates: Partial<Meeting>) =>
        set((state) => ({
          meetings: state.meetings.map((m) => (m.id === id ? { ...m, ...updates } : m)),
        })),

      deleteMeeting: (id: string) =>
        set((state) => ({ meetings: state.meetings.filter((m) => m.id !== id) })),

      // ─── Goals ───────────────────────────────────────────────────────
      addGoal: (goal: Goal) =>
        set((state) => ({ goals: [...state.goals, goal] })),

      updateGoal: (id: string, updates: Partial<Goal>) =>
        set((state) => ({
          goals: state.goals.map((g) => (g.id === id ? { ...g, ...updates } : g)),
        })),

      deleteGoal: (id: string) =>
        set((state) => ({ goals: state.goals.filter((g) => g.id !== id) })),

      // ─── Feedback ────────────────────────────────────────────────────
      addFeedback: (feedback: Feedback) =>
        set((state) => ({ feedback: [...state.feedback, feedback] })),

      markFeedbackRead: (id: string) =>
        set((state) => ({
          feedback: state.feedback.map((f) => (f.id === id ? { ...f, isRead: true } : f)),
        })),

      // ─── Recognition ─────────────────────────────────────────────────
      addRecognition: (recognition: Recognition) =>
        set((state) => ({ recognitions: [recognition, ...state.recognitions] })),

      likeRecognition: (id: string, userId: string) =>
        set((state) => ({
          recognitions: state.recognitions.map((r) => {
            if (r.id !== id) return r
            const hasLiked = r.likes.includes(userId)
            return {
              ...r,
              likes: hasLiked
                ? r.likes.filter((uid) => uid !== userId)
                : [...r.likes, userId],
            }
          }),
        })),

      addComment: (recognitionId: string, comment: Comment) =>
        set((state) => ({
          recognitions: state.recognitions.map((r) =>
            r.id === recognitionId
              ? { ...r, comments: [...r.comments, comment] }
              : r
          ),
        })),

      // ─── Surveys ─────────────────────────────────────────────────────
      submitSurveyResponse: (surveyId: string, response: SurveyResponse) =>
        set((state) => ({
          surveys: state.surveys.map((s) =>
            s.id === surveyId
              ? { ...s, responses: [...s.responses, response] }
              : s
          ),
        })),

      // ─── Announcements ────────────────────────────────────────────────
      addAnnouncement: (announcement: Announcement) =>
        set((state) => ({ announcements: [announcement, ...state.announcements] })),

      markAnnouncementRead: (id: string, userId: string) =>
        set((state) => ({
          announcements: state.announcements.map((a) =>
            a.id === id && !a.readBy.includes(userId)
              ? { ...a, readBy: [...a.readBy, userId] }
              : a
          ),
        })),

      // ─── Users ───────────────────────────────────────────────────────
      addUser: (user: User) =>
        set((state) => ({ users: [...state.users, user] })),

      updateUser: (id: string, updates: Partial<User>) =>
        set((state) => ({
          users: state.users.map((u) => (u.id === id ? { ...u, ...updates } : u)),
          currentUser:
            state.currentUser?.id === id
              ? { ...state.currentUser, ...updates }
              : state.currentUser,
        })),

      deactivateUser: (id: string) =>
        set((state) => ({
          users: state.users.map((u) =>
            u.id === id ? { ...u, isActive: false } : u
          ),
        })),

      // ─── Notifications ────────────────────────────────────────────────
      markNotificationRead: (id: string) =>
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, isRead: true } : n
          ),
        })),

      markAllNotificationsRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
        })),

      // ─── Prayer ───────────────────────────────────────────────────────
      addPrayerRequest: (request: PrayerRequest) =>
        set((state) => ({ prayerRequests: [request, ...state.prayerRequests] })),

      prayForRequest: (id: string, userId: string) =>
        set((state) => ({
          prayerRequests: state.prayerRequests.map((p) => {
            if (p.id !== id) return p
            const hasPrayed = p.prayedBy.includes(userId)
            return {
              ...p,
              prayedBy: hasPrayed
                ? p.prayedBy.filter((uid) => uid !== userId)
                : [...p.prayedBy, userId],
            }
          }),
        })),
    }),
    {
      name: 'leadrmw-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        currentUser: state.currentUser,
        isAuthenticated: state.isAuthenticated,
        features: state.features,
        meetings: state.meetings,
        goals: state.goals,
        feedback: state.feedback,
        recognitions: state.recognitions,
        surveys: state.surveys,
        announcements: state.announcements,
        developmentPlans: state.developmentPlans,
        prayerRequests: state.prayerRequests,
        notifications: state.notifications,
        users: state.users,
      }),
    }
  )
)

// Selectors
export const useCurrentUser = () => useStore((s) => s.currentUser)
export const useFeatures = () => useStore((s) => s.features)
export const useUsers = () => useStore((s) => s.users)
export const useMeetings = () => useStore((s) => s.meetings)
export const useGoals = () => useStore((s) => s.goals)
export const useFeedback = () => useStore((s) => s.feedback)
export const useRecognitions = () => useStore((s) => s.recognitions)
export const useSurveys = () => useStore((s) => s.surveys)
export const useAnnouncements = () => useStore((s) => s.announcements)
export const useNotifications = () => useStore((s) => s.notifications)
