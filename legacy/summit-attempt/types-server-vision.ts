// ─── Portage domain types ─────────────────────────────────────────────────────
// These mirror the server's API mappers 1:1.

export type Role = 'staff' | 'lead' | 'director' | 'admin'
export const ROLE_RANK: Record<Role, number> = { staff: 0, lead: 1, director: 2, admin: 3 }
export const ROLE_LABEL: Record<Role, string> = { staff: 'Staff', lead: 'Team Lead', director: 'Director', admin: 'Admin' }

export type FeatureKey =
  | 'meetings' | 'goals' | 'feedback' | 'recognition' | 'surveys' | 'reviews'
  | 'learning' | 'tasks' | 'ops' | 'insights' | 'community'

export interface OrgValue { id: string; emoji: string; name: string; desc: string }

export interface Org {
  name: string
  tagline: string | null
  accent: 'pine' | 'lake' | 'ember' | 'plum'
  values: OrgValue[]
  departments: string[]
  features: Record<FeatureKey, boolean>
}

export interface Personality { disc?: string; enneagram?: string; strengths?: string[]; style?: string }

export interface User {
  id: string
  name: string
  email: string
  role: Role
  title: string | null
  dept: string | null
  managerId: string | null
  color: string | null
  startDate: string | null
  birthday: string | null // MM-DD
  phone: string | null
  location: string | null
  pronouns: string | null
  bio: string | null
  funFact: string | null
  personality: Personality
  active: boolean
  onboarded?: boolean
}

// ── Meetings ──────────────────────────────────────────────────────────────────
export type MeetingStatus = 'upcoming' | 'past'
export interface Meeting {
  id: string
  ownerId: string
  withId: string
  title: string
  date: string
  duration: number
  recurrence: 'weekly' | 'biweekly' | 'monthly' | 'none' | null
  template: string | null
  status: MeetingStatus
  sharedNotes: string
  summary: string | null
  endedAt: string | null
  createdAt: string
}
export interface MeetingPoint { id: string; meetingId: string; authorId: string; text: string; done: boolean; ord: number }

// ── Goals ─────────────────────────────────────────────────────────────────────
export type GoalType = 'individual' | 'team' | 'org'
export type GoalStatus = 'on' | 'behind' | 'risk' | 'done'
export interface KeyResult { id: string; text: string; done: boolean }
export interface Goal {
  id: string
  title: string
  descr: string | null
  type: GoalType
  ownerId: string | null
  dept: string | null
  parentId: string | null
  due: string | null
  status: GoalStatus
  progress: number
  krs: KeyResult[]
  archived: boolean
  createdAt: string
}
export interface GoalCheckin { id: string; goalId: string; byId: string; progress: number; status: GoalStatus; comment: string | null; createdAt: string }

// ── Feedback ──────────────────────────────────────────────────────────────────
export interface FeedbackItem {
  id: string
  kind: 'request' | 'given'
  requesterId: string | null
  responderId: string | null
  fromId: string | null
  toId: string | null
  prompt: string | null
  message: string | null
  fbType: 'praise' | 'growth' | null
  visibility: 'private' | 'manager'
  status: 'pending' | 'answered' | 'declined' | null
  response: string | null
  respondedAt: string | null
  createdAt: string
}

// ── Recognition ───────────────────────────────────────────────────────────────
export interface Kudos {
  id: string
  fromId: string
  toId: string
  valueId: string | null
  message: string
  reactions: Record<string, string[]>
  createdAt: string
}

// ── Surveys & pulse ───────────────────────────────────────────────────────────
export interface SurveyQuestion { id: string; cat: string; text: string }
export interface Survey {
  id: string
  title: string
  descr: string | null
  status: 'open' | 'closed'
  opensAt: string | null
  closesAt: string | null
  questions: SurveyQuestion[]
  createdAt: string
  myDone: boolean
}
export interface PulseState {
  week: string
  mine: { mood: number; enps: number | null; comment: string | null } | null
  trend: { week: string; avgMood: number | null; count: number }[]
  participationThisWeek: number
  headcount: number
}

// ── Reviews ───────────────────────────────────────────────────────────────────
export interface ReviewCycle { id: string; name: string; status: 'active' | 'closed'; due: string | null; competencies: string[]; createdAt: string }
export interface Assessment {
  id: string
  cycleId: string
  subjectId: string
  authorId: string
  type: 'self' | 'manager'
  ratings: Record<string, number>
  wins: string
  growth: string
  nextGoals: string
  status: 'draft' | 'submitted'
  submittedAt: string | null
  updatedAt: string | null
}

// ── Learning ──────────────────────────────────────────────────────────────────
export interface CourseModule { id: string; title: string; content: string }
export interface Course {
  id: string
  title: string
  descr: string | null
  emoji: string | null
  category: string | null
  minutes: number
  required: boolean
  modules: CourseModule[]
  createdAt: string
}
export interface Enrollment { id: string; userId: string; courseId: string; progress: string[]; assignedBy: string | null; completedAt: string | null; createdAt: string }

