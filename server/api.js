// REST API — every route enforces auth, role and feature-flag rules server-side.
import { Router } from 'express';
import { q, one, j, pj } from './db.js';
import { uid, now, boom, str, int, oneOf, arr, rank, weekKey } from './util.js';
import { login, createSession, destroySession, setSessionCookie, clearSessionCookie, checkRate, requireAuth, requireRole, audit } from './auth.js';
import { ping, notifyUser } from './events.js';
import { hashPassword, verifyPassword, newToken } from './util.js';
import { insightsFor, surveyResults } from './insights.js';
import { seed, wipe } from './seed.js';

export const api = Router();
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

// ── Small shared helpers ──────────────────────────────────────────────────────
const getOrg = async () => {
  const o = await one(`SELECT * FROM org WHERE id = 'org'`);
  return o && {
    name: o.name, tagline: o.tagline, accent: o.accent,
    values: pj(o.values_json, []), departments: pj(o.departments_json, []), features: pj(o.features_json, {}),
  };
};

const featureGate = (key) => (req, _res, next) =>
  getOrg()
    .then((org) => {
      if (!org.features[key]) boom(403, 'That feature is turned off for your workspace');
      req._org = org;
      next();
    })
    .catch(next);

const notify = async (userId, icon, text, route) => {
  if (!userId) return;
  await q(`INSERT INTO notifications (id, user_id, icon, text, route, read, created_at) VALUES ($1,$2,$3,$4,$5,false,$6)`,
    [uid('n'), userId, icon, String(text).slice(0, 220), route, now()]);
  notifyUser(userId, { icon, text: String(text).slice(0, 220), route });
};

const reportsOf = async (managerId) =>
  (await q(`SELECT id FROM users WHERE manager_id = $1 AND active = true`, [managerId])).map((r) => r.id);

const isManagerOf = async (managerId, userId) => {
  const u = await one(`SELECT manager_id FROM users WHERE id = $1`, [userId]);
  return u?.manager_id === managerId;
};

// ── Row mappers (snake_case + JSON-text → camelCase) ─────────────────────────
const mapUser = (u, self = false) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, title: u.title, dept: u.dept,
  managerId: u.manager_id, color: u.color, startDate: u.start_date, birthday: u.birthday,
  phone: u.phone, location: u.location, pronouns: u.pronouns, bio: u.bio, funFact: u.fun_fact,
  personality: pj(u.personality_json, {}), active: u.active, ...(self ? { onboarded: u.onboarded } : {}),
});
const mapMeeting = (m) => ({
  id: m.id, ownerId: m.owner_id, withId: m.with_id, title: m.title, date: m.date, duration: m.duration,
  recurrence: m.recurrence, template: m.template, status: m.status, sharedNotes: m.shared_notes,
  summary: m.summary, endedAt: m.ended_at, createdAt: m.created_at,
});
const mapPoint = (p) => ({ id: p.id, meetingId: p.meeting_id, authorId: p.author_id, text: p.text, done: p.done, ord: p.ord });
const mapGoal = (g) => ({
  id: g.id, title: g.title, descr: g.descr, type: g.type, ownerId: g.owner_id, dept: g.dept, parentId: g.parent_id,
  due: g.due, status: g.status, progress: g.progress, krs: pj(g.krs_json, []), archived: g.archived, createdAt: g.created_at,
});
const mapCheckin = (c) => ({ id: c.id, goalId: c.goal_id, byId: c.by_id, progress: c.progress, status: c.status, comment: c.comment, createdAt: c.created_at });
const mapFeedback = (f) => ({
  id: f.id, kind: f.kind, requesterId: f.requester_id, responderId: f.responder_id, fromId: f.from_id, toId: f.to_id,
  prompt: f.prompt, message: f.message, fbType: f.fb_type, visibility: f.visibility, status: f.status,
  response: f.response, respondedAt: f.responded_at, createdAt: f.created_at,
});
const mapKudos = (k) => ({ id: k.id, fromId: k.from_id, toId: k.to_id, valueId: k.value_id, message: k.message, reactions: pj(k.reactions_json, {}), createdAt: k.created_at });
const mapSurvey = (s) => ({ id: s.id, title: s.title, descr: s.descr, status: s.status, opensAt: s.opens_at, closesAt: s.closes_at, questions: pj(s.questions_json, []), createdAt: s.created_at });
const mapCycle = (c) => ({ id: c.id, name: c.name, status: c.status, due: c.due, competencies: pj(c.competencies_json, []), createdAt: c.created_at });
const mapAssessment = (a) => ({
  id: a.id, cycleId: a.cycle_id, subjectId: a.subject_id, authorId: a.author_id, type: a.a_type,
  ratings: pj(a.ratings_json, {}), wins: a.wins, growth: a.growth, nextGoals: a.next_goals,
  status: a.status, submittedAt: a.submitted_at, updatedAt: a.updated_at,
});
const mapCourse = (c) => ({ id: c.id, title: c.title, descr: c.descr, emoji: c.emoji, category: c.category, minutes: c.minutes, required: c.required, modules: pj(c.modules_json, []), createdAt: c.created_at });
const mapEnrollment = (e) => ({ id: e.id, userId: e.user_id, courseId: e.course_id, progress: pj(e.progress_json, []), assignedBy: e.assigned_by, completedAt: e.completed_at, createdAt: e.created_at });
const mapTask = (t) => ({
  id: t.id, title: t.title, notes: t.notes, statusId: t.status_id, priority: t.priority, locationId: t.location_id,
  assigneeIds: pj(t.assignees_json, []), due: t.due, tags: pj(t.tags_json, []), checklist: pj(t.checklist_json, []),
  activity: pj(t.activity_json, []), order: Number(t.ord), creatorId: t.creator_id, sourceMeetingId: t.source_meeting_id,
  personal: t.personal, createdAt: t.created_at, updatedAt: t.updated_at, completedAt: t.completed_at,
});
const mapPost = (p, me) => ({
  id: p.id, kind: p.kind, authorId: p.anonymous ? null : p.author_id, anonymous: p.anonymous, mine: p.author_id === me.id,
  title: p.title, body: p.body, reactions: pj(p.reactions_json, {}), comments: pj(p.comments_json, []), pinned: p.pinned, createdAt: p.created_at,
});
const mapEvent = (e) => ({ id: e.id, title: e.title, date: e.date, endDate: e.end_date, location: e.location, emoji: e.emoji, descr: e.descr });
const mapNotif = (n) => ({ id: n.id, icon: n.icon, text: n.text, route: n.route, read: n.read, createdAt: n.created_at });
const mapLocation = (l) => ({ id: l.id, name: l.name, categoryId: l.category_id, zone: l.zone, notes: l.notes, createdAt: l.created_at });
const mapStatus = (s) => ({ id: s.id, name: s.name, color: s.color, kind: s.kind, ord: s.ord });

// ═══ AUTH ═════════════════════════════════════════════════════════════════════
api.post('/auth/login', ah(async (req, res) => {
  checkRate(req.ip || 'unknown');
  const email = str(req.body.email, 'Email', { max: 200 });
  const password = str(req.body.password, 'Password', { max: 200 });
  const user = await login(email, password);
  const token = await createSession(user.id, req.headers['user-agent']);
  setSessionCookie(req, res, token);
  res.json({ ok: true, user: mapUser(user, true) });
}));

api.post('/auth/logout', ah(async (req, res) => {
  await destroySession(req.sessionToken);
  clearSessionCookie(res);
  res.json({ ok: true });
}));

api.get('/auth/personas', ah(async (_req, res) => {
  if (process.env.DEMO_LOGINS === 'false') return res.json({ enabled: false, personas: [] });
  const keys = ['avery', 'elliot', 'hannah', 'jake', 'dre', 'maya'];
  const rows = await q(`SELECT * FROM users WHERE active = true`);
  const personas = keys
    .map((k) => rows.find((r) => r.email === `${k}@muskokawoods.test`))
    .filter(Boolean)
    .map((u) => ({ id: u.id, name: u.name, email: u.email, title: u.title, role: u.role, color: u.color, dept: u.dept }));
  res.json({ enabled: true, password: process.env.DEMO_PASSWORD || 'woods2026', personas });
}));

// Everything below requires a session
api.use(requireAuth);

