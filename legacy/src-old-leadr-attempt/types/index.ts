// ─── Auth & Users ─────────────────────────────────────────────────────────────

export type UserRole = 'super_admin' | 'admin' | 'manager' | 'staff' | 'seasonal';

export type Department =
  | 'Leadership Team'
  | 'Programming'
  | 'Guest Experience'
  | 'Operations & Facilities'
  | 'Kitchen & Dining'
  | 'Administration'
  | 'Communications'
  | 'Finance'
  | 'Counselling Support';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: Department;
  position: string;
  managerId?: string;
  avatar?: string;
  initials: string;
  color: string;
  startDate: string;
  phone?: string;
  bio?: string;
  skills: string[];
  location?: string;
  isActive: boolean;
  lastSeen?: string;
  birthday?: string;
  pronouns?: string;
  linkedIn?: string;
}

// ─── Locations ────────────────────────────────────────────────────────────────

export type LocationType = 'building' | 'outdoor' | 'cabin' | 'facility' | 'storage' | 'common_area';
export type LocationStatus = 'active' | 'maintenance' | 'closed' | 'seasonal';

export interface Location {
  id: string;
  name: string;
  type: LocationType;
  area: string;
  description?: string;
  capacity?: number;
  managerIds: string[];
  staffIds: string[];
  tags: string[];
  status: LocationStatus;
  icon: string;
  color: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Work Items ───────────────────────────────────────────────────────────────

export type WorkItemStatus = 'backlog' | 'todo' | 'in_progress' | 'review' | 'done' | 'blocked';
export type WorkItemPriority = 'critical' | 'high' | 'medium' | 'low';
export type WorkItemCategory =
  | 'Maintenance'
  | 'Cleaning'
  | 'Inspection'
  | 'Repair'
  | 'Setup'
  | 'Safety Check'
  | 'Landscaping'
  | 'IT & Tech'
  | 'Programming'
  | 'Administration'
  | 'Other';

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface WorkItemComment {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface WorkItem {
  id: string;
  title: string;
  description?: string;
  status: WorkItemStatus;
  priority: WorkItemPriority;
  category: WorkItemCategory;
  locationId?: string;
  assigneeIds: string[];
  dueDate?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  checklist: ChecklistItem[];
  comments: WorkItemComment[];
  createdBy: string;
  tags: string[];
  estimatedHours?: number;
}

// ─── Meetings ─────────────────────────────────────────────────────────────────

export type MeetingType = '1on1' | 'team' | 'department' | 'performance' | 'skip_level';
export type MeetingStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface AgendaItem {
  id: string;
  title: string;
  description?: string;
  duration?: number;
  notes?: string;
  isCompleted: boolean;
}

export interface ActionItem {
  id: string;
  text: string;
  assigneeId: string;
  dueDate?: string;
  isCompleted: boolean;
  createdAt: string;
}

export interface Meeting {
  id: string;
  title: string;
  type: MeetingType;
  scheduledDate: string;
  duration: number;
  participantIds: string[];
  agenda: AgendaItem[];
  notes: string;
  privateNotes?: string;
  status: MeetingStatus;
  actionItems: ActionItem[];
  rating?: number;
  templateId?: string;
  recurringId?: string;
  isRecurring?: boolean;
  createdBy: string;
  createdAt: string;
}

// ─── Goals ────────────────────────────────────────────────────────────────────

export type GoalType = 'personal' | 'team' | 'department' | 'organization';
export type GoalStatus = 'not_started' | 'in_progress' | 'completed' | 'at_risk' | 'cancelled';
export type GoalCategory =
  | 'Professional Development'
  | 'Ministry'
  | 'Operations'
  | 'Relationships'
  | 'Health & Wellness'
  | 'Leadership'
  | 'Financial'
  | 'Creative';

export interface KeyResult {
  id: string;
  title: string;
  target: number;
  current: number;
  unit: string;
  dueDate?: string;
}

export interface GoalUpdate {
  id: string;
  progress: number;
  note: string;
  date: string;
  authorId: string;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  type: GoalType;
  category: GoalCategory;
  progress: number;
  startDate: string;
  dueDate: string;
  status: GoalStatus;
  keyResults: KeyResult[];
  updates: GoalUpdate[];
  parentGoalId?: string;
  isPrivate: boolean;
  tags: string[];
  celebrationNote?: string;
  createdAt: string;
}

// ─── Feedback ─────────────────────────────────────────────────────────────────

export type FeedbackType = 'praise' | 'constructive' | 'question' | '360';

export interface Feedback {
  id: string;
  fromId: string;
  toId: string;
  type: FeedbackType;
  content: string;
  isPrivate: boolean;
  date: string;
  tags: string[];
  relatedGoalId?: string;
  relatedMeetingId?: string;
  isRead: boolean;
}

// ─── Recognition ──────────────────────────────────────────────────────────────

export type CoreValue =
  | 'Servant Leadership'
  | 'Growing Together'
  | 'Excellence in All Things'
  | 'Bringing Life'
  | 'Going the Extra Mile'
  | 'Courageous Faith'
  | 'Joyful Spirit'
  | 'Radical Hospitality';

export interface RecognitionComment {
  id: string;
  authorId: string;
  content: string;
  date: string;
  likes: string[];
}

export interface Recognition {
  id: string;
  fromId: string;
  toId: string;
  message: string;
  value: CoreValue;
  date: string;
  likes: string[];
  comments: RecognitionComment[];
  emoji?: string;
  isPublic: boolean;
}

// ─── Pulse Surveys ────────────────────────────────────────────────────────────

export type SurveyQuestionType = 'rating' | 'nps' | 'multiple_choice' | 'text' | 'scale';

export interface SurveyQuestion {
  id: string;
  text: string;
  type: SurveyQuestionType;
  options?: string[];
  required: boolean;
}

export interface SurveyResponse {
  id: string;
  userId: string;
  answers: Record<string, string | number>;
  submittedAt: string;
}

export interface Survey {
  id: string;
  title: string;
  description?: string;
  questions: SurveyQuestion[];
  responses: SurveyResponse[];
  status: 'draft' | 'active' | 'closed';
  targetAudience: 'all' | Department[];
  startDate: string;
  endDate: string;
  isAnonymous: boolean;
  createdBy: string;
  createdAt: string;
}

// ─── Announcements ────────────────────────────────────────────────────────────

export type AnnouncementCategory =
  | 'General'
  | 'Operations'
  | 'Programming'
  | 'Celebration'
  | 'Urgent'
  | 'Prayer'
  | 'Training'
  | 'Reminder';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  authorId: string;
  isPinned: boolean;
  readBy: string[];
  date: string;
  expiresAt?: string;
  attachments?: string[];
  targetDepartments?: Department[];
  reactions: Record<string, string[]>;
}

// ─── Development Plans ────────────────────────────────────────────────────────

export interface Resource {
  id: string;
  title: string;
  type: 'book' | 'course' | 'article' | 'video' | 'podcast';
  url?: string;
  author?: string;
  isCompleted: boolean;
  notes?: string;
  addedAt: string;
}

export interface FocusArea {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: 'leadership' | 'ministry' | 'technical' | 'personal' | 'relational';
}

export interface DevelopmentPlan {
  id: string;
  userId: string;
  focusAreas: string[];
  resources: Resource[];
  managerNotes: string;
  selfNotes: string;
  linkedGoalIds: string[];
  quarterlyReflection?: string;
  updatedAt: string;
  createdAt: string;
}

// ─── Feature Flags ────────────────────────────────────────────────────────────

export interface FeatureFlags {
  meetings: boolean;
  goals: boolean;
  feedback: boolean;
  recognition: boolean;
  pulseSurveys: boolean;
  orgChart: boolean;
  analytics: boolean;
  developmentPlans: boolean;
  announcements: boolean;
  learningHub: boolean;
  prayerRequests: boolean;
  seasonPlanning: boolean;
  aiInsights: boolean;
  celebrations: boolean;
  performanceReviews: boolean;
  directMessages: boolean;
  locations: boolean;
  workItems: boolean;
}

// ─── Learning Hub ─────────────────────────────────────────────────────────────

export type ResourceCategory =
  | 'Leadership'
  | 'Ministry & Faith'
  | 'Operations'
  | 'Personal Growth'
  | 'Team Building'
  | 'Communication'
  | 'Camp Craft';

export interface LearningResource {
  id: string;
  title: string;
  description: string;
  category: ResourceCategory;
  type: 'book' | 'course' | 'article' | 'video' | 'podcast' | 'template';
  duration?: string;
  author?: string;
  thumbnail?: string;
  url?: string;
  isFeatured: boolean;
  completedBy: string[];
  bookmarkedBy: string[];
  rating?: number;
  tags: string[];
  addedAt: string;
}

// ─── Prayer / Season Planning ─────────────────────────────────────────────────

export interface PrayerRequest {
  id: string;
  userId: string;
  content: string;
  isAnonymous: boolean;
  prayedBy: string[];
  date: string;
  isAnswered: boolean;
  answeredNote?: string;
}

export interface SeasonMilestone {
  id: string;
  title: string;
  date: string;
  department?: Department;
  isCompleted: boolean;
  notes?: string;
}

// ─── Notifications ────────────────────────────────────────────────────────────

export type NotificationType =
  | 'recognition'
  | 'feedback'
  | 'meeting_reminder'
  | 'goal_due'
  | 'announcement'
  | 'survey'
  | 'action_item'
  | 'birthday'
  | 'anniversary'
  | 'work_item';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  userId: string;
  isRead: boolean;
  date: string;
  link?: string;
  metadata?: Record<string, unknown>;
}