// ── Tasks (unified: ops board + personal action items) ────────────────────────
export type StatusKind = 'open' | 'active' | 'blocked' | 'done'
export interface Status { id: string; name: string; color: string; kind: StatusKind; ord: number }
export interface Category { id: string; name: string; icon: string }
export interface Loc { id: string; name: string; categoryId: string | null; zone: string | null; notes: string | null; createdAt: string }
export interface ChecklistItem { id: string; text: string; done: boolean }
export interface ActivityEntry { ts: string; by?: string | null; text: string }
/** 0 low · 1 medium · 2 high · 3 urgent */
export type Priority = 0 | 1 | 2 | 3
export interface Task {
  id: string
  title: string
  notes: string | null
  statusId: string | null
  priority: Priority
  locationId: string | null
  assigneeIds: string[]
  due: string | null
  tags: string[]
  checklist: ChecklistItem[]
  activity: ActivityEntry[]
  order: number
  creatorId: string | null
  sourceMeetingId: string | null
  personal: boolean
  createdAt: string
  updatedAt: string | null
  completedAt: string | null
}

// ── Community ─────────────────────────────────────────────────────────────────
export interface PostComment { id: string; authorId: string; text: string; at: string }
export interface Post {
  id: string
  kind: 'announcement' | 'prayer' | 'praise'
  authorId: string | null
  anonymous: boolean
  mine: boolean
  title: string | null
  body: string
  reactions: Record<string, string[]>
  comments: PostComment[]
  pinned: boolean
  createdAt: string
}
export interface CampEvent { id: string; title: string; date: string; endDate: string | null; location: string | null; emoji: string | null; descr: string | null }

// ── Notifications ─────────────────────────────────────────────────────────────
export interface Notification { id: string; icon: string; text: string; route: string | null; read: boolean; createdAt: string }

// ── Team snapshot (leads+) ────────────────────────────────────────────────────
export interface TeamMemberSnapshot {
  userId: string
  lastMeeting: string | null
  nextMeeting: string | null
  openGoals: number
  goalsAtRisk: number
  kudos30d: number
  pulseDoneThisWeek: boolean
}

// ── Full workspace payload (GET /api/state) ───────────────────────────────────
export interface Workspace {
  me: User
  org: Org
  users: User[]
  meetings: Meeting[]
  meetingPoints: MeetingPoint[]
  myNotes: Record<string, string>
  goals: Goal[]
  goalCheckins: GoalCheckin[]
  feedback: FeedbackItem[]
  kudos: Kudos[]
  surveys: Survey[]
  pulse: PulseState
  cycles: ReviewCycle[]
  assessments: Assessment[]
  courses: Course[]
  enrollments: Enrollment[]
  tasks: Task[]
  posts: Post[]
  events: CampEvent[]
  notifications: Notification[]
  ops: { locations: Loc[]; categories: Category[]; statuses: Status[] }
  team: TeamMemberSnapshot[] | null
  serverTime: string
}

// ── Insights payloads ─────────────────────────────────────────────────────────
export interface InsightsData {
  scope: string
  label: string
  headcount: number
  minGroup: number
  moodTrend: { week: string; avg: number | null; n: number }[]
  enps: { score: number; promoters: number; passives: number; detractors: number; n: number } | null
  pulseParticipation: number
  lowMoodCount: number | null
  engagement: {
    surveyId: string; surveyTitle: string; status: string
    overall?: number; categories?: { cat: string; score: number | null }[]
    participation?: number; n: number; tooSmall?: boolean
  } | null
  oneOnOne: { pct: number | null; total: number; missing?: { userId: string; name: string }[]; missingCount: number }
  goals: { total: number; on: number; behind: number; risk: number; done: number; avgProgress: number; atRisk: { id: string; title: string; ownerId: string | null; status: string; progress: number }[] }
  recognition: { sent30d: number; topReceivers: { userId: string; name: string; count: number }[]; topGivers: { userId: string; name: string; count: number }[]; byValue: Record<string, number>; noKudos30d?: { userId: string; name: string }[]; noKudosCount: number }
  feedbackTrend: { week: string; count: number }[]
  learning: { enrolled: number; completed: number; requiredCompliance: number | null }
  generatedAt: string
}

export interface SurveyResults {
  id: string
  title: string
  status: string
  tooSmall?: boolean
  overall?: number
  categories?: { cat: string; score: number | null; questions: { text: string; score: number | null }[] }[]
  byDept?: ({ dept: string; tooSmall: true; n: number; size: number } | { dept: string; n: number; size: number; overall: number | null; categories: { cat: string; score: number | null }[] })[] | null
  comments?: string[]
  participation: number
  n: number
  headcount?: number
}

export type ThemeMode = 'auto' | 'light' | 'dark'

export interface Persona { id: string; name: string; email: string; title: string; role: Role; color: string; dept: string }