// ═══ WORKSPACE STATE ══════════════════════════════════════════════════════════
api.get('/state', ah(async (req, res) => {
  const me = req.user;
  const isAdmin = me.role === 'admin';
  const myReports = await reportsOf(me.id);

  const [org, userRows, meetingRows, pointRows, myNotes, goalRows, checkinRows, fbRows, kudosRows, surveyRows,
    myResponses, pulseRows, cycleRows, assessRows, courseRows, enrollRows, taskRows, postRows, eventRows, notifRows,
    locRows, catRows, statusRows] = await Promise.all([
    getOrg(),
    q(`SELECT * FROM users ${isAdmin ? '' : 'WHERE active = true'} ORDER BY name`),
    q(`SELECT * FROM meetings WHERE owner_id = $1 OR with_id = $1 ORDER BY date`, [me.id]),
    q(`SELECT mp.* FROM meeting_points mp JOIN meetings m ON m.id = mp.meeting_id WHERE m.owner_id = $1 OR m.with_id = $1 ORDER BY mp.ord`, [me.id]),
    q(`SELECT * FROM meeting_notes WHERE user_id = $1`, [me.id]),
    q(`SELECT * FROM goals WHERE archived = false OR owner_id = $1 ORDER BY created_at`, [me.id]),
    q(`SELECT * FROM goal_checkins ORDER BY created_at DESC`),
    q(`SELECT * FROM feedback WHERE requester_id = $1 OR responder_id = $1 OR from_id = $1 OR to_id = $1 ORDER BY created_at DESC`, [me.id]),
    q(`SELECT * FROM kudos ORDER BY created_at DESC`),
    q(`SELECT * FROM surveys ORDER BY created_at DESC`),
    q(`SELECT * FROM survey_responses WHERE user_id = $1`, [me.id]),
    q(`SELECT week, user_id, mood FROM pulse_responses`),
    q(`SELECT * FROM review_cycles ORDER BY created_at DESC`),
    q(`SELECT * FROM assessments`),
    q(`SELECT * FROM courses ORDER BY required DESC, title`),
    rank(me.role) >= 1
      ? q(`SELECT * FROM enrollments`)
      : q(`SELECT * FROM enrollments WHERE user_id = $1`, [me.id]),
    q(`SELECT * FROM tasks WHERE personal = false OR creator_id = $1 OR assignees_json LIKE '%' || $1 || '%' ORDER BY ord`, [me.id]),
    q(`SELECT * FROM posts ORDER BY pinned DESC, created_at DESC`),
    q(`SELECT * FROM events ORDER BY date`),
    q(`SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 60`, [me.id]),
    q(`SELECT * FROM locations ORDER BY name`),
    q(`SELECT * FROM loc_categories`),
    q(`SELECT * FROM statuses ORDER BY ord`),
  ]);

  // Feedback visible to me as a manager (visibility = 'manager' about my reports)
  const mgrFb = myReports.length
    ? (await q(`SELECT * FROM feedback WHERE visibility = 'manager'`)).filter((f) => myReports.includes(f.to_id) && f.kind === 'given')
    : [];
  const fbSeen = new Set(fbRows.map((f) => f.id));

  // Assessment visibility rules
  const visibleAssessments = assessRows.filter((a) => {
    if (a.author_id === me.id) return true;                                    // my drafts + submissions
    if (a.subject_id === me.id) return a.a_type === 'self' || a.status === 'submitted'; // manager's view of me — once submitted
    if (myReports.includes(a.subject_id)) return a.status === 'submitted' || a.author_id === me.id;
    if (rank(me.role) >= 2) return a.status === 'submitted';                   // directors/admin: all submitted
    return false;
  });

  // Team snapshot for leaders
  let team = null;
  if (myReports.length) {
    const reportMeetings = await q(
      `SELECT * FROM meetings WHERE owner_id = ANY($1) OR with_id = ANY($1)`, [myReports]);
    const thisWeek = weekKey();
    const pulseThisWeek = new Set(pulseRows.filter((p) => p.week === thisWeek).map((p) => p.user_id));
    team = myReports.map((rid) => {
      const their = reportMeetings.filter((m) => m.owner_id === rid || m.with_id === rid);
      const past = their.filter((m) => m.status === 'past').sort((a, b) => b.date.localeCompare(a.date));
      const upcoming = their.filter((m) => m.status === 'upcoming' && m.date >= now().slice(0, 10)).sort((a, b) => a.date.localeCompare(b.date));
      const theirGoals = goalRows.filter((g) => g.owner_id === rid && !g.archived);
      return {
        userId: rid,
        lastMeeting: past[0]?.date || null,
        nextMeeting: upcoming[0]?.date || null,
        openGoals: theirGoals.length,
        goalsAtRisk: theirGoals.filter((g) => g.status === 'risk' || g.status === 'behind').length,
        kudos30d: kudosRows.filter((k) => k.to_id === rid && k.created_at > new Date(Date.now() - 30 * 86400_000).toISOString()).length,
        pulseDoneThisWeek: pulseThisWeek.has(rid),
      };
    });
  }

  // Pulse aggregates (org-wide mood trend; anonymized, averages only)
  const weeks = [...new Set(pulseRows.map((p) => p.week))].sort();
  const pulseTrend = weeks.slice(-12).map((w) => {
    const rows = pulseRows.filter((p) => p.week === w);
    return { week: w, avgMood: rows.length ? Math.round((rows.reduce((a, b) => a + b.mood, 0) / rows.length) * 100) / 100 : null, count: rows.length };
  });
  const thisWeek = weekKey();
  const myPulse = await one(`SELECT mood, enps, comment FROM pulse_responses WHERE week = $1 AND user_id = $2`, [thisWeek, me.id]);

  res.json({
    me: mapUser(me, true),
    org,
    users: userRows.map((u) => mapUser(u)),
    meetings: meetingRows.map(mapMeeting),
    meetingPoints: pointRows.map(mapPoint),
    myNotes: Object.fromEntries(myNotes.map((n) => [n.meeting_id, n.text])),
    goals: goalRows.map(mapGoal),
    goalCheckins: checkinRows.map(mapCheckin),
    feedback: [...fbRows, ...mgrFb.filter((f) => !fbSeen.has(f.id))].map(mapFeedback),
    kudos: kudosRows.map(mapKudos),
    surveys: surveyRows.map((s) => ({ ...mapSurvey(s), myDone: myResponses.some((r) => r.survey_id === s.id) })),
    pulse: { week: thisWeek, mine: myPulse || null, trend: pulseTrend, participationThisWeek: pulseRows.filter((p) => p.week === thisWeek).length, headcount: userRows.filter((u) => u.active).length },
    cycles: cycleRows.map(mapCycle),
    assessments: visibleAssessments.map(mapAssessment),
    courses: courseRows.map(mapCourse),
    enrollments: enrollRows.map(mapEnrollment),
    tasks: taskRows.map(mapTask),
    posts: postRows.map((p) => mapPost(p, me)),
    events: eventRows.map(mapEvent),
    notifications: notifRows.map(mapNotif),
    ops: { locations: locRows.map(mapLocation), categories: catRows.map((c) => ({ id: c.id, name: c.name, icon: c.icon })), statuses: statusRows.map(mapStatus) },
    team,
    serverTime: now(),
  });
}));