// ─── App Store State ──────────────────────────────────────────────────────────

export interface AppState {
  currentUser: User | null;
  isAuthenticated: boolean;

  users: User[];
  meetings: Meeting[];
  goals: Goal[];
  feedback: Feedback[];
  recognitions: Recognition[];
  surveys: Survey[];
  announcements: Announcement[];
  developmentPlans: DevelopmentPlan[];
  learningResources: LearningResource[];
  prayerRequests: PrayerRequest[];
  notifications: Notification[];
  locations: Location[];
  workItems: WorkItem[];

  features: FeatureFlags;
  sidebarOpen: boolean;
  theme: 'dark' | 'light';

  login: (user: User) => void;
  logout: () => void;
  setFeature: (key: keyof FeatureFlags, value: boolean) => void;
  setSidebarOpen: (open: boolean) => void;

  addMeeting: (meeting: Meeting) => void;
  updateMeeting: (id: string, updates: Partial<Meeting>) => void;
  deleteMeeting: (id: string) => void;

  addGoal: (goal: Goal) => void;
  updateGoal: (id: string, updates: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;

  addFeedback: (feedback: Feedback) => void;
  markFeedbackRead: (id: string) => void;

  addRecognition: (recognition: Recognition) => void;
  likeRecognition: (id: string, userId: string) => void;
  addRecognitionComment: (recognitionId: string, comment: RecognitionComment) => void;

  submitSurveyResponse: (surveyId: string, response: SurveyResponse) => void;

  addAnnouncement: (announcement: Announcement) => void;
  markAnnouncementRead: (id: string, userId: string) => void;
  reactToAnnouncement: (id: string, emoji: string, userId: string) => void;

  addUser: (user: User) => void;
  updateUser: (id: string, updates: Partial<User>) => void;
  deactivateUser: (id: string) => void;

  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  addPrayerRequest: (request: PrayerRequest) => void;
  prayForRequest: (id: string, userId: string) => void;

  addLocation: (location: Location) => void;
  updateLocation: (id: string, updates: Partial<Location>) => void;
  deleteLocation: (id: string) => void;

  addWorkItem: (item: WorkItem) => void;
  updateWorkItem: (id: string, updates: Partial<WorkItem>) => void;
  deleteWorkItem: (id: string) => void;
  addWorkItemComment: (itemId: string, comment: WorkItemComment) => void;
}
