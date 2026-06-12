// Schema migrations — idempotent, versioned. Dates are ISO-8601 text, nested
// structures are JSON text: every query stays portable and aggregation happens
// in JS where this small-org-sized dataset is easiest to reason about.
import { q, one } from './db.js';

const DDL = `
CREATE TABLE IF NOT EXISTS meta (
  key text PRIMARY KEY,
  value text
);

CREATE TABLE IF NOT EXISTS org (
  id text PRIMARY KEY,
  name text NOT NULL,
  tagline text,
  accent text DEFAULT 'pine',
  values_json text NOT NULL,
  departments_json text NOT NULL,
  features_json text NOT NULL,
  updated_at text
);

CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  pass text NOT NULL,
  role text NOT NULL DEFAULT 'staff',
  title text,
  dept text,
  manager_id text,
  color text,
  start_date text,
  birthday text,
  phone text,
  location text,
  pronouns text,
  bio text,
  fun_fact text,
  personality_json text,
  active boolean NOT NULL DEFAULT true,
  onboarded boolean NOT NULL DEFAULT false,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token text PRIMARY KEY,
  user_id text NOT NULL,
  created_at text NOT NULL,
  expires_at text NOT NULL,
  ua text
);

CREATE TABLE IF NOT EXISTS meetings (
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  with_id text NOT NULL,
  title text NOT NULL,
  date text NOT NULL,
  duration integer DEFAULT 30,
  recurrence text,
  template text,
  status text NOT NULL DEFAULT 'upcoming',
  shared_notes text DEFAULT '',
  summary text,
  ended_at text,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS meeting_points (
  id text PRIMARY KEY,
  meeting_id text NOT NULL,
  author_id text NOT NULL,
  text text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  ord integer DEFAULT 0,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS meeting_notes (
  meeting_id text NOT NULL,
  user_id text NOT NULL,
  text text DEFAULT '',
  updated_at text,
  PRIMARY KEY (meeting_id, user_id)
);

CREATE TABLE IF NOT EXISTS goals (
  id text PRIMARY KEY,
  title text NOT NULL,
  descr text,
  type text NOT NULL DEFAULT 'individual',
  owner_id text,
  dept text,
  parent_id text,
  due text,
  status text NOT NULL DEFAULT 'on',
  progress integer NOT NULL DEFAULT 0,
  krs_json text NOT NULL DEFAULT '[]',
  archived boolean NOT NULL DEFAULT false,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS goal_checkins (
  id text PRIMARY KEY,
  goal_id text NOT NULL,
  by_id text NOT NULL,
  progress integer,
  status text,
  comment text,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  id text PRIMARY KEY,
  kind text NOT NULL,
  requester_id text,
  responder_id text,
  from_id text,
  to_id text,
  prompt text,
  message text,
  fb_type text,
  visibility text DEFAULT 'private',
  status text,
  response text,
  responded_at text,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS kudos (
  id text PRIMARY KEY,
  from_id text NOT NULL,
  to_id text NOT NULL,
  value_id text,
  message text NOT NULL,
  reactions_json text NOT NULL DEFAULT '{}',
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS surveys (
  id text PRIMARY KEY,
  title text NOT NULL,
  descr text,
  status text NOT NULL DEFAULT 'open',
  opens_at text,
  closes_at text,
  questions_json text NOT NULL,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS survey_responses (
  id text PRIMARY KEY,
  survey_id text NOT NULL,
  user_id text NOT NULL,
  answers_json text NOT NULL,
  comment text,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS pulse_responses (
  id text PRIMARY KEY,
  week text NOT NULL,
  user_id text NOT NULL,
  mood integer NOT NULL,
  enps integer,
  comment text,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS review_cycles (
  id text PRIMARY KEY,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  due text,
  competencies_json text NOT NULL,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS assessments (
  id text PRIMARY KEY,
  cycle_id text NOT NULL,
  subject_id text NOT NULL,
  author_id text NOT NULL,
  a_type text NOT NULL,
  ratings_json text NOT NULL DEFAULT '{}',
  wins text DEFAULT '',
  growth text DEFAULT '',
  next_goals text DEFAULT '',
  status text NOT NULL DEFAULT 'draft',
  submitted_at text,
  updated_at text
);

CREATE TABLE IF NOT EXISTS courses (
  id text PRIMARY KEY,
  title text NOT NULL,
  descr text,
  emoji text,
  category text,
  minutes integer DEFAULT 30,
  required boolean NOT NULL DEFAULT false,
  modules_json text NOT NULL,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS enrollments (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  course_id text NOT NULL,
  progress_json text NOT NULL DEFAULT '[]',
  assigned_by text,
  completed_at text,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id text PRIMARY KEY,
  kind text NOT NULL,
  author_id text NOT NULL,
  anonymous boolean NOT NULL DEFAULT false,
  title text,
  body text NOT NULL,
  reactions_json text NOT NULL DEFAULT '{}',
  comments_json text NOT NULL DEFAULT '[]',
  pinned boolean NOT NULL DEFAULT false,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id text PRIMARY KEY,
  title text NOT NULL,
  date text NOT NULL,
  end_date text,
  location text,
  emoji text,
  descr text,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  icon text,
  text text NOT NULL,
  route text,
  read boolean NOT NULL DEFAULT false,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS audit (
  id text PRIMARY KEY,
  by_id text,
  action text NOT NULL,
  detail text,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS loc_categories (
  id text PRIMARY KEY,
  name text NOT NULL,
  icon text
);

CREATE TABLE IF NOT EXISTS locations (
  id text PRIMARY KEY,
  name text NOT NULL,
  category_id text,
  zone text,
  notes text,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS statuses (
  id text PRIMARY KEY,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'stone',
  kind text NOT NULL DEFAULT 'open',
  ord integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tasks (
  id text PRIMARY KEY,
  title text NOT NULL,
  notes text,
  status_id text,
  priority integer NOT NULL DEFAULT 1,
  location_id text,
  assignees_json text NOT NULL DEFAULT '[]',
  due text,
  tags_json text NOT NULL DEFAULT '[]',
  checklist_json text NOT NULL DEFAULT '[]',
  activity_json text NOT NULL DEFAULT '[]',
  ord double precision NOT NULL DEFAULT 0,
  creator_id text,
  source_meeting_id text,
  personal boolean NOT NULL DEFAULT false,
  created_at text NOT NULL,
  updated_at text,
  completed_at text
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_points_meeting ON meeting_points (meeting_id);
CREATE INDEX IF NOT EXISTS idx_checkins_goal ON goal_checkins (goal_id);
CREATE INDEX IF NOT EXISTS idx_sresp_survey ON survey_responses (survey_id);
CREATE INDEX IF NOT EXISTS idx_pulse_week ON pulse_responses (week);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications (user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks (status_id);
`;

export async function migrate() {
  for (const stmt of DDL.split(';').map((s) => s.trim()).filter(Boolean)) {
    await q(stmt);
  }
  const v = await one(`SELECT value FROM meta WHERE key = 'schema_version'`);
  if (!v) await q(`INSERT INTO meta (key, value) VALUES ('schema_version', '1')`);
  console.log('[db] schema ready (v1)');
}