// ═══ ME / ACCOUNT ═════════════════════════════════════════════════════════════
api.patch('/me', ah(async (req, res) => {
  const allowed = ['bio', 'phone', 'location', 'pronouns', 'funFact', 'birthday'];
  const sets = [];
  const vals = [];
  for (const k of allowed) {
    if (k in req.body) {
      const col = { funFact: 'fun_fact' }[k] || k;
      sets.push(`${col} = $${sets.length + 1}`);
      vals.push(req.body[k] == null ? null : str(req.body[k], k, { max: 600, optional: true }));
    }
  }
  if ('personality' in req.body && typeof req.body.personality === 'object') {
    sets.push(`personality_json = $${sets.length + 1}`);
    vals.push(j({
      disc: str(req.body.personality.disc, 'DISC', { max: 80, optional: true }),
      enneagram: str(req.body.personality.enneagram, 'Enneagram', { max: 80, optional: true }),
      strengths: arr(req.body.personality.strengths, 'Strengths', { optional: true, max: 6 }).map((s) => str(s, 'Strength', { max: 40 })),
      style: str(req.body.personality.style, 'Working style', { max: 300, optional: true }),
    }));
  }
  if (!sets.length) boom(400, 'Nothing to update');
  vals.push(req.user.id);
  await q(`UPDATE users SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
  ping('users');
  res.json({ ok: true });
}));

api.post('/me/onboarded', ah(async (req, res) => {
  await q(`UPDATE users SET onboarded = true WHERE id = $1`, [req.user.id]);
  res.json({ ok: true });
}));

api.post('/me/password', ah(async (req, res) => {
  const current = str(req.body.current, 'Current password', { max: 200 });
  const next = str(req.body.next, 'New password', { min: 8, max: 200 });
  if (!verifyPassword(current, req.user.pass)) boom(401, 'Current password is incorrect');
  await q(`UPDATE users SET pass = $1 WHERE id = $2`, [hashPassword(next), req.user.id]);
  res.json({ ok: true });
}));

// ═══ MEETINGS ═════════════════════════════════════════════════════════════════
const meetingAccess = async (req, id) => {
  const m = await one(`SELECT * FROM meetings WHERE id = $1`, [id]);
  if (!m) boom(404, 'Meeting not found');
  if (m.owner_id !== req.user.id && m.with_id !== req.user.id && req.user.role !== 'admin') boom(403, 'Not your meeting');
  return m;
};

api.post('/meetings', featureGate('meetings'), ah(async (req, res) => {
  const withId = str(req.body.withId, 'Person');
  if (withId === req.user.id) boom(400, 'Pick someone other than yourself');
  const other = await one(`SELECT * FROM users WHERE id = $1 AND active = true`, [withId]);
  if (!other) boom(404, 'Person not found');
  const date = str(req.body.date, 'Date');
  const id = uid('m');
  const title = str(req.body.title, 'Title', { max: 140, optional: true }) || `${req.user.name.split(' ')[0]} × ${other.name.split(' ')[0]} — 1:1`;
  const template = str(req.body.template, 'Template', { max: 60, optional: true });
  await q(`INSERT INTO meetings (id, owner_id, with_id, title, date, duration, recurrence, template, status, shared_notes, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'upcoming','',$9)`,
    [id, req.user.id, withId, title, date, int(req.body.duration, 'Duration', { min: 10, max: 240, optional: true }) || 30,
      oneOf(req.body.recurrence, 'Recurrence', ['weekly', 'biweekly', 'monthly', 'none'], { optional: true }) || 'none', template, now()]);
  const TEMPLATES = {
    'Weekly Check-in': ['How are you, really?', 'Wins since we last met', 'Top priority this week', 'Anything blocking you?'],
    'Monthly Growth': ['Energy check — what’s filling / draining you?', 'Progress on goals', 'One skill to stretch this month', 'How can I support you better?'],
    'Season Debrief': ['Highlight of the season', 'Hardest moment & what it taught us', 'What we change next season', 'Who should we celebrate?'],
  };
  let ord = 0;
  for (const p of TEMPLATES[template] || []) {
    await q(`INSERT INTO meeting_points (id, meeting_id, author_id, text, done, ord, created_at) VALUES ($1,$2,$3,$4,false,$5,$6)`,
      [uid('pt'), id, req.user.id, p, ord++, now()]);
  }
  await notify(withId, 'meeting', `${req.user.name} scheduled a 1:1 with you`, '/meetings/' + id);
  ping('meetings');
  res.json({ ok: true, id });
}));

api.patch('/meetings/:id', ah(async (req, res) => {
  const m = await meetingAccess(req, req.params.id);
  const sets = []; const vals = [];
  const set = (col, v) => { sets.push(`${col} = $${sets.length + 1}`); vals.push(v); };
  if (req.body.date) set('date', str(req.body.date, 'Date'));
  if (req.body.title) set('title', str(req.body.title, 'Title', { max: 140 }));
  if (req.body.duration) set('duration', int(req.body.duration, 'Duration', { min: 10, max: 240 }));
  if (req.body.recurrence) set('recurrence', oneOf(req.body.recurrence, 'Recurrence', ['weekly', 'biweekly', 'monthly', 'none']));
  if (typeof req.body.sharedNotes === 'string') set('shared_notes', str(req.body.sharedNotes, 'Notes', { max: 20000, optional: true }) ?? '');
  if (!sets.length) boom(400, 'Nothing to update');
  vals.push(m.id);
  await q(`UPDATE meetings SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
  if (req.body.date) {
    const other = m.owner_id === req.user.id ? m.with_id : m.owner_id;
    await notify(other, 'meeting', `${req.user.name} moved your 1:1`, '/meetings/' + m.id);
  }
  ping('meetings');
  res.json({ ok: true });
}));

api.delete('/meetings/:id', ah(async (req, res) => {
  const m = await meetingAccess(req, req.params.id);
  await q(`DELETE FROM meetings WHERE id = $1`, [m.id]);
  await q(`DELETE FROM meeting_points WHERE meeting_id = $1`, [m.id]);
  await q(`DELETE FROM meeting_notes WHERE meeting_id = $1`, [m.id]);
  ping('meetings');
  res.json({ ok: true });
}));

api.post('/meetings/:id/points', ah(async (req, res) => {
  const m = await meetingAccess(req, req.params.id);
  const text = str(req.body.text, 'Talking point', { max: 400 });
  const maxOrd = (await one(`SELECT max(ord) AS mx FROM meeting_points WHERE meeting_id = $1`, [m.id]))?.mx ?? 0;
  const id = uid('pt');
  await q(`INSERT INTO meeting_points (id, meeting_id, author_id, text, done, ord, created_at) VALUES ($1,$2,$3,$4,false,$5,$6)`,
    [id, m.id, req.user.id, text, Number(maxOrd) + 1, now()]);
  ping('meetings');
  res.json({ ok: true, id });
}));

api.patch('/meetings/:id/points/:pid', ah(async (req, res) => {
  const m = await meetingAccess(req, req.params.id);
  const p = await one(`SELECT * FROM meeting_points WHERE id = $1 AND meeting_id = $2`, [req.params.pid, m.id]);
  if (!p) boom(404, 'Point not found');
  if (typeof req.body.done === 'boolean') await q(`UPDATE meeting_points SET done = $1 WHERE id = $2`, [req.body.done, p.id]);
  if (typeof req.body.text === 'string') await q(`UPDATE meeting_points SET text = $1 WHERE id = $2`, [str(req.body.text, 'Text', { max: 400 }), p.id]);
  ping('meetings');
  res.json({ ok: true });
}));

api.delete('/meetings/:id/points/:pid', ah(async (req, res) => {
  const m = await meetingAccess(req, req.params.id);
  await q(`DELETE FROM meeting_points WHERE id = $1 AND meeting_id = $2`, [req.params.pid, m.id]);
  ping('meetings');
  res.json({ ok: true });
}));

api.put('/meetings/:id/private-note', ah(async (req, res) => {
  const m = await meetingAccess(req, req.params.id);
  const text = str(req.body.text, 'Note', { max: 20000, optional: true }) ?? '';
  const existing = await one(`SELECT * FROM meeting_notes WHERE meeting_id = $1 AND user_id = $2`, [m.id, req.user.id]);
  if (existing) await q(`UPDATE meeting_notes SET text = $1, updated_at = $2 WHERE meeting_id = $3 AND user_id = $4`, [text, now(), m.id, req.user.id]);
  else await q(`INSERT INTO meeting_notes (meeting_id, user_id, text, updated_at) VALUES ($1,$2,$3,$4)`, [m.id, req.user.id, text, now()]);
  res.json({ ok: true });
}));

api.post('/meetings/:id/end', ah(async (req, res) => {
  const m = await meetingAccess(req, req.params.id);
  if (m.status === 'past') boom(400, 'Meeting already ended');
  const summary = str(req.body.summary, 'Summary', { max: 4000, optional: true });
  await q(`UPDATE meetings SET status = 'past', ended_at = $1, summary = $2 WHERE id = $3`, [now(), summary, m.id]);

  let nextId = null;
  if (req.body.scheduleNext && m.recurrence && m.recurrence !== 'none') {
    const days = { weekly: 7, biweekly: 14, monthly: 28 }[m.recurrence] || 7;
    const nd = new Date(m.date); nd.setDate(nd.getDate() + days);
    nextId = uid('m');
    await q(`INSERT INTO meetings (id, owner_id, with_id, title, date, duration, recurrence, template, status, shared_notes, created_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'upcoming','',$9)`,
      [nextId, m.owner_id, m.with_id, m.title, nd.toISOString(), m.duration, m.recurrence, m.template, now()]);
    if (req.body.rollover) {
      const open = await q(`SELECT * FROM meeting_points WHERE meeting_id = $1 AND done = false ORDER BY ord`, [m.id]);
      let ord = 0;
      for (const p of open) {
        await q(`INSERT INTO meeting_points (id, meeting_id, author_id, text, done, ord, created_at) VALUES ($1,$2,$3,$4,false,$5,$6)`,
          [uid('pt'), nextId, p.author_id, p.text, ord++, now()]);
      }
    }
  }
  const other = m.owner_id === req.user.id ? m.with_id : m.owner_id;
  await notify(other, 'meeting', `${req.user.name} wrapped up your 1:1${nextId ? ' — next one is on the calendar' : ''}`, '/meetings/' + (nextId || m.id));
  ping('meetings');
  res.json({ ok: true, nextId });
}));

// ═══ GOALS ════════════════════════════════════════════════════════════════════
api.post('/goals', featureGate('goals'), ah(async (req, res) => {
  const type = oneOf(req.body.type, 'Type', ['individual', 'team', 'org']);
  if (type === 'org' && rank(req.user.role) < 2) boom(403, 'Only directors can create organization goals');
  if (type === 'team' && rank(req.user.role) < 1) boom(403, 'Only team leads can create team goals');
  let ownerId = req.body.ownerId || req.user.id;
  if (ownerId !== req.user.id && rank(req.user.role) < 1 && !(await isManagerOf(req.user.id, ownerId))) boom(403, 'You can only assign goals to your team');
  const id = uid('g');
  const krs = arr(req.body.krs, 'Key results', { optional: true, max: 12 })
    .map((t) => ({ id: uid('kr'), text: str(typeof t === 'string' ? t : t.text, 'Key result', { max: 200 }), done: false }));
  await q(`INSERT INTO goals (id, title, descr, type, owner_id, dept, parent_id, due, status, progress, krs_json, archived, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'on',0,$9,false,$10)`,
    [id, str(req.body.title, 'Title', { max: 200 }), str(req.body.descr, 'Description', { max: 2000, optional: true }), type,
      type === 'org' ? req.user.id : ownerId, str(req.body.dept, 'Department', { max: 60, optional: true }),
      str(req.body.parentId, 'Aligned goal', { max: 60, optional: true }), str(req.body.due, 'Due', { max: 30, optional: true }), j(krs), now()]);
  if (ownerId !== req.user.id) await notify(ownerId, 'goal', `${req.user.name} set a goal with you: “${req.body.title}”`, '/goals/' + id);
  ping('goals');
  res.json({ ok: true, id });
}));

const goalAccess = async (req, id) => {
  const g = await one(`SELECT * FROM goals WHERE id = $1`, [id]);
  if (!g) boom(404, 'Goal not found');
  const mine = g.owner_id === req.user.id;
  const managerOf = g.owner_id ? await isManagerOf(req.user.id, g.owner_id) : false;
  if (!mine && !managerOf && rank(req.user.role) < 2) boom(403, 'You can’t edit this goal');
  return g;
};

api.patch('/goals/:id', ah(async (req, res) => {
  const g = await goalAccess(req, req.params.id);
  const sets = []; const vals = [];
  const set = (col, v) => { sets.push(`${col} = $${sets.length + 1}`); vals.push(v); };
  if (req.body.title) set('title', str(req.body.title, 'Title', { max: 200 }));
  if ('descr' in req.body) set('descr', str(req.body.descr, 'Description', { max: 2000, optional: true }));
  if ('due' in req.body) set('due', str(req.body.due, 'Due', { max: 30, optional: true }));
  if ('parentId' in req.body) set('parent_id', req.body.parentId || null);
  if (req.body.status) set('status', oneOf(req.body.status, 'Status', ['on', 'behind', 'risk', 'done']));
  if ('progress' in req.body) set('progress', int(req.body.progress, 'Progress', { min: 0, max: 100 }));
  if (typeof req.body.archived === 'boolean') set('archived', req.body.archived);
  if (Array.isArray(req.body.krs)) {
    set('krs_json', j(req.body.krs.slice(0, 12).map((kr) => ({
      id: kr.id || uid('kr'), text: str(kr.text, 'Key result', { max: 200 }), done: !!kr.done,
    }))));
  }
  if (!sets.length) boom(400, 'Nothing to update');
  vals.push(g.id);
  await q(`UPDATE goals SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
  ping('goals');
  res.json({ ok: true });
}));

api.post('/goals/:id/kr/:krId', ah(async (req, res) => {
  const g = await goalAccess(req, req.params.id);
  const krs = pj(g.krs_json, []);
  const kr = krs.find((k) => k.id === req.params.krId);
  if (!kr) boom(404, 'Key result not found');
  kr.done = !kr.done;
  const progress = krs.length ? Math.round((krs.filter((k) => k.done).length / krs.length) * 100) : g.progress;
  const status = progress === 100 ? 'done' : g.status === 'done' ? 'on' : g.status;
  await q(`UPDATE goals SET krs_json = $1, progress = $2, status = $3 WHERE id = $4`, [j(krs), progress, status, g.id]);
  ping('goals');
  res.json({ ok: true, progress, status });
}));

api.post('/goals/:id/checkins', ah(async (req, res) => {
  const g = await goalAccess(req, req.params.id);
  const progress = int(req.body.progress, 'Progress', { min: 0, max: 100 });
  const status = oneOf(req.body.status, 'Status', ['on', 'behind', 'risk', 'done']);
  await q(`INSERT INTO goal_checkins (id, goal_id, by_id, progress, status, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [uid('gc'), g.id, req.user.id, progress, status, str(req.body.comment, 'Comment', { max: 1000, optional: true }), now()]);
  await q(`UPDATE goals SET progress = $1, status = $2 WHERE id = $3`, [progress, status, g.id]);
  if (g.owner_id && g.owner_id !== req.user.id) await notify(g.owner_id, 'goal', `${req.user.name} checked in on “${g.title}”`, '/goals/' + g.id);
  ping('goals');
  res.json({ ok: true });
}));

// ═══ FEEDBACK ═════════════════════════════════════════════════════════════════
api.post('/feedback/request', featureGate('feedback'), ah(async (req, res) => {
  const toIds = arr(req.body.toIds, 'People', { max: 10 });
  if (!toIds.length) boom(400, 'Pick at least one person');
  const prompt = str(req.body.prompt, 'Prompt', { max: 500 });
  for (const toId of toIds) {
    if (toId === req.user.id) continue;
    await q(`INSERT INTO feedback (id, kind, requester_id, responder_id, prompt, visibility, status, created_at)
             VALUES ($1,'request',$2,$3,$4,'private','pending',$5)`, [uid('fb'), req.user.id, toId, prompt, now()]);
    await notify(toId, 'feedback', `${req.user.name} asked you for feedback`, '/feedback');
  }
  ping('feedback');
  res.json({ ok: true });
}));

api.post('/feedback/:id/respond', ah(async (req, res) => {
  const f = await one(`SELECT * FROM feedback WHERE id = $1`, [req.params.id]);
  if (!f || f.responder_id !== req.user.id) boom(404, 'Request not found');
  if (f.status !== 'pending') boom(400, 'Already handled');
  await q(`UPDATE feedback SET status = 'answered', response = $1, responded_at = $2 WHERE id = $3`,
    [str(req.body.response, 'Response', { max: 4000 }), now(), f.id]);
  await notify(f.requester_id, 'feedback', `${req.user.name} answered your feedback request`, '/feedback');
  ping('feedback');
  res.json({ ok: true });
}));

api.post('/feedback/:id/decline', ah(async (req, res) => {
  const f = await one(`SELECT * FROM feedback WHERE id = $1`, [req.params.id]);
  if (!f || f.responder_id !== req.user.id) boom(404, 'Request not found');
  await q(`UPDATE feedback SET status = 'declined', responded_at = $1 WHERE id = $2`, [now(), f.id]);
  ping('feedback');
  res.json({ ok: true });
}));

api.post('/feedback/give', featureGate('feedback'), ah(async (req, res) => {
  const toId = str(req.body.toId, 'Person');
  if (toId === req.user.id) boom(400, 'Feedback for yourself? Bold. Pick a teammate.');
  const fbType = oneOf(req.body.fbType, 'Type', ['praise', 'growth']);
  await q(`INSERT INTO feedback (id, kind, from_id, to_id, message, fb_type, visibility, created_at)
           VALUES ($1,'given',$2,$3,$4,$5,$6,$7)`,
    [uid('fb'), req.user.id, toId, str(req.body.message, 'Message', { max: 4000 }), fbType,
      oneOf(req.body.visibility, 'Visibility', ['private', 'manager'], { optional: true }) || 'private', now()]);
  await notify(toId, 'feedback', `${req.user.name} shared ${fbType === 'praise' ? 'praise' : 'growth feedback'} with you`, '/feedback');
  ping('feedback');
  res.json({ ok: true });
}));

// ═══ KUDOS ════════════════════════════════════════════════════════════════════
api.post('/kudos', featureGate('recognition'), ah(async (req, res) => {
  const toIds = arr(req.body.toIds, 'People', { max: 8 });
  if (!toIds.length) boom(400, 'Pick at least one person');
  const message = str(req.body.message, 'Message', { max: 1000 });
  const valueId = str(req.body.valueId, 'Value', { max: 40, optional: true });
  for (const toId of toIds) {
    if (toId === req.user.id) continue;
    await q(`INSERT INTO kudos (id, from_id, to_id, value_id, message, reactions_json, created_at) VALUES ($1,$2,$3,$4,$5,'{}',$6)`,
      [uid('k'), req.user.id, toId, valueId, message, now()]);
    await notify(toId, 'kudos', `${req.user.name} sent you kudos 🎉`, '/recognition');
  }
  ping('kudos');
  res.json({ ok: true });
}));

api.post('/kudos/:id/react', ah(async (req, res) => {
  const k = await one(`SELECT * FROM kudos WHERE id = $1`, [req.params.id]);
  if (!k) boom(404, 'Kudos not found');
  const emoji = oneOf(req.body.emoji, 'Reaction', ['👏', '❤️', '🔥', '🎉']);
  const reactions = pj(k.reactions_json, {});
  const set = new Set(reactions[emoji] || []);
  set.has(req.user.id) ? set.delete(req.user.id) : set.add(req.user.id);
  reactions[emoji] = [...set];
  if (!reactions[emoji].length) delete reactions[emoji];
  await q(`UPDATE kudos SET reactions_json = $1 WHERE id = $2`, [j(reactions), k.id]);
  ping('kudos');
  res.json({ ok: true });
}));

// ═══ SURVEYS & PULSE ══════════════════════════════════════════════════════════
api.post('/surveys/:id/respond', featureGate('surveys'), ah(async (req, res) => {
  const s = await one(`SELECT * FROM surveys WHERE id = $1`, [req.params.id]);
  if (!s) boom(404, 'Survey not found');
  if (s.status !== 'open') boom(400, 'This survey is closed');
  const questions = pj(s.questions_json, []);
  const answers = {};
  for (const qq of questions) {
    answers[qq.id] = int(req.body.answers?.[qq.id], `Answer for “${qq.text}”`, { min: 1, max: 5 });
  }
  const existing = await one(`SELECT id FROM survey_responses WHERE survey_id = $1 AND user_id = $2`, [s.id, req.user.id]);
  const comment = str(req.body.comment, 'Comment', { max: 2000, optional: true });
  if (existing) await q(`UPDATE survey_responses SET answers_json = $1, comment = $2, created_at = $3 WHERE id = $4`, [j(answers), comment, now(), existing.id]);
  else await q(`INSERT INTO survey_responses (id, survey_id, user_id, answers_json, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6)`, [uid('sr'), s.id, req.user.id, j(answers), comment, now()]);
  ping('surveys');
  res.json({ ok: true });
}));

api.get('/surveys/:id/results', requireRole('lead'), ah(async (req, res) => {
  res.json(await surveyResults(req.params.id, req.user));
}));

api.post('/surveys', requireRole('admin'), ah(async (req, res) => {
  const base = await one(`SELECT questions_json FROM surveys ORDER BY created_at LIMIT 1`);
  const id = uid('s');
  await q(`INSERT INTO surveys (id, title, descr, status, opens_at, closes_at, questions_json, created_at) VALUES ($1,$2,$3,'open',$4,$5,$6,$7)`,
    [id, str(req.body.title, 'Title', { max: 160 }), str(req.body.descr, 'Description', { max: 500, optional: true }),
      now(), str(req.body.closesAt, 'Close date', { max: 30, optional: true }), base?.questions_json || '[]', now()]);
  await audit(req.user.id, 'survey.created', req.body.title);
  const users = await q(`SELECT id FROM users WHERE active = true AND id != $1`, [req.user.id]);
  for (const u of users) await notify(u.id, 'survey', `New survey: ${req.body.title}`, '/surveys');
  ping('surveys');
  res.json({ ok: true, id });
}));

api.patch('/surveys/:id', requireRole('admin'), ah(async (req, res) => {
  const status = oneOf(req.body.status, 'Status', ['open', 'closed']);
  await q(`UPDATE surveys SET status = $1, closes_at = CASE WHEN $1 = 'closed' THEN $2 ELSE closes_at END WHERE id = $3`, [status, now(), req.params.id]);
  await audit(req.user.id, 'survey.' + status, req.params.id);
  ping('surveys');
  res.json({ ok: true });
}));

api.post('/pulse', featureGate('surveys'), ah(async (req, res) => {
  const mood = int(req.body.mood, 'Mood', { min: 1, max: 5 });
  const enps = int(req.body.enps, 'Recommendation score', { min: 0, max: 10, optional: true });
  const comment = str(req.body.comment, 'Comment', { max: 500, optional: true });
  const week = weekKey();
  const existing = await one(`SELECT id FROM pulse_responses WHERE week = $1 AND user_id = $2`, [week, req.user.id]);
  if (existing) await q(`UPDATE pulse_responses SET mood = $1, enps = $2, comment = $3, created_at = $4 WHERE id = $5`, [mood, enps, comment, now(), existing.id]);
  else await q(`INSERT INTO pulse_responses (id, week, user_id, mood, enps, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [uid('pr'), week, req.user.id, mood, enps, comment, now()]);
  ping('pulse');
  res.json({ ok: true });
}));

// ═══ REVIEWS ══════════════════════════════════════════════════════════════════
api.post('/reviews/cycles', requireRole('director'), featureGate('reviews'), ah(async (req, res) => {
  const id = uid('rc');
  const COMPETENCIES = ['Mission & Values', 'Craft & Quality', 'Communication', 'Care for People', 'Ownership & Initiative', 'Growth Mindset'];
  await q(`INSERT INTO review_cycles (id, name, status, due, competencies_json, created_at) VALUES ($1,$2,'active',$3,$4,$5)`,
    [id, str(req.body.name, 'Name', { max: 120 }), str(req.body.due, 'Due', { max: 30, optional: true }), j(COMPETENCIES), now()]);
  await audit(req.user.id, 'reviews.cycle_created', req.body.name);
  const users = await q(`SELECT id FROM users WHERE active = true`);
  for (const u of users) await notify(u.id, 'review', `Review cycle opened: ${req.body.name}`, '/reviews');
  ping('reviews');
  res.json({ ok: true, id });
}));

api.patch('/reviews/cycles/:id', requireRole('director'), ah(async (req, res) => {
  await q(`UPDATE review_cycles SET status = $1 WHERE id = $2`, [oneOf(req.body.status, 'Status', ['active', 'closed']), req.params.id]);
  await audit(req.user.id, 'reviews.cycle_' + req.body.status, req.params.id);
  ping('reviews');
  res.json({ ok: true });
}));

api.put('/reviews/assessment', featureGate('reviews'), ah(async (req, res) => {
  const cycleId = str(req.body.cycleId, 'Cycle');
  const subjectId = str(req.body.subjectId, 'Subject');
  const type = oneOf(req.body.type, 'Type', ['self', 'manager']);
  const cycle = await one(`SELECT * FROM review_cycles WHERE id = $1`, [cycleId]);
  if (!cycle) boom(404, 'Cycle not found');
  if (cycle.status !== 'active') boom(400, 'This cycle is closed');
  if (type === 'self' && subjectId !== req.user.id) boom(403, 'Self-assessments are personal');
  if (type === 'manager' && !(await isManagerOf(req.user.id, subjectId)) && req.user.role !== 'admin') boom(403, 'You can only review your direct reports');

  const competencies = pj(cycle.competencies_json, []);
  const ratings = {};
  for (const c of competencies) {
    const v = req.body.ratings?.[c];
    if (v != null) ratings[c] = int(v, c, { min: 1, max: 5 });
  }
  const fields = {
    ratings_json: j(ratings),
    wins: str(req.body.wins, 'Wins', { max: 4000, optional: true }) ?? '',
    growth: str(req.body.growth, 'Growth', { max: 4000, optional: true }) ?? '',
    next_goals: str(req.body.nextGoals, 'Next goals', { max: 4000, optional: true }) ?? '',
  };
  const submitting = !!req.body.submit;
  if (submitting && Object.keys(ratings).length < competencies.length) boom(400, 'Rate every competency before submitting');

  const existing = await one(`SELECT * FROM assessments WHERE cycle_id = $1 AND subject_id = $2 AND a_type = $3`, [cycleId, subjectId, type]);
  if (existing && existing.status === 'submitted') boom(400, 'Already submitted');
  if (existing) {
    await q(`UPDATE assessments SET ratings_json = $1, wins = $2, growth = $3, next_goals = $4, status = $5, submitted_at = $6, updated_at = $7, author_id = $8 WHERE id = $9`,
      [fields.ratings_json, fields.wins, fields.growth, fields.next_goals, submitting ? 'submitted' : 'draft', submitting ? now() : null, now(), req.user.id, existing.id]);
  } else {
    await q(`INSERT INTO assessments (id, cycle_id, subject_id, author_id, a_type, ratings_json, wins, growth, next_goals, status, submitted_at, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [uid('as'), cycleId, subjectId, req.user.id, type, fields.ratings_json, fields.wins, fields.growth, fields.next_goals,
        submitting ? 'submitted' : 'draft', submitting ? now() : null, now()]);
  }
  if (submitting) {
    if (type === 'self') {
      const mgr = await one(`SELECT manager_id FROM users WHERE id = $1`, [subjectId]);
      await notify(mgr?.manager_id, 'review', `${req.user.name} submitted their self-assessment`, '/reviews');
    } else {
      await notify(subjectId, 'review', `${req.user.name} shared your review for ${cycle.name}`, '/reviews');
    }
  }
  ping('reviews');
  res.json({ ok: true });
}));

// ═══ LEARNING ═════════════════════════════════════════════════════════════════
api.post('/learning/enroll', featureGate('learning'), ah(async (req, res) => {
  const courseId = str(req.body.courseId, 'Course');
  const userId = req.body.userId ? str(req.body.userId, 'Person') : req.user.id;
  if (userId !== req.user.id && rank(req.user.role) < 1) boom(403, 'Only leads can assign learning');
  const course = await one(`SELECT * FROM courses WHERE id = $1`, [courseId]);
  if (!course) boom(404, 'Course not found');
  const existing = await one(`SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2`, [userId, courseId]);
  if (existing) return res.json({ ok: true, id: existing.id });
  const id = uid('en');
  await q(`INSERT INTO enrollments (id, user_id, course_id, progress_json, assigned_by, completed_at, created_at) VALUES ($1,$2,$3,'[]',$4,NULL,$5)`,
    [id, userId, courseId, userId === req.user.id ? null : req.user.id, now()]);
  if (userId !== req.user.id) await notify(userId, 'learning', `${req.user.name} assigned you “${course.title}”`, '/learning/' + courseId);
  ping('learning');
  res.json({ ok: true, id });
}));

api.post('/learning/progress', featureGate('learning'), ah(async (req, res) => {
  const courseId = str(req.body.courseId, 'Course');
  const moduleId = str(req.body.moduleId, 'Module');
  const course = await one(`SELECT * FROM courses WHERE id = $1`, [courseId]);
  if (!course) boom(404, 'Course not found');
  let en = await one(`SELECT * FROM enrollments WHERE user_id = $1 AND course_id = $2`, [req.user.id, courseId]);
  if (!en) {
    await q(`INSERT INTO enrollments (id, user_id, course_id, progress_json, assigned_by, completed_at, created_at) VALUES ($1,$2,$3,'[]',NULL,NULL,$4)`,
      [uid('en'), req.user.id, courseId, now()]);
    en = await one(`SELECT * FROM enrollments WHERE user_id = $1 AND course_id = $2`, [req.user.id, courseId]);
  }
  const progress = new Set(pj(en.progress_json, []));
  progress.has(moduleId) ? progress.delete(moduleId) : progress.add(moduleId);
  const modules = pj(course.modules_json, []);
  const complete = modules.length > 0 && modules.every((m) => progress.has(m.id));
  await q(`UPDATE enrollments SET progress_json = $1, completed_at = $2 WHERE id = $3`,
    [j([...progress]), complete ? (en.completed_at || now()) : null, en.id]);
  if (complete && !en.completed_at && en.assigned_by) {
    await notify(en.assigned_by, 'learning', `${req.user.name} completed “${course.title}” 🎓`, '/learning/' + courseId);
  }
  ping('learning');
  res.json({ ok: true, complete });
}));

// ═══ TASKS (unified personal + ops board) ═════════════════════════════════════
const CLIENT_ID = /^[A-Za-z0-9_-]{6,64}$/;
const clientId = (v, prefix) => (typeof v === 'string' && CLIENT_ID.test(v) ? v : uid(prefix));

api.post('/tasks', ah(async (req, res) => {
  const org = await getOrg();
  const personal = !!req.body.personal;
  if (!personal && !org.features.ops) boom(403, 'The ops board is turned off');
  if (personal && !org.features.tasks) boom(403, 'Tasks are turned off');
  const title = str(req.body.title, 'Title', { max: 300 });
  const id = clientId(req.body.id, 't');
  if (await one(`SELECT id FROM tasks WHERE id = $1`, [id])) boom(400, 'Task already exists');
  const firstStatus = await one(`SELECT id FROM statuses WHERE kind = 'open' ORDER BY ord LIMIT 1`);
  const maxOrd = (await one(`SELECT max(ord) AS mx FROM tasks`))?.mx ?? 0;
  const assignees = arr(req.body.assigneeIds, 'Assignees', { optional: true, max: 8 });
  const checklist = arr(req.body.checklist, 'Checklist', { optional: true, max: 30 })
    .map((c) => ({ id: c.id || uid('ck'), text: str(c.text, 'Item', { max: 200 }), done: !!c.done }));
  await q(`INSERT INTO tasks (id, title, notes, status_id, priority, location_id, assignees_json, due, tags_json, checklist_json, activity_json, ord, creator_id, source_meeting_id, personal, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$16)`,
    [id, title, str(req.body.notes, 'Notes', { max: 4000, optional: true }), req.body.statusId || firstStatus?.id,
      int(req.body.priority, 'Priority', { min: 0, max: 3, optional: true }) ?? 1, req.body.locationId || null,
      j(assignees.length ? assignees : (personal ? [req.user.id] : [])), str(req.body.due, 'Due', { max: 30, optional: true }),
      j(arr(req.body.tags, 'Tags', { optional: true, max: 10 }).map((t) => str(t, 'Tag', { max: 30 }))),
      j(checklist), j([{ ts: now(), by: req.user.id, text: 'Created' }]),
      'order' in req.body ? Number(req.body.order) || 0 : Number(maxOrd) + 1000, req.user.id,
      str(req.body.sourceMeetingId, 'Meeting', { max: 60, optional: true }), personal, now()]);
  for (const a of assignees) {
    if (a !== req.user.id) await notify(a, 'task', `${req.user.name} assigned you: “${title}”`, personal ? '/tasks' : '/board');
  }
  ping('tasks');
  res.json({ ok: true, id });
}));

api.patch('/tasks/:id', ah(async (req, res) => {
  const t = await one(`SELECT * FROM tasks WHERE id = $1`, [req.params.id]);
  if (!t) boom(404, 'Task not found');
  const activity = pj(t.activity_json, []);
  const sets = []; const vals = [];
  const set = (col, v) => { sets.push(`${col} = $${sets.length + 1}`); vals.push(v); };

  if (req.body.title) set('title', str(req.body.title, 'Title', { max: 300 }));
  if ('notes' in req.body) set('notes', str(req.body.notes, 'Notes', { max: 4000, optional: true }));
  if ('due' in req.body) set('due', str(req.body.due, 'Due', { max: 30, optional: true }));
  if ('priority' in req.body) set('priority', int(req.body.priority, 'Priority', { min: 0, max: 3 }));
  if ('locationId' in req.body) set('location_id', req.body.locationId || null);
  if (Array.isArray(req.body.assigneeIds)) set('assignees_json', j(req.body.assigneeIds.slice(0, 8)));
  if (Array.isArray(req.body.tags)) set('tags_json', j(req.body.tags.slice(0, 10).map((x) => str(x, 'Tag', { max: 30 }))));
  if (Array.isArray(req.body.checklist)) {
    set('checklist_json', j(req.body.checklist.slice(0, 30).map((c) => ({ id: c.id || uid('ck'), text: str(c.text, 'Item', { max: 200 }), done: !!c.done }))));
  }
  if ('order' in req.body) set('ord', Number(req.body.order) || 0);
  if (req.body.statusId && req.body.statusId !== t.status_id) {
    const st = await one(`SELECT * FROM statuses WHERE id = $1`, [req.body.statusId]);
    if (!st) boom(404, 'Status not found');
    set('status_id', st.id);
    set('completed_at', st.kind === 'done' ? now() : null);
    activity.push({ ts: now(), by: req.user.id, text: st.kind === 'done' ? 'Completed' : `Moved to ${st.name}` });
  }
  if (!sets.length) boom(400, 'Nothing to update');
  set('activity_json', j(activity.slice(-30)));
  set('updated_at', now());
  vals.push(t.id);
  await q(`UPDATE tasks SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
  ping('tasks');
  res.json({ ok: true });
}));

api.delete('/tasks/:id', ah(async (req, res) => {
  const t = await one(`SELECT * FROM tasks WHERE id = $1`, [req.params.id]);
  if (!t) boom(404, 'Task not found');
  if (t.creator_id !== req.user.id && rank(req.user.role) < 1) boom(403, 'Only the creator or a lead can delete this');
  await q(`DELETE FROM tasks WHERE id = $1`, [t.id]);
  ping('tasks');
  res.json({ ok: true });
}));

// ═══ OPS: locations, categories & board statuses ══════════════════════════════
api.post('/locations', featureGate('ops'), ah(async (req, res) => {
  const id = clientId(req.body.id, 'loc');
  if (await one(`SELECT id FROM locations WHERE id = $1`, [id])) boom(400, 'Location already exists');
  await q(`INSERT INTO locations (id, name, category_id, zone, notes, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, str(req.body.name, 'Name', { max: 120 }), req.body.categoryId || null,
      str(req.body.zone, 'Zone', { max: 80, optional: true }), str(req.body.notes, 'Notes', { max: 1000, optional: true }), now()]);
  ping('ops');
  res.json({ ok: true, id });
}));

api.post('/categories', featureGate('ops'), requireRole('lead'), ah(async (req, res) => {
  const id = clientId(req.body.id, 'cat');
  await q(`INSERT INTO loc_categories (id, name, icon) VALUES ($1,$2,$3)`,
    [id, str(req.body.name, 'Name', { max: 60 }), str(req.body.icon, 'Icon', { max: 30, optional: true }) || 'admin']);
  ping('ops');
  res.json({ ok: true, id });
}));

api.patch('/categories/:id', featureGate('ops'), requireRole('lead'), ah(async (req, res) => {
  const c = await one(`SELECT * FROM loc_categories WHERE id = $1`, [req.params.id]);
  if (!c) boom(404, 'Category not found');
  await q(`UPDATE loc_categories SET name = $1, icon = $2 WHERE id = $3`,
    [str(req.body.name, 'Name', { max: 60, optional: true }) || c.name,
      str(req.body.icon, 'Icon', { max: 30, optional: true }) || c.icon, c.id]);
  ping('ops');
  res.json({ ok: true });
}));

api.delete('/categories/:id', featureGate('ops'), requireRole('lead'), ah(async (req, res) => {
  await q(`UPDATE locations SET category_id = NULL WHERE category_id = $1`, [req.params.id]);
  await q(`DELETE FROM loc_categories WHERE id = $1`, [req.params.id]);
  ping('ops');
  res.json({ ok: true });
}));

api.post('/statuses', featureGate('ops'), requireRole('lead'), ah(async (req, res) => {
  const id = clientId(req.body.id, 'st');
  const maxOrd = (await one(`SELECT max(ord) AS mx FROM statuses`))?.mx ?? 0;
  await q(`INSERT INTO statuses (id, name, color, kind, ord) VALUES ($1,$2,$3,$4,$5)`,
    [id, str(req.body.name, 'Name', { max: 50 }), str(req.body.color, 'Color', { max: 20, optional: true }) || 'stone',
      oneOf(req.body.kind, 'Kind', ['open', 'active', 'blocked', 'done'], { optional: true }) || 'open', Number(maxOrd) + 1]);
  ping('ops');
  res.json({ ok: true, id });
}));

api.patch('/statuses/:id', featureGate('ops'), requireRole('lead'), ah(async (req, res) => {
  const s = await one(`SELECT * FROM statuses WHERE id = $1`, [req.params.id]);
  if (!s) boom(404, 'Status not found');
  await q(`UPDATE statuses SET name = $1, color = $2, kind = $3, ord = $4 WHERE id = $5`,
    [str(req.body.name, 'Name', { max: 50, optional: true }) || s.name,
      str(req.body.color, 'Color', { max: 20, optional: true }) || s.color,
      oneOf(req.body.kind, 'Kind', ['open', 'active', 'blocked', 'done'], { optional: true }) || s.kind,
      'ord' in req.body ? int(req.body.ord, 'Order', { min: 0, max: 999 }) : s.ord, s.id]);
  ping('ops');
  res.json({ ok: true });
}));

api.delete('/statuses/:id', featureGate('ops'), requireRole('lead'), ah(async (req, res) => {
  const all = await q(`SELECT * FROM statuses ORDER BY ord`);
  if (all.length <= 1) boom(400, 'Keep at least one status');
  const fallback = all.find((s) => s.id !== req.params.id);
  await q(`UPDATE tasks SET status_id = $1 WHERE status_id = $2`, [fallback.id, req.params.id]);
  await q(`DELETE FROM statuses WHERE id = $1`, [req.params.id]);
  ping('ops');
  res.json({ ok: true });
}));

api.patch('/locations/:id', featureGate('ops'), requireRole('lead'), ah(async (req, res) => {
  const l = await one(`SELECT * FROM locations WHERE id = $1`, [req.params.id]);
  if (!l) boom(404, 'Location not found');
  await q(`UPDATE locations SET name = $1, category_id = $2, zone = $3, notes = $4 WHERE id = $5`,
    [str(req.body.name, 'Name', { max: 120, optional: true }) || l.name,
      'categoryId' in req.body ? (req.body.categoryId || null) : l.category_id,
      'zone' in req.body ? str(req.body.zone, 'Zone', { max: 80, optional: true }) : l.zone,
      'notes' in req.body ? str(req.body.notes, 'Notes', { max: 1000, optional: true }) : l.notes, l.id]);
  ping('ops');
  res.json({ ok: true });
}));

api.delete('/locations/:id', featureGate('ops'), requireRole('lead'), ah(async (req, res) => {
  await q(`UPDATE tasks SET location_id = NULL WHERE location_id = $1`, [req.params.id]);
  await q(`DELETE FROM locations WHERE id = $1`, [req.params.id]);
  ping('ops');
  res.json({ ok: true });
}));

// ═══ COMMUNITY ════════════════════════════════════════════════════════════════
api.post('/posts', featureGate('community'), ah(async (req, res) => {
  const kind = oneOf(req.body.kind, 'Kind', ['announcement', 'prayer', 'praise']);
  if (kind === 'announcement' && rank(req.user.role) < 2) boom(403, 'Announcements are for directors');
  const id = uid('p');
  await q(`INSERT INTO posts (id, kind, author_id, anonymous, title, body, reactions_json, comments_json, pinned, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,'{}','[]',false,$7)`,
    [id, kind, req.user.id, kind !== 'announcement' && !!req.body.anonymous,
      str(req.body.title, 'Title', { max: 160, optional: true }), str(req.body.body, 'Post', { max: 4000 }), now()]);
  if (kind === 'announcement') {
    const users = await q(`SELECT id FROM users WHERE active = true AND id != $1`, [req.user.id]);
    for (const u of users) await notify(u.id, 'community', `📣 ${req.body.title || 'New announcement'}`, '/community');
  }
  ping('community');
  res.json({ ok: true, id });
}));

api.post('/posts/:id/react', ah(async (req, res) => {
  const p = await one(`SELECT * FROM posts WHERE id = $1`, [req.params.id]);
  if (!p) boom(404, 'Post not found');
  const emoji = oneOf(req.body.emoji, 'Reaction', ['🙏', '❤️', '🎉', '🔥', '👏']);
  const reactions = pj(p.reactions_json, {});
  const set = new Set(reactions[emoji] || []);
  set.has(req.user.id) ? set.delete(req.user.id) : set.add(req.user.id);
  reactions[emoji] = [...set];
  if (!reactions[emoji].length) delete reactions[emoji];
  await q(`UPDATE posts SET reactions_json = $1 WHERE id = $2`, [j(reactions), p.id]);
  ping('community');
  res.json({ ok: true });
}));

api.post('/posts/:id/comments', ah(async (req, res) => {
  const p = await one(`SELECT * FROM posts WHERE id = $1`, [req.params.id]);
  if (!p) boom(404, 'Post not found');
  const comments = pj(p.comments_json, []);
  comments.push({ id: uid('c'), authorId: req.user.id, text: str(req.body.text, 'Comment', { max: 1000 }), at: now() });
  await q(`UPDATE posts SET comments_json = $1 WHERE id = $2`, [j(comments), p.id]);
  if (p.author_id !== req.user.id) await notify(p.author_id, 'community', `${req.user.name} commented on your post`, '/community');
  ping('community');
  res.json({ ok: true });
}));

api.delete('/posts/:id', ah(async (req, res) => {
  const p = await one(`SELECT * FROM posts WHERE id = $1`, [req.params.id]);
  if (!p) boom(404, 'Post not found');
  if (p.author_id !== req.user.id && req.user.role !== 'admin') boom(403, 'Not your post');
  await q(`DELETE FROM posts WHERE id = $1`, [p.id]);
  ping('community');
  res.json({ ok: true });
}));

api.patch('/posts/:id/pin', requireRole('director'), ah(async (req, res) => {
  await q(`UPDATE posts SET pinned = NOT pinned WHERE id = $1`, [req.params.id]);
  ping('community');
  res.json({ ok: true });
}));

api.post('/events', featureGate('community'), requireRole('director'), ah(async (req, res) => {
  const id = uid('ev');
  await q(`INSERT INTO events (id, title, date, end_date, location, emoji, descr, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [id, str(req.body.title, 'Title', { max: 160 }), str(req.body.date, 'Date'), null,
      str(req.body.location, 'Location', { max: 120, optional: true }), str(req.body.emoji, 'Emoji', { max: 8, optional: true }) || '📅',
      str(req.body.descr, 'Details', { max: 1000, optional: true }), now()]);
  ping('community');
  res.json({ ok: true, id });
}));

api.delete('/events/:id', requireRole('director'), ah(async (req, res) => {
  await q(`DELETE FROM events WHERE id = $1`, [req.params.id]);
  ping('community');
  res.json({ ok: true });
}));

// ═══ NOTIFICATIONS ════════════════════════════════════════════════════════════
api.post('/notifications/read', ah(async (req, res) => {
  if (req.body.all) await q(`UPDATE notifications SET read = true WHERE user_id = $1`, [req.user.id]);
  else if (Array.isArray(req.body.ids) && req.body.ids.length) {
    await q(`UPDATE notifications SET read = true WHERE user_id = $1 AND id = ANY($2)`, [req.user.id, req.body.ids]);
  }
  res.json({ ok: true });
}));

// ═══ INSIGHTS ═════════════════════════════════════════════════════════════════
api.get('/insights', requireRole('lead'), featureGate('insights'), ah(async (req, res) => {
  res.json(await insightsFor(req.user, String(req.query.scope || 'team'), req.query.dept ? String(req.query.dept) : null));
}));

// ═══ ADMIN ════════════════════════════════════════════════════════════════════
api.put('/admin/features', requireRole('admin'), ah(async (req, res) => {
  const key = str(req.body.key, 'Feature');
  const org = await one(`SELECT features_json FROM org WHERE id = 'org'`);
  const features = pj(org.features_json, {});
  if (!(key in features)) boom(404, 'Unknown feature');
  features[key] = !!req.body.on;
  await q(`UPDATE org SET features_json = $1, updated_at = $2 WHERE id = 'org'`, [j(features), now()]);
  await audit(req.user.id, `feature.${req.body.on ? 'enabled' : 'disabled'}`, key);
  ping('org');
  res.json({ ok: true, features });
}));

api.put('/admin/org', requireRole('admin'), ah(async (req, res) => {
  const org = await one(`SELECT * FROM org WHERE id = 'org'`);
  const name = str(req.body.name, 'Name', { max: 80, optional: true }) || org.name;
  const tagline = 'tagline' in req.body ? str(req.body.tagline, 'Tagline', { max: 200, optional: true }) : org.tagline;
  const accent = oneOf(req.body.accent, 'Accent', ['pine', 'lake', 'ember', 'plum'], { optional: true }) || org.accent;
  const values = Array.isArray(req.body.values)
    ? j(req.body.values.slice(0, 10).map((v) => ({ id: v.id || uid('v'), emoji: str(v.emoji, 'Emoji', { max: 8, optional: true }) || '⭐', name: str(v.name, 'Value name', { max: 50 }), desc: str(v.desc, 'Value description', { max: 200, optional: true }) || '' })))
    : org.values_json;
  const departments = Array.isArray(req.body.departments)
    ? j(req.body.departments.slice(0, 24).map((d) => str(d, 'Department', { max: 60 })))
    : org.departments_json;
  await q(`UPDATE org SET name = $1, tagline = $2, accent = $3, values_json = $4, departments_json = $5, updated_at = $6 WHERE id = 'org'`,
    [name, tagline, accent, values, departments, now()]);
  await audit(req.user.id, 'org.updated', 'Organization settings changed');
  ping('org');
  res.json({ ok: true });
}));

api.post('/admin/users', requireRole('admin'), ah(async (req, res) => {
  const email = str(req.body.email, 'Email', { max: 200 }).toLowerCase();
  if (await one(`SELECT id FROM users WHERE lower(email) = $1`, [email])) boom(400, 'That email already exists');
  const id = uid('u');
  const password = str(req.body.password, 'Password', { min: 8, max: 200 });
  const COLORS = ['#1E5B45', '#C75B26', '#357490', '#B28426', '#7D5BA6', '#B2402E', '#5B8A3C', '#2F6F6A', '#8A5A3B', '#5A6B9C'];
  await q(`INSERT INTO users (id, name, email, pass, role, title, dept, manager_id, color, start_date, active, onboarded, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,false,$11)`,
    [id, str(req.body.name, 'Name', { max: 120 }), email, hashPassword(password),
      oneOf(req.body.role, 'Role', ['staff', 'lead', 'director', 'admin'], { optional: true }) || 'staff',
      str(req.body.title, 'Title', { max: 120, optional: true }), str(req.body.dept, 'Department', { max: 60, optional: true }),
      req.body.managerId || null, COLORS[Math.floor(Math.random() * COLORS.length)], now().slice(0, 10), now()]);
  await audit(req.user.id, 'user.created', `${req.body.name} <${email}>`);
  ping('users');
  res.json({ ok: true, id });
}));

api.patch('/admin/users/:id', requireRole('admin'), ah(async (req, res) => {
  const u = await one(`SELECT * FROM users WHERE id = $1`, [req.params.id]);
  if (!u) boom(404, 'Person not found');
  const sets = []; const vals = [];
  const set = (col, v) => { sets.push(`${col} = $${sets.length + 1}`); vals.push(v); };
  if (req.body.role) {
    if (u.id === req.user.id && req.body.role !== 'admin') boom(400, 'You can’t remove your own admin access');
    set('role', oneOf(req.body.role, 'Role', ['staff', 'lead', 'director', 'admin']));
  }
  if (req.body.name) set('name', str(req.body.name, 'Name', { max: 120 }));
  if ('title' in req.body) set('title', str(req.body.title, 'Title', { max: 120, optional: true }));
  if ('dept' in req.body) set('dept', str(req.body.dept, 'Department', { max: 60, optional: true }));
  if ('managerId' in req.body) {
    if (req.body.managerId === u.id) boom(400, 'Someone can’t manage themselves');
    set('manager_id', req.body.managerId || null);
  }
  if (typeof req.body.active === 'boolean') {
    if (u.id === req.user.id && !req.body.active) boom(400, 'You can’t deactivate yourself');
    set('active', req.body.active);
    if (!req.body.active) await q(`DELETE FROM sessions WHERE user_id = $1`, [u.id]);
  }
  if (!sets.length) boom(400, 'Nothing to update');
  vals.push(u.id);
  await q(`UPDATE users SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
  await audit(req.user.id, 'user.updated', `${u.name}: ${Object.keys(req.body).join(', ')}`);
  ping('users');
  res.json({ ok: true });
}));

api.post('/admin/users/:id/reset-password', requireRole('admin'), ah(async (req, res) => {
  const u = await one(`SELECT * FROM users WHERE id = $1`, [req.params.id]);
  if (!u) boom(404, 'Person not found');
  const temp = 'woods-' + newToken().slice(0, 8);
  await q(`UPDATE users SET pass = $1 WHERE id = $2`, [hashPassword(temp), u.id]);
  await q(`DELETE FROM sessions WHERE user_id = $1`, [u.id]);
  await audit(req.user.id, 'user.password_reset', u.name);
  res.json({ ok: true, password: temp });
}));

api.get('/admin/audit', requireRole('admin'), ah(async (_req, res) => {
  const rows = await q(`SELECT * FROM audit ORDER BY created_at DESC LIMIT 200`);
  res.json({ entries: rows.map((a) => ({ id: a.id, byId: a.by_id, action: a.action, detail: a.detail, createdAt: a.created_at })) });
}));

api.get('/admin/export', requireRole('admin'), ah(async (req, res) => {
  const tables = ['org','users','meetings','meeting_points','meeting_notes','goals','goal_checkins','feedback','kudos',
    'surveys','survey_responses','pulse_responses','review_cycles','assessments','courses','enrollments','posts','events',
    'notifications','audit','loc_categories','locations','statuses','tasks'];
  const dump = { exportedAt: now(), by: req.user.email, tables: {} };
  for (const t of tables) {
    const rows = await q(`SELECT * FROM ${t}`);
    dump.tables[t] = t === 'users' ? rows.map(({ pass, ...rest }) => rest) : rows;
  }
  await audit(req.user.id, 'workspace.exported', `${tables.length} tables`);
  res.setHeader('Content-Disposition', 'attachment; filename="portage-export.json"');
  res.json(dump);
}));

api.post('/admin/reset-demo', requireRole('admin'), ah(async (req, res) => {
  await wipe();
  await seed();
  await audit(req.user.id, 'workspace.reset', 'Demo data restored');
  ping('org');
  res.json({ ok: true });
}));
