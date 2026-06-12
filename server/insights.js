// Insights — all aggregation happens server-side so individual survey and pulse
// answers never leave the database. Slices smaller than MIN_GROUP people return
// no numbers (classic k-anonymity guard).
import { q, one, pj } from './db.js';
import { boom, rank, weekKey, weeksAgoKey, avg, round1, pct } from './util.js';

const MIN_GROUP = 3;
const daysAgoIso = (n) => new Date(Date.now() - n * 86400_000).toISOString();

async function scopeUsers(user, scope, dept) {
  const all = await q(`SELECT id, name, dept, manager_id, role FROM users WHERE active = true`);
  if (scope === 'org') {
    if (rank(user.role) < 2) boom(403, 'Organization insights are for directors');
    return { users: all, label: 'Whole organization' };
  }
  if (scope === 'dept') {
    if (rank(user.role) < 2) boom(403, 'Department insights are for directors');
    const d = dept || user.dept;
    return { users: all.filter((u) => u.dept === d), label: d };
  }
  // team — direct reports (+me for context where harmless)
  const reports = all.filter((u) => u.manager_id === user.id);
  if (!reports.length) boom(400, 'No direct reports yet');
  return { users: reports, label: 'My team', includeNames: true };
}

export async function insightsFor(user, scope, dept) {
  const { users, label, includeNames } = await scopeUsers(user, scope, dept);
  const ids = users.map((u) => u.id);
  const idSet = new Set(ids);
  const allUsers = await q(`SELECT id, name, dept, manager_id FROM users WHERE active = true`);

  // ── Pulse: mood trend + eNPS (last 4 weeks) ────────────────────────────────
  const pulse = (await q(`SELECT week, user_id, mood, enps FROM pulse_responses`)).filter((p) => idSet.has(p.user_id));
  const weeks = [...new Set(pulse.map((p) => p.week))].sort().slice(-12);
  const moodTrend = weeks.map((w) => {
    const rows = pulse.filter((p) => p.week === w);
    return { week: w, avg: rows.length >= MIN_GROUP ? round1(avg(rows.map((r) => r.mood))) : null, n: rows.length };
  });
  const recentWeeks = new Set([weekKey(), weeksAgoKey(1), weeksAgoKey(2), weeksAgoKey(3)]);
  const enpsRows = pulse.filter((p) => recentWeeks.has(p.week) && p.enps != null);
  let enps = null;
  if (enpsRows.length >= MIN_GROUP) {
    const promoters = enpsRows.filter((r) => r.enps >= 9).length;
    const detractors = enpsRows.filter((r) => r.enps <= 6).length;
    enps = {
      score: Math.round(((promoters - detractors) / enpsRows.length) * 100),
      promoters: pct(promoters, enpsRows.length),
      passives: pct(enpsRows.length - promoters - detractors, enpsRows.length),
      detractors: pct(detractors, enpsRows.length),
      n: enpsRows.length,
    };
  }
  const thisWeekRows = pulse.filter((p) => p.week === weekKey());
  const pulseParticipation = pct(thisWeekRows.length, ids.length);
  const lowMoodCount = thisWeekRows.length >= MIN_GROUP ? thisWeekRows.filter((r) => r.mood <= 2).length : null;

  // ── Latest engagement survey ───────────────────────────────────────────────
  const survey = await one(`SELECT * FROM surveys ORDER BY created_at DESC LIMIT 1`);
  let engagement = null;
  if (survey) {
    const questions = pj(survey.questions_json, []);
    const responses = (await q(`SELECT user_id, answers_json FROM survey_responses WHERE survey_id = $1`, [survey.id]))
      .filter((r) => idSet.has(r.user_id));
    if (responses.length >= MIN_GROUP) {
      const cats = [...new Set(questions.map((qq) => qq.cat))];
      const catScores = cats.map((cat) => {
        const qids = questions.filter((qq) => qq.cat === cat).map((qq) => qq.id);
        const vals = responses.flatMap((r) => qids.map((qid) => pj(r.answers_json, {})[qid]).filter((v) => v != null));
        return { cat, score: vals.length ? Math.round((avg(vals) / 5) * 100) : null };
      });
      engagement = {
        surveyId: survey.id, surveyTitle: survey.title, status: survey.status,
        overall: Math.round(avg(catScores.filter((c) => c.score != null).map((c) => c.score))),
        categories: catScores,
        participation: pct(responses.length, ids.length),
        n: responses.length,
      };
    } else {
      engagement = { surveyId: survey.id, surveyTitle: survey.title, status: survey.status, tooSmall: true, n: responses.length };
    }
  }

  // ── 1:1 consistency (manager↔report pairs with a meeting in the last 35 days) ─
  const meetings = await q(`SELECT owner_id, with_id, date, status FROM meetings`);
  const cutoff = daysAgoIso(35);
  const horizon = daysAgoIso(-21);
  const pairs = users
    .filter((u) => u.manager_id)
    .map((u) => {
      const has = meetings.some((m) =>
        ((m.owner_id === u.id && m.with_id === u.manager_id) || (m.owner_id === u.manager_id && m.with_id === u.id)) &&
        ((m.status === 'past' && m.date >= cutoff) || (m.status === 'upcoming' && m.date <= horizon)));
      return { userId: u.id, name: u.name, has };
    });
  const oneOnOne = {
    pct: pairs.length ? pct(pairs.filter((p) => p.has).length, pairs.length) : null,
    total: pairs.length,
    missing: includeNames ? pairs.filter((p) => !p.has).map((p) => ({ userId: p.userId, name: p.name })) : undefined,
    missingCount: pairs.filter((p) => !p.has).length,
  };

  // ── Goals ──────────────────────────────────────────────────────────────────
  const goals = (await q(`SELECT * FROM goals WHERE archived = false`)).filter((g) =>
    (g.type === 'org' && scope === 'org') || (g.owner_id && idSet.has(g.owner_id)));
  const goalStats = {
    total: goals.length,
    on: goals.filter((g) => g.status === 'on').length,
    behind: goals.filter((g) => g.status === 'behind').length,
    risk: goals.filter((g) => g.status === 'risk').length,
    done: goals.filter((g) => g.status === 'done').length,
    avgProgress: goals.length ? Math.round(avg(goals.map((g) => g.progress))) : 0,
    atRisk: goals.filter((g) => g.status === 'risk' || g.status === 'behind')
      .map((g) => ({ id: g.id, title: g.title, ownerId: g.owner_id, status: g.status, progress: g.progress })),
  };

  // ── Recognition (last 30 days) ─────────────────────────────────────────────
  const kudos = (await q(`SELECT * FROM kudos WHERE created_at > $1`, [daysAgoIso(30)]));
  const inScope = kudos.filter((k) => idSet.has(k.to_id) || idSet.has(k.from_id));
  const counts = (sel) => {
    const m = new Map();
    for (const k of inScope) {
      const id = sel(k);
      if (idSet.has(id)) m.set(id, (m.get(id) || 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([id, n]) => ({ userId: id, name: allUsers.find((u) => u.id === id)?.name || '—', count: n }));
  };
  const valueCounts = {};
  for (const k of inScope) if (k.value_id) valueCounts[k.value_id] = (valueCounts[k.value_id] || 0) + 1;
  const noKudos = includeNames
    ? users.filter((u) => !kudos.some((k) => k.to_id === u.id)).map((u) => ({ userId: u.id, name: u.name }))
    : undefined;
  const recognition = {
    sent30d: inScope.length, topReceivers: counts((k) => k.to_id), topGivers: counts((k) => k.from_id),
    byValue: valueCounts, noKudos30d: noKudos, noKudosCount: users.filter((u) => !kudos.some((k) => k.to_id === u.id)).length,
  };

  // ── Feedback volume (8 weeks) ──────────────────────────────────────────────
  const fb = (await q(`SELECT created_at, kind, status, requester_id, responder_id, from_id, to_id FROM feedback`))
    .filter((f) => [f.requester_id, f.responder_id, f.from_id, f.to_id].some((x) => x && idSet.has(x)));
  const fbWeeks = Array.from({ length: 8 }, (_, i) => weeksAgoKey(7 - i));
  const feedbackTrend = fbWeeks.map((w) => ({
    week: w,
    count: fb.filter((f) => weekKey(new Date(f.created_at)) === w).length,
  }));

  // ── Learning ───────────────────────────────────────────────────────────────
  const courses = await q(`SELECT id, title, required, modules_json FROM courses`);
  const enrollments = (await q(`SELECT * FROM enrollments`)).filter((e) => idSet.has(e.user_id));
  const required = courses.filter((c) => c.required);
  const learning = {
    enrolled: enrollments.length,
    completed: enrollments.filter((e) => e.completed_at).length,
    requiredCompliance: required.length
      ? pct(ids.filter((id) => required.every((c) => enrollments.some((e) => e.user_id === id && e.course_id === c.id && e.completed_at))).length, ids.length)
      : null,
  };

  return {
    scope, label, headcount: ids.length, minGroup: MIN_GROUP,
    moodTrend, enps, pulseParticipation, lowMoodCount,
    engagement, oneOnOne, goals: goalStats, recognition, feedbackTrend, learning,
    generatedAt: new Date().toISOString(),
  };
}

// Survey deep-dive: per-category and (for directors+) per-department breakdown.
export async function surveyResults(surveyId, user) {
  const survey = await one(`SELECT * FROM surveys WHERE id = $1`, [surveyId]);
  if (!survey) boom(404, 'Survey not found');
  const questions = pj(survey.questions_json, []);
  const responses = await q(`SELECT user_id, answers_json, comment FROM survey_responses WHERE survey_id = $1`, [surveyId]);
  const users = await q(`SELECT id, dept, manager_id FROM users WHERE active = true`);
  const byId = new Map(users.map((u) => [u.id, u]));

  // Scope: leads see their team, directors+ see org
  const isOrgWide = rank(user.role) >= 2;
  const scopeIds = isOrgWide ? new Set(users.map((u) => u.id)) : new Set(users.filter((u) => u.manager_id === user.id).map((u) => u.id));
  const scoped = responses.filter((r) => scopeIds.has(r.user_id));
  if (scoped.length < MIN_GROUP) {
    return { id: survey.id, title: survey.title, status: survey.status, tooSmall: true, n: scoped.length, participation: pct(scoped.length, scopeIds.size) };
  }

  const score = (rows, qids) => {
    const vals = rows.flatMap((r) => qids.map((qid) => pj(r.answers_json, {})[qid]).filter((v) => v != null));
    return vals.length ? Math.round((avg(vals) / 5) * 100) : null;
  };
  const cats = [...new Set(questions.map((qq) => qq.cat))];
  const categories = cats.map((cat) => ({
    cat,
    score: score(scoped, questions.filter((qq) => qq.cat === cat).map((qq) => qq.id)),
    questions: questions.filter((qq) => qq.cat === cat).map((qq) => ({ text: qq.text, score: score(scoped, [qq.id]) })),
  }));

  let byDept = null;
  if (isOrgWide) {
    const depts = [...new Set(users.map((u) => u.dept).filter(Boolean))];
    byDept = depts.map((d) => {
      const rows = scoped.filter((r) => byId.get(r.user_id)?.dept === d);
      const deptSize = users.filter((u) => u.dept === d).length;
      if (rows.length < MIN_GROUP) return { dept: d, tooSmall: true, n: rows.length, size: deptSize };
      return {
        dept: d, n: rows.length, size: deptSize,
        overall: score(rows, questions.map((qq) => qq.id)),
        categories: cats.map((cat) => ({ cat, score: score(rows, questions.filter((qq) => qq.cat === cat).map((qq) => qq.id)) })),
      };
    });
  }

  // Comments: shown only to directors+, shuffled, never attributed
  const comments = isOrgWide
    ? scoped.map((r) => r.comment).filter(Boolean).sort(() => 0.5 - Math.sin(scoped.length))
    : undefined;

  return {
    id: survey.id, title: survey.title, status: survey.status,
    overall: score(scoped, questions.map((qq) => qq.id)),
    categories, byDept, comments,
    participation: pct(scoped.length, scopeIds.size), n: scoped.length, headcount: scopeIds.size,
  };
}
