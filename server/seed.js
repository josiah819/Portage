// Demo seed — a living, realistic Muskoka Woods workspace.
// Runs only when the users table is empty (or on admin "reset demo data").
// Every name and all content here is fictional.
import { q, one, j } from './db.js';
import { uid, now, daysFromNow, weekKey, weeksAgoKey, hashPassword, mulberry32 } from './util.js';

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'woods2026';

const iso = (d) => d.toISOString();
const dAgo = (n, h = 10) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h, 0, 0, 0); return iso(d); };
const dFwd = (n, h = 10) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return iso(d); };
const dateOnly = (n) => dFwd(n).slice(0, 10);

async function ins(table, row) {
  const keys = Object.keys(row);
  const cols = keys.join(', ');
  const ph = keys.map((_, i) => `$${i + 1}`).join(', ');
  await q(`INSERT INTO ${table} (${cols}) VALUES (${ph})`, keys.map((k) => row[k]));
}

export async function isSeeded() {
  const r = await one(`SELECT count(*) AS n FROM users`);
  return Number(r?.n || 0) > 0;
}

export async function wipe() {
  const tables = ['org','users','sessions','meetings','meeting_points','meeting_notes','goals','goal_checkins',
    'feedback','kudos','surveys','survey_responses','pulse_responses','review_cycles','assessments','courses',
    'enrollments','posts','events','notifications','audit','loc_categories','locations','statuses','tasks'];
  for (const t of tables) await q(`DELETE FROM ${t}`);
}

export async function seed() {
  const rng = mulberry32(20260611);
  const pass = hashPassword(DEMO_PASSWORD);
  const created = dAgo(120);

  // ── Org ────────────────────────────────────────────────────────────────────
  const VALUES = [
    { id: 'v_allin',    emoji: '🪵', name: 'All-In',            desc: 'Wholehearted effort, every day, in every season.' },
    { id: 'v_serve',    emoji: '🤝', name: 'Serve First',        desc: 'A servant heart for guests, campers and each other.' },
    { id: 'v_together', emoji: '🛶', name: 'Better Together',    desc: 'We paddle in sync — no one carries the canoe alone.' },
    { id: 'v_excel',    emoji: '⭐', name: 'Pursue Excellence',  desc: 'Craftsmanship in the details others never see.' },
    { id: 'v_joy',      emoji: '🔥', name: 'Lead with Joy',      desc: 'Bring warmth. Light fires, not fuses.' },
  ];
  const DEPARTMENTS = ['Senior Leadership','People & Culture','Programs','Operations','Guest Services','Food Services','Marketing','Finance','Leadership Studio'];
  const FEATURES = { meetings: true, goals: true, feedback: true, recognition: true, surveys: true, reviews: true, learning: true, tasks: true, ops: true, insights: true, community: true };

  await ins('org', {
    id: 'org', name: 'Muskoka Woods', tagline: 'People, growth and momentum — carried from someday to done.',
    accent: 'pine', values_json: j(VALUES), departments_json: j(DEPARTMENTS), features_json: j(FEATURES), updated_at: now(),
  });

  // ── People ──────────────────────────────────────────────────────────────────
  // [id, name, title, dept, role, managerKey, color, startYearsAgo, birthday(MM-DD), disc, ennea, strengths, style, funFact]
  const ROSTER = [
    ['elliot','Elliot Hale','Chief Executive Officer','Senior Leadership','director',null,'#1E5B45',14,'03-22','D — Driver','8 — The Challenger',['Vision','Courage','Storytelling'],'Big-picture first; bring him problems with options.','Once portaged 11 km on a dare. Still mentions it.'],
    ['avery','Avery Brooks','Director of People & Culture','People & Culture','admin','elliot','#7D5BA6',9,'07-09','I/S — Encourager','2 — The Helper',['Empathy','Developer','Connectedness'],'Processes out loud; loves a whiteboard.','Keeps a kindness jar on her desk. It is always full.'],
    ['dana','Dana Calloway','Executive Director of Programs','Programs','director','elliot','#357490',11,'01-30','D/I — Mobilizer','3 — The Achiever',['Activator','Focus','Communication'],'Decisive in the morning, reflective after 3pm.','Has a name for every canoe in the fleet.'],
    ['rob','Rob Sutherland','Director of Operations & Property','Operations','director','elliot','#8A5A3B',16,'10-12','C/D — Engineer','5 — The Investigator',['Deliberative','Analytical','Restorative'],'Wants the data before the meeting, not in it.','Can identify any tree on property blindfolded. Allegedly.'],
    ['helen','Helen Raman','Director of Finance','Finance','director','elliot','#5A6B9C',7,'05-04','C — Analyst','1 — The Reformer',['Discipline','Prudence','Clarity'],'Email over meetings; numbers over adjectives.','Runs the lake trail at 6am, every season.'],
    ['isabel','Isabel Marchetti','Director of Hospitality','Guest Services','director','elliot','#B2402E',10,'12-18','I — Host','7 — The Enthusiast',['Positivity','Woo','Arranger'],'Walks the floor daily; catch her moving, not sitting.','Makes legendary espresso in the staff lounge.'],
    ['caleb','Caleb Fontaine','Director of Marketing & Communications','Marketing','director','elliot','#C75B26',6,'08-27','I/C — Storyteller','4 — The Individualist',['Ideation','Strategic','Significance'],'Pitch him the story, then the spreadsheet.','Drone pilot. The fall photos? All him.'],
    ['jordan','Jordan Mills','Director of Leadership Studio','Leadership Studio','director','elliot','#2F6F6A',8,'04-15','S/I — Mentor','9 — The Peacemaker',['Individualization','Developer','Harmony'],'Asks twice as many questions as he answers.','Has read the same leadership book 14 times. On purpose.'],
    ['tessa','Tessa Nguyen','Program Manager — Summer Camp','Programs','lead','dana','#B28426',5,'06-02','D/I — Captain','3 — The Achiever',['Achiever','Arranger','Maximizer'],'Lives by the run-sheet; flag risks early.','Color-codes everything. Including snacks.'],
    ['jake','Jake Larkin','Waterfront Director','Programs','lead','dana','#357490',7,'07-21','I/S — Coach','7 — The Enthusiast',['Adaptability','Positivity','Includer'],'Best conversations happen on the dock.','Once taught a CEO to wakeboard in one afternoon.'],
    ['hannah','Hannah MacLean','Facilities Manager','Operations','lead','rob','#1E5B45',12,'02-11','D/C — Builder','1 — The Reformer',['Responsibility','Restorative','Command'],'Radio first, email later. Hates surprises.','Her toolbox is alphabetized. Do not reorganize it.'],
    ['grace','Grace Adeyemi','Guest Experience Manager','Guest Services','lead','isabel','#7D5BA6',4,'09-08','I — Welcomer','2 — The Helper',['Empathy','Communication','Positivity'],'Front-of-house instincts; debrief with her after every group.','Remembers every repeat guest by name. Every one.'],
    ['mateo','Mateo Silva','Head Chef','Food Services','lead','isabel','#B2402E',9,'11-03','D — Chef de Brigade','8 — The Challenger',['Command','Focus','Significance'],'Direct in the kitchen, soft over coffee.','His chili recipe is in a safe. A literal safe.'],
    ['noah','Noah Bergstrom','IT & Systems Specialist','Operations','admin','rob','#5B8A3C',3,'05-29','C — Systems Mind','5 — The Investigator',['Learner','Analytical','Input'],'Async by default; tickets beat taps on the shoulder.','Built the camp wifi map as a heat-map poster.'],
    ['marcust','Marcus Trottier','Grounds Crew Lead','Operations','staff','hannah','#C75B26',8,'03-05','S/D — Steady Hand','6 — The Loyalist',['Consistency','Harmony','Deliberative'],'Walks the property at dawn; join him to really talk.','Predicts rain better than three weather apps.'],
    ['dre','Dre Whitfield','Maintenance Technician','Operations','staff','hannah','#B2402E',5,'08-14','S/C — Fixer','9 — The Peacemaker',['Restorative','Adaptability','Humility'],'Show, don’t tell — bring him to the broken thing.','Fixed the gym divider with a paperclip once. True story.'],
    ['sofia','Sofia Cardoso','Housekeeping Lead','Guest Services','staff','grace','#7D5BA6',6,'01-19','S — Caretaker','2 — The Helper',['Responsibility','Consistency','Empathy'],'Quiet excellence; notices everything.','Folds towels into loons for VIP cabins.'],
    ['priya','Priya Shah','Guest Services Coordinator','Guest Services','staff','grace','#357490',2,'10-25','I/S — Concierge','6 — The Loyalist',['Communication','Includer','Arranger'],'Thrives on a busy front desk; protect her deep-work mornings.','Speaks four languages. Learning a fifth at lunch.'],
    ['ruby','Ruby Thompson','Registrar','Guest Services','staff','grace','#B28426',4,'06-17','C/S — Organizer','1 — The Reformer',['Discipline','Focus','Deliberative'],'Inbox-zero person; she will find the missing form.','Has never lost a registration. Knock on wood.'],
    ['maren','Maren Klein','People & Culture Generalist','People & Culture','staff','avery','#5A6B9C',3,'04-28','C/I — Bridge','3 — The Achiever',['Achiever','Learner','Communication'],'Loves a checklist with owners and dates.','Bakes for every staff birthday. Every single one.'],
    ['naomi','Naomi Fraser','Wellness & Care Coordinator','People & Culture','staff','avery','#2F6F6A',5,'09-30','S — Shepherd','2 — The Helper',['Empathy','Developer','Connectedness'],'Walking 1:1s only — bring boots.','Keeps a canoe paddle signed by every staff team since 2019.'],
    ['ethan','Ethan Park','Creative Content Producer','Marketing','staff','caleb','#C75B26',2,'12-07','I — Creator','4 — The Individualist',['Ideation','Adaptability','Significance'],'Give him the why; he will find the how.','Edited a summer recap video that made the CFO cry.'],
    ['maya','Maya Castillo','Program Coordinator','Programs','staff','tessa','#B28426',1,'02-23','I/S — Spark','7 — The Enthusiast',['Positivity','Woo','Activator'],'New and hungry — feedback is fuel.','Can start a one-match campfire in the rain.'],
    ['jack','Jack Whitmore','Outdoor Education Instructor','Programs','staff','jake','#5B8A3C',3,'07-04','D/I — Guide','8 — The Challenger',['Courage','Activator','Adaptability'],'Direct feedback, please — he can take it.','Summited Killarney’s Silver Peak with a broken toe.'],
    ['lily','Lily Chen','Sous Chef','Food Services','staff','mateo','#B2402E',2,'05-16','C/S — Precisionist','1 — The Reformer',['Focus','Discipline','Maximizer'],'Mise en place in work and life.','Her pastry table is the warmest spot at the Woods in January.'],
    ['ella','Ella Vance','Staff Accountant','Finance','staff','helen','#5A6B9C',4,'11-21','C — Ledger','6 — The Loyalist',['Prudence','Consistency','Analytical'],'Month-end is sacred; book her after the 5th.','Reconciles for fun. We checked. It’s true.'],
    ['drew','Drew Hendricks','Leadership Studio Coach','Leadership Studio','staff','jordan','#2F6F6A',6,'08-02','I/S — Catalyst','3 — The Achiever',['Developer','Communication','Maximizer'],'Best on stage or in a coaching chair — not in spreadsheets.','Coached a student who now runs a camp in Kenya.'],
  ];

  const U = {}; // key -> id
  for (const r of ROSTER) U[r[0]] = 'u_' + r[0];

  for (const [key, name, title, dept, role, mgr, color, years, bday, disc, ennea, strengths, style, fun] of ROSTER) {
    const start = new Date(); start.setFullYear(start.getFullYear() - years); start.setMonth(3, 14);
    await ins('users', {
      id: U[key], name, email: `${key}@muskokawoods.test`, pass, role, title, dept,
      manager_id: mgr ? U[mgr] : null, color, start_date: iso(start).slice(0, 10),
      birthday: bday, phone: `705-555-0${String(100 + Object.keys(U).indexOf(key)).slice(-3)}`,
      location: 'Rosseau, ON', pronouns: null,
      bio: `${title} at Muskoka Woods.`, fun_fact: fun,
      personality_json: j({ disc, enneagram: ennea, strengths, style }),
      active: true, onboarded: false, created_at: created,
    });
  }

  // ── Ops board: statuses, categories, locations ──────────────────────────────
  const ST = { todo: 'st_todo', doing: 'st_doing', blocked: 'st_blocked', done: 'st_done' };
  await ins('statuses', { id: ST.todo, name: 'To Do', color: 'stone', kind: 'open', ord: 0 });
  await ins('statuses', { id: ST.doing, name: 'In Progress', color: 'lake', kind: 'active', ord: 1 });
  await ins('statuses', { id: ST.blocked, name: 'Blocked', color: 'ember', kind: 'blocked', ord: 2 });
  await ins('statuses', { id: ST.done, name: 'Done', color: 'pine', kind: 'done', ord: 3 });

  const CATS = [['Lodging','bed'],['Dining','dining'],['Activity','activity'],['Waterfront','waterfront'],['Grounds','grounds'],['Admin','admin'],['Maintenance','maintenance']];
  const CAT = {};
  for (const [name, icon] of CATS) { CAT[name] = uid('cat'); await ins('loc_categories', { id: CAT[name], name, icon }); }

  const LOCS = [
    ['Main Lodge','Lodging','Centre Camp','Reception, staff offices and guest lounge.'],
    ['Pinecrest Cabins','Lodging','North Point','Cabins 1–12, sleeps 8 each.'],
    ['Maple Lodge','Lodging','The Hill',null],
    ['Dining Hall','Dining','Centre Camp','Seats 600. Kitchen access from the south dock door.'],
    ['Hilltop Chapel','Activity','The Hill',null],
    ['Welcome Centre','Admin','Gatehouse',null],
    ['Rec Centre & Gym','Activity','Centre Camp',null],
    ['Pool House','Activity','Centre Camp','Chemical room code with duty manager.'],
    ['Marina & Boathouse','Waterfront','Waterfront','Fuel dock closes at 6pm.'],
    ['Surf Shack','Waterfront','Waterfront',null],
    ['High Ropes Course','Activity','South Trail','Annual inspection every May.'],
    ['Climbing Tower','Activity','South Trail',null],
    ['Sports Fields','Grounds','North Point',null],
    ['Skate Park','Activity','North Point',null],
    ['Health Centre','Admin','Centre Camp',null],
    ['Maintenance Shop','Maintenance','Back Forty','Parts cage inventory on the whiteboard.'],
    ['Staff Village','Lodging','Back Forty',null],
    ['Amphitheatre','Activity','Waterfront',null],
  ];
  const LOC = {};
  for (const [name, cat, zone, notes] of LOCS) {
    LOC[name] = uid('loc');
    await ins('locations', { id: LOC[name], name, category_id: CAT[cat], zone, notes, created_at: dAgo(40) });
  }

  // ── Tasks (unified: ops board + personal action items) ─────────────────────
  let ordSeq = 0;
  const ck = (text, done = false) => ({ id: uid('ck'), text, done });
  const addTask = async (title, o = {}) => {
    const id = uid('t');
    const createdAt = o.createdAt || dAgo(3 + Math.floor(rng() * 16));
    await ins('tasks', {
      id, title, notes: o.notes || null, status_id: o.status || ST.todo, priority: o.priority ?? 1,
      location_id: o.loc ? LOC[o.loc] : null, assignees_json: j(o.people || []), due: o.due || null,
      tags_json: j(o.tags || []), checklist_json: j(o.checklist || []),
      activity_json: j(o.activity || [{ ts: createdAt, by: o.people?.[0] || null, text: 'Created' }]),
      ord: (ordSeq += 1000), creator_id: o.creator || U.hannah, source_meeting_id: o.meeting || null,
      personal: !!o.personal, created_at: createdAt, updated_at: o.updatedAt || createdAt,
      completed_at: o.completedAt || null,
    });
    return id;
  };

  await addTask('Replace rotted boards on the fuel dock', {
    status: ST.doing, loc: 'Marina & Boathouse', people: [U.dre, U.jake], priority: 2, due: dateOnly(-2),
    tags: ['dock','safety'], notes: 'Lumber arrived Tuesday — staged behind the boathouse. Close the fuel dock while decking is up.',
    checklist: [ck('Pull old boards', true), ck('Sister the two cracked joists', true), ck('Lay new decking'), ck('Re-mount fuel line clips')],
  });
  await addTask('Annual high ropes inspection — book Adventureworks', {
    status: ST.blocked, loc: 'High Ropes Course', people: [U.hannah], priority: 3, due: dateOnly(-5),
    tags: ['safety','inspection'], notes: 'Waiting on inspector availability. Course stays closed until signed off.',
  });
  await addTask('Pool opening — balance chemistry & log readings', {
    status: ST.doing, loc: 'Pool House', people: [U.dre], priority: 2, due: dateOnly(0), tags: ['seasonal','safety'],
    checklist: [ck('Shock treatment', true), ck('Backwash filter', true), ck('Chlorine + pH in range'), ck('Post readings at Health Centre')],
  });
  await addTask('Fix gym divider curtain motor', { loc: 'Rec Centre & Gym', people: [U.dre], priority: 1, due: dateOnly(3), tags: ['electrical'], notes: 'Motor hums but won’t wind. Probably the limit switch again.' });
  await addTask('Deep clean cabins 7–12 before June intake', {
    status: ST.doing, loc: 'Pinecrest Cabins', people: [U.sofia], priority: 2, due: dateOnly(1), tags: ['guest-ready','housekeeping'],
    checklist: [ck('Cabin 7', true), ck('Cabin 8', true), ck('Cabin 9', true), ck('Cabin 10'), ck('Cabin 11'), ck('Cabin 12')],
  });
  await addTask('Stage 400 chairs for opening chapel', { loc: 'Hilltop Chapel', people: [U.marcust, U.priya], priority: 1, due: dateOnly(2), tags: ['events','setup'] });
  await addTask('Order chlorine pucks & test strips', { loc: 'Pool House', people: [U.hannah], priority: 2, due: dateOnly(-1), tags: ['order','seasonal'], notes: 'Pinchin quote was 15% cheaper than last year — reorder through them.' });
  await addTask('Re-string volleyball nets, check post anchors', { loc: 'Sports Fields', people: [U.marcust], priority: 0, due: dateOnly(6), tags: ['seasonal'] });
  await addTask('Patch drywall in Welcome Centre hallway', { loc: 'Welcome Centre', people: [U.dre], priority: 0, due: dateOnly(9), tags: ['paint'] });
  await addTask('Service ski boat engines (both Malibus)', {
    status: ST.blocked, loc: 'Marina & Boathouse', people: [U.jake], priority: 2, due: dateOnly(4), tags: ['waterfront','engine'],
    notes: 'Parts on backorder at Muskoka Marine — ETA Friday.',
  });
  await addTask('Walk septic field, flag soft spots', { loc: 'Staff Village', people: [U.marcust], priority: 1, due: dateOnly(5), tags: ['grounds','inspection'] });
  await addTask('Replace burned-out stage lights (3x PAR)', { loc: 'Amphitheatre', people: [U.dre], priority: 1, due: dateOnly(8), tags: ['electrical','events'] });
  await addTask('Calibrate walk-in fridge & freezer thermometers', { loc: 'Dining Hall', people: [U.lily], priority: 2, due: dateOnly(1), tags: ['kitchen','safety'] });
  await addTask('Hang season banners on the gatehouse', { loc: 'Welcome Centre', people: [U.priya], priority: 0, due: dateOnly(12), tags: ['events'] });
  await addTask('Re-grade gravel on the North Point road washout', {
    status: ST.doing, loc: 'Sports Fields', people: [U.marcust], priority: 2, due: dateOnly(2), tags: ['grounds'],
    notes: 'Borrow the compactor from the shop. Culvert needs clearing first.',
  });
  await addTask('Inventory lifejackets & cull sun-bleached ones', {
    loc: 'Surf Shack', people: [U.jack], priority: 1, due: dateOnly(7), tags: ['waterfront','safety'],
    checklist: [ck('Youth S/M'), ck('Youth L'), ck('Adult'), ck('Order replacements')],
  });
  await addTask('Repaint climbing tower base poles', { loc: 'Climbing Tower', people: [U.marcust], priority: 0, tags: ['paint'] });
  await addTask('Defrost & scrub Health Centre med fridge', { loc: 'Health Centre', people: [U.sofia], priority: 1, due: dateOnly(4), tags: ['housekeeping'] });
  await addTask('Test fire panel & log with Muskoka Alarm', {
    loc: 'Main Lodge', people: [U.hannah], priority: 3, due: dateOnly(0), tags: ['safety','inspection'],
    notes: 'Monthly test. Call the monitoring line before triggering.',
  });
  await addTask('Build new parts shelving in the shop', {
    loc: 'Maintenance Shop', people: [U.dre], priority: 0, tags: ['shop'],
    checklist: [ck('Tear out old shelf', true), ck('Frame uprights'), ck('Deck + label bins')],
  });
  // Recent wins
  await addTask('Turn on water to Pinecrest cabins & flush lines', { status: ST.done, loc: 'Pinecrest Cabins', people: [U.dre], priority: 2, tags: ['seasonal','plumbing'], completedAt: dAgo(2), updatedAt: dAgo(2) });
  await addTask('Install dock ladders at swim area', { status: ST.done, loc: 'Marina & Boathouse', people: [U.jake, U.marcust], priority: 1, tags: ['dock','seasonal'], completedAt: dAgo(1), updatedAt: dAgo(1) });
  await addTask('Spring HVAC filter swap — Main Lodge & Dining Hall', { status: ST.done, loc: 'Main Lodge', people: [U.dre], priority: 1, tags: ['HVAC'], completedAt: dAgo(4), updatedAt: dAgo(4) });
  await addTask('Line the soccer pitch & set nets', { status: ST.done, loc: 'Sports Fields', people: [U.marcust], priority: 0, tags: ['seasonal'], completedAt: dAgo(3), updatedAt: dAgo(3) });
  await addTask('Pressure-wash Dining Hall entry & ramps', { status: ST.done, loc: 'Dining Hall', people: [U.sofia], priority: 0, tags: ['housekeeping'], completedAt: dAgo(6), updatedAt: dAgo(6) });
  await addTask('Mount new trail signage on South Trail', { status: ST.done, loc: 'High Ropes Course', people: [U.marcust], priority: 1, tags: ['grounds'], completedAt: dAgo(8), updatedAt: dAgo(8) });

  // ── Meetings (1:1s) ─────────────────────────────────────────────────────────
  const TEMPLATE_POINTS = {
    'Weekly Check-in': ['How are you, really?', 'Wins since we last met', 'Top priority this week', 'Anything blocking you?'],
    'Monthly Growth': ['Energy check — what’s filling / draining you?', 'Progress on goals', 'One skill to stretch this month', 'How can I support you better?'],
    'Season Debrief': ['Highlight of the season', 'Hardest moment & what it taught us', 'What we change next season', 'Who should we celebrate?'],
  };

  const addMeeting = async (key, ownerKey, withKey, title, dayOffset, hour, o = {}) => {
    const id = 'm_' + key;
    await ins('meetings', {
      id, owner_id: U[ownerKey], with_id: U[withKey], title, date: dFwd(dayOffset, hour),
      duration: o.duration || 30, recurrence: o.recurrence || 'weekly', template: o.template || 'Weekly Check-in',
      status: o.past ? 'past' : 'upcoming', shared_notes: o.shared || '', summary: o.summary || null,
      ended_at: o.past ? dFwd(dayOffset, hour + 1) : null, created_at: dAgo(20),
    });
    let ord = 0;
    for (const [authorKey, text, done] of o.points || []) {
      await ins('meeting_points', { id: uid('pt'), meeting_id: id, author_id: U[authorKey], text, done: !!done, ord: ord++, created_at: dAgo(2) });
    }
    if (o.notes) for (const [userKey, text] of o.notes) {
      await ins('meeting_notes', { meeting_id: id, user_id: U[userKey], text, updated_at: dAgo(1) });
    }
    return id;
  };

  await addMeeting('av_maren', 'avery', 'maren', 'Avery × Maren — Weekly 1:1', 1, 9, {
    points: [
      ['maren','Summer staff orientation packets — print or digital?'],
      ['avery','Onboarding survey results walkthrough'],
      ['maren','Vacation coverage for the last week of June'],
      ['avery','How are you, really? Busy season check-in'],
    ],
  });
  await addMeeting('av_naomi', 'avery', 'naomi', 'Avery × Naomi — Weekly 1:1', 2, 14, {
    points: [['naomi','Care plan for summer staff homesickness wave'],['avery','Wellness budget — what’s left for Q3'],['naomi','Walking 1:1 route — new trail?']],
  });
  await addMeeting('el_avery', 'elliot', 'avery', 'Elliot × Avery — Leadership 1:1', 3, 11, {
    template: 'Monthly Growth', recurrence: 'biweekly', duration: 45,
    points: [['avery','Engagement survey themes — the three that matter'],['elliot','Succession planning — first draft'],['avery','Director offsite agenda']],
  });
  await addMeeting('ha_dre', 'hannah', 'dre', 'Hannah × Dre — Weekly 1:1', 1, 13, {
    points: [['hannah','Dock decking timeline — fuel dock reopening'],['dre','Parts cage is a mess — proposal: one shelf per building'],['hannah','Pool chemistry sign-off process'],['dre','Course idea: small engines certification']],
  });
  await addMeeting('ha_marcus', 'hannah', 'marcust', 'Hannah × Marcus — Weekly 1:1', 2, 8, {
    points: [['hannah','North Point road washout — compactor schedule'],['marcust','Seasonal crew arrives Monday — orientation plan'],['marcust','Mower deck bearing — replace or rebuild?']],
  });
  await addMeeting('ja_jack', 'jake', 'jack', 'Jake × Jack — Weekly 1:1', 4, 15, {
    points: [['jake','Lifejacket inventory — what are we short?'],['jack','Out-trip route planning for July LIT trips'],['jake','Your instructor certification renewal — booked?']],
  });
  await addMeeting('te_maya', 'tessa', 'maya', 'Tessa × Maya — Weekly 1:1', 1, 16, {
    points: [['tessa','First 90 days — what’s surprised you?'],['maya','Theme night supply orders — budget question'],['tessa','Shadowing schedule for training week']],
  });
  await addMeeting('da_tessa', 'dana', 'tessa', 'Dana × Tessa — Weekly 1:1', 3, 9, {
    points: [['dana','Training week run-sheet review'],['tessa','Program staffing gaps — two spots left'],['dana','Your growth goal — public speaking reps']],
  });
  await addMeeting('gr_sofia', 'grace', 'sofia', 'Grace × Sofia — Weekly 1:1', 5, 10, {
    points: [['grace','Cabin turnover timing between retreat groups'],['sofia','Linen supplier swap — samples arrived']],
  });
  // Past meetings with history
  await addMeeting('ha_dre_past', 'hannah', 'dre', 'Hannah × Dre — Weekly 1:1', -6, 13, {
    past: true, summary: 'Dock repair scoped and scheduled. Dre to price decking; Hannah to close the fuel dock Friday. Talked through summer on-call rotation — Dre takes weeks 1 and 4.',
    points: [['hannah','Summer on-call rotation', true],['dre','Decking options — composite vs cedar', true],['hannah','Pool opening checklist', true]],
    shared: 'Cedar decking chosen (composite gets slick when wet). On-call: Dre weeks 1 & 4, Marcus 2 & 3.',
    notes: [['hannah','Dre seemed energized — the small-engines course idea is worth budgeting. Watch his workload during opening week.']],
  });
  await addMeeting('av_maren_past', 'avery', 'maren', 'Avery × Maren — Weekly 1:1', -7, 9, {
    past: true, summary: 'Orientation plan locked. Maren owns the welcome packets and the buddy-pairing list. Discussed her facilitation goal — she’ll lead the June all-staff icebreaker.',
    points: [['maren','Orientation schedule draft', true],['avery','Buddy program pairings', true],['maren','Facilitation practice — June all-staff', true]],
  });
  await addMeeting('ja_jack_past', 'jake', 'jack', 'Jake × Jack — Weekly 1:1', -8, 15, {
    past: true, summary: 'Waterfront staff training plan set. Jack to draft the swim-test stations. Cert renewal booked for the 19th.',
    points: [['jake','Swim test stations', true],['jack','Cert renewal booking', true]],
  });

  // Personal action items born from those 1:1s
  await addTask('Price cedar decking — two suppliers by Friday', { personal: true, people: [U.dre], creator: U.hannah, due: dateOnly(2), meeting: 'm_ha_dre_past', tags: ['one-on-one'], priority: 2 });
  await addTask('Draft summer on-call rotation calendar', { personal: true, people: [U.hannah], creator: U.hannah, due: dateOnly(3), meeting: 'm_ha_dre_past', tags: ['one-on-one'] });
  await addTask('Send buddy-pairing list to directors', { personal: true, people: [U.maren], creator: U.avery, due: dateOnly(1), meeting: 'm_av_maren_past', tags: ['one-on-one'] });
  await addTask('Draft swim-test stations doc', { personal: true, people: [U.jack], creator: U.jake, due: dateOnly(4), meeting: 'm_ja_jack_past', tags: ['one-on-one'] });
  await addTask('Book Studio guest speaker for July cohort', { personal: true, people: [U.drew], creator: U.jordan, due: dateOnly(6), tags: ['one-on-one'] });
  await addTask('Review engagement survey comments before director offsite', { personal: true, people: [U.avery], creator: U.avery, due: dateOnly(2), priority: 2 });

  // ── Goals ───────────────────────────────────────────────────────────────────
  const addGoal = async (key, o) => {
    const id = 'g_' + key;
    await ins('goals', {
      id, title: o.title, descr: o.descr || null, type: o.type, owner_id: o.owner ? U[o.owner] : null,
      dept: o.dept || null, parent_id: o.parent ? 'g_' + o.parent : null, due: o.due || dateOnly(80),
      status: o.status || 'on', progress: o.progress ?? 0, krs_json: j((o.krs || []).map((t, i) => ({ id: `kr_${key}_${i}`, text: t[0], done: !!t[1] }))),
      archived: false, created_at: dAgo(45),
    });
    for (const c of o.checkins || []) {
      await ins('goal_checkins', { id: uid('gc'), goal_id: id, by_id: U[c.by], progress: c.progress, status: c.status || 'on', comment: c.comment, created_at: dAgo(c.daysAgo ?? 7) });
    }
  };

  await addGoal('org_pipeline', { title: 'Grow the summer staff pipeline by 20%', type: 'org', owner: 'elliot', progress: 65, descr: 'More great people discovering the Woods: applications, referrals and returners.', krs: [['1,200 applications received', true], ['40% returner rate', true], ['Launch staff referral program', false]], checkins: [{ by: 'elliot', progress: 65, comment: 'Applications ahead of last year by 18%. Referral program is the gap.', daysAgo: 9 }] });
  await addGoal('org_studio', { title: 'Launch year-round Leadership Studio cohorts', type: 'org', owner: 'elliot', progress: 40, descr: 'Take the Studio beyond summer — three school-year cohorts.', krs: [['Fall cohort curriculum finalized', true], ['Two school-board partnerships signed', false], ['Winter pilot weekend delivered', false]] });
  await addGoal('org_guest', { title: '95% guest satisfaction across retreat season', type: 'org', owner: 'elliot', progress: 78, status: 'on', krs: [['Post-stay survey response rate > 60%', true], ['Avg rating ≥ 4.75 / 5', false], ['Every issue closed within 48h', true]] });
  await addGoal('t_programs', { title: 'Training week NPS of 70+ from summer staff', type: 'team', owner: 'dana', dept: 'Programs', parent: 'org_pipeline', progress: 55, krs: [['Run-sheet finalized', true], ['All session leads briefed', false], ['Feedback loop each evening', false]] });
  await addGoal('t_ops', { title: 'Open the season with zero red-tag safety items', type: 'team', owner: 'rob', dept: 'Operations', parent: 'org_guest', progress: 70, status: 'on', krs: [['High ropes inspection passed', false], ['Fire panel tests logged', true], ['Waterfront safety audit complete', true]], checkins: [{ by: 'rob', progress: 70, comment: 'Ropes inspection is the long pole — booked for next week (fingers crossed).', daysAgo: 4, status: 'behind' }] });
  await addGoal('t_guest', { title: 'Cut cabin turnover time to under 4 hours', type: 'team', owner: 'isabel', dept: 'Guest Services', parent: 'org_guest', progress: 45, krs: [['New turnover checklist live', true], ['Linen par levels raised', false], ['Two-team flip pilot', false]] });
  await addGoal('t_food', { title: 'Summer menu: 30% local sourcing', type: 'team', owner: 'mateo', dept: 'Food Services', progress: 50, krs: [['Three Muskoka farm partners signed', true], ['Local board posted weekly', false]] });
  await addGoal('t_people', { title: 'Every FT staff has a development plan', type: 'team', owner: 'avery', dept: 'People & Culture', parent: 'org_pipeline', progress: 60, status: 'on', krs: [['Template shipped', true], ['Directors trained', true], ['100% plans drafted', false]], checkins: [{ by: 'avery', progress: 60, comment: '19 of 27 drafted. Chasing the rest before review season.', daysAgo: 6 }] });
  await addGoal('i_dre', { title: 'Earn small-engine repair certification', type: 'individual', owner: 'dre', parent: 't_ops', progress: 30, due: dateOnly(120), krs: [['Course booked at Georgian College', true], ['Two weekend labs done', false], ['Final practical passed', false]], checkins: [{ by: 'dre', progress: 30, comment: 'First lab done — carburetors hold no fear.', daysAgo: 11 }] });
  await addGoal('i_maya', { title: 'Lead two theme nights end-to-end this summer', type: 'individual', owner: 'maya', parent: 't_programs', progress: 20, krs: [['Shadow Tessa on opening night', false], ['Own week-2 theme night', false], ['Own week-5 theme night', false]] });
  await addGoal('i_jack', { title: 'Build the LIT out-trip program for 2027', type: 'individual', owner: 'jack', parent: 't_programs', progress: 45, status: 'on', krs: [['Route options scouted', true], ['Gear list + budget drafted', true], ['Pilot trip this August', false]] });
  await addGoal('i_maren', { title: 'Facilitate three all-staff gatherings with confidence', type: 'individual', owner: 'maren', parent: 't_people', progress: 35, krs: [['June icebreaker', true], ['July town hall segment', false], ['August season send-off', false]] });
  await addGoal('i_ethan', { title: 'Ship the "Life at the Woods" video series (6 episodes)', type: 'individual', owner: 'ethan', progress: 50, status: 'behind', krs: [['Episodes 1–3 published', true], ['Episode 4 cut', false], ['Episodes 5–6 shot', false]], checkins: [{ by: 'ethan', progress: 50, status: 'behind', comment: 'Drone footage delayed by weather — two-week slip.', daysAgo: 3 }] });
  await addGoal('i_grace', { title: 'Launch repeat-guest welcome program', type: 'individual', owner: 'grace', parent: 't_guest', progress: 80, krs: [['Returning-guest list automated', true], ['Welcome cards designed', true], ['Pilot with June retreat groups', false]] });

  // ── Feedback ────────────────────────────────────────────────────────────────
  const addFb = async (o) => ins('feedback', {
    id: uid('fb'), kind: o.kind, requester_id: o.requester ? U[o.requester] : null, responder_id: o.responder ? U[o.responder] : null,
    from_id: o.from ? U[o.from] : null, to_id: o.to ? U[o.to] : null, prompt: o.prompt || null, message: o.message || null,
    fb_type: o.type || null, visibility: o.visibility || 'private', status: o.status || null,
    response: o.response || null, responded_at: o.response ? dAgo(o.respondedDaysAgo ?? 2) : null, created_at: dAgo(o.daysAgo ?? 5),
  });

  await addFb({ kind: 'request', requester: 'avery', responder: 'elliot', prompt: 'What’s one thing I should keep doing, and one thing I should do differently this summer?', status: 'pending', daysAgo: 2 });
  await addFb({ kind: 'request', requester: 'avery', responder: 'maren', prompt: 'What’s one thing I should keep doing, and one thing I should do differently this summer?', status: 'answered', response: 'Keep: the way you open meetings with a real check-in — it sets the tone for the whole department. Differently: delegate the orientation logistics earlier; you carried too much of it alone in May.', daysAgo: 6, respondedDaysAgo: 3 });
  await addFb({ kind: 'request', requester: 'maya', responder: 'tessa', prompt: 'How did my first theme night brief land? Where can I be clearer?', status: 'answered', response: 'Your energy carried the room — people left excited. To be clearer: lead with the run-sheet, then the vision. The crew wanted timings first and inspiration second.', daysAgo: 8, respondedDaysAgo: 5 });
  await addFb({ kind: 'request', requester: 'jack', responder: 'jake', prompt: 'Anything you’d adjust about how I ran the swim-test planning?', status: 'pending', daysAgo: 1 });
  await addFb({ kind: 'request', requester: 'dre', responder: 'hannah', prompt: 'Am I communicating enough when jobs change scope mid-week?', status: 'answered', response: 'You flag scope changes fast — that’s great. The gap is the radio: when you switch buildings, call it in so I’m not guessing where you are. Otherwise, exactly what I need.', daysAgo: 9, respondedDaysAgo: 7 });
  await addFb({ kind: 'given', from: 'tessa', to: 'maya', type: 'praise', message: 'Your supply spreadsheet for theme nights is the best version of that doc we’ve ever had. Three years of chaos, solved in your first month.', visibility: 'private', daysAgo: 4 });
  await addFb({ kind: 'given', from: 'rob', to: 'hannah', type: 'growth', message: 'In Tuesday’s safety review you moved past the ropes-course delay quickly. Next time, hold the silence — let the room feel the risk before we jump to mitigation. Your instincts are right; give them air time.', visibility: 'private', daysAgo: 6 });
  await addFb({ kind: 'given', from: 'jordan', to: 'drew', type: 'praise', message: 'The way you coached that nervous student speaker last cohort — patient, specific, zero ego. That’s the Studio at its best.', visibility: 'manager', daysAgo: 12 });

  // ── Kudos ───────────────────────────────────────────────────────────────────
  const addKudos = async (from, to, value, message, daysAgo, reactions = {}) => ins('kudos', {
    id: uid('k'), from_id: U[from], to_id: U[to], value_id: value, message,
    reactions_json: j(Object.fromEntries(Object.entries(reactions).map(([e, ks]) => [e, ks.map((k2) => U[k2])]))),
    created_at: dAgo(daysAgo, 9 + Math.floor(rng() * 8)),
  });

  await addKudos('hannah', 'dre', 'v_excel', 'Dock decking is ahead of schedule and the joinery is *chef’s kiss*. Guests will never know how bad it was under there — that’s the point.', 1, { '👏': ['rob','jake','marcust'], '🔥': ['avery'] });
  await addKudos('grace', 'sofia', 'v_serve', 'A retreat guest left a note: "the loon towel made my daughter’s weekend." Sofia, you make ordinary rooms feel like welcome.', 2, { '❤️': ['isabel','priya','avery','ruby'] });
  await addKudos('dana', 'tessa', 'v_allin', 'Training week run-sheet v6 (!) is a masterpiece. Every session, every minute, every backup plan. The summer rests on this and it shows.', 3, { '👏': ['elliot','maya','jake'] });
  await addKudos('jake', 'jack', 'v_joy', 'Watched Jack turn a rained-out paddle session into the best knot-tying showdown I’ve ever seen. Kids begged to stay late. In the rain.', 4, { '🔥': ['dana','maya','tessa'], '👏': ['drew'] });
  await addKudos('avery', 'maren', 'v_together', 'Buddy pairings for 140 summer staff, hand-matched, with notes on each. Maren quietly built the backbone of orientation.', 5, { '❤️': ['naomi','elliot'] });
  await addKudos('mateo', 'lily', 'v_excel', 'Lily re-balanced the entire week-one menu around a supplier failure in one afternoon. Nobody noticed. Perfect.', 6, { '👏': ['isabel','sofia'] });
  await addKudos('elliot', 'noah', 'v_serve', 'Wifi went down during the board call. Noah had us live again in four minutes, then stayed late to make sure it never happens again. Quiet hero work.', 7, { '👏': ['helen','caleb','avery'], '🔥': ['rob'] });
  await addKudos('isabel', 'priya', 'v_joy', 'Priya greeted the Korean delegation in Korean this morning. The group leader teared up. THIS is hospitality.', 8, { '❤️': ['grace','ruby','elliot','avery','sofia'] });
  await addKudos('rob', 'marcust', 'v_allin', 'Washout on the North Point road at 6am — Marcus had it passable before the first bus at 8. Rain jacket still dripping in the shop.', 9, { '👏': ['hannah','dre'] });
  await addKudos('caleb', 'ethan', 'v_excel', 'Episode 3 of Life at the Woods hit 40k views and three families booked retreats citing it. Art that works.', 11, { '🔥': ['elliot','dana'] });
  await addKudos('naomi', 'jordan', 'v_serve', 'Jordan spent his lunch walking the trail with a homesick first-year staffer. Didn’t mention it to anyone. (I saw it anyway.)', 12, { '❤️': ['avery','drew'] });
  await addKudos('tessa', 'maya', 'v_allin', 'Maya stayed til 11 prepping craft kits, then showed up at 7 with coffee for the team. Week one energy, sustained.', 13, { '👏': ['dana','jake'] });
  await addKudos('helen', 'ella', 'v_excel', 'Cleanest month-end close in five years. Auditors actually said "this is lovely." Lovely!', 16, { '👏': ['elliot'] });
  await addKudos('drew', 'jake', 'v_together', 'Jake co-taught the Studio leadership lab on zero notice when our speaker cancelled. Waterfront stories + leadership lessons = magic.', 18, { '🔥': ['jordan','maya'] });

  // ── Surveys ─────────────────────────────────────────────────────────────────
  const QUESTIONS = [
    { id: 'q1',  cat: 'Engagement', text: 'I feel energized by my work at the Woods.' },
    { id: 'q2',  cat: 'Engagement', text: 'I would recommend working here to a friend.' },
    { id: 'q3',  cat: 'Leadership', text: 'My leader gives me feedback that helps me grow.' },
    { id: 'q4',  cat: 'Leadership', text: 'I trust the decisions made by senior leadership.' },
    { id: 'q5',  cat: 'Growth', text: 'I have real opportunities to learn and develop here.' },
    { id: 'q6',  cat: 'Growth', text: 'My 1:1s are valuable and happen consistently.' },
    { id: 'q7',  cat: 'Wellbeing', text: 'My workload is sustainable across the season.' },
    { id: 'q8',  cat: 'Wellbeing', text: 'I can disconnect and recharge when I’m off.' },
    { id: 'q9',  cat: 'Mission', text: 'I see how my work shapes young people’s lives.' },
    { id: 'q10', cat: 'Mission', text: 'Our values show up in everyday decisions.' },
    { id: 'q11', cat: 'Team', text: 'I can count on my teammates when it matters.' },
    { id: 'q12', cat: 'Team', text: 'Recognition is given freely and fairly on my team.' },
  ];

  const SPRING = 's_spring26';
  await ins('surveys', { id: SPRING, title: 'Spring 2026 Engagement Survey', descr: 'Twelve quick statements. Anonymous — leaders only ever see aggregates.', status: 'closed', opens_at: dAgo(50), closes_at: dAgo(29), questions_json: j(QUESTIONS), created_at: dAgo(52) });
  const SUMMER = 's_summer26';
  await ins('surveys', { id: SUMMER, title: 'Summer Readiness Pulse Survey', descr: 'Five minutes before the season sweeps us up. Anonymous, as always.', status: 'open', opens_at: dAgo(5), closes_at: dFwd(9), questions_json: j(QUESTIONS), created_at: dAgo(6) });

  // Seeded answers: dept temperament + per-category bias, deterministic
  const deptBase = { 'Senior Leadership': 4.4, 'People & Culture': 4.3, 'Programs': 4.2, 'Operations': 3.7, 'Guest Services': 4.0, 'Food Services': 3.6, 'Marketing': 4.1, 'Finance': 3.9, 'Leadership Studio': 4.4 };
  const catBias = { Engagement: 0.1, Leadership: -0.1, Growth: -0.25, Wellbeing: -0.55, Mission: 0.45, Team: 0.25 };
  const clamp15 = (x) => Math.max(1, Math.min(5, Math.round(x)));

  const allKeys = ROSTER.map((r) => r[0]);
  const springSkip = new Set(['lily','ella']);          // 25/27 responded
  const summerSkip = new Set(['avery','dre','jack','ella','marcust','ethan','priya','lily','drew','helen']); // open survey, 17/27 so far

  for (const [surveyId, skip, drift] of [[SPRING, springSkip, 0], [SUMMER, summerSkip, 0.12]]) {
    for (const k of allKeys) {
      if (skip.has(k)) continue;
      const dept = ROSTER.find((r) => r[0] === k)[3];
      const answers = {};
      for (const qq of QUESTIONS) {
        answers[qq.id] = clamp15(deptBase[dept] + catBias[qq.cat] + drift + (rng() - 0.5) * 1.6);
      }
      const comments = {
        hannah: 'Opening-season workload is heavy every year — more seasonal overlap in May would change everything.',
        maya: 'Best first months of any job I’ve had. More shadowing time would help new staff.',
        mateo: 'Kitchen needs one more FT body before we burn people out. Otherwise — proud of this place.',
        jordan: 'The Studio expansion is the most exciting thing in years. Let’s resource it properly.',
      };
      await ins('survey_responses', { id: uid('sr'), survey_id: surveyId, user_id: U[k], answers_json: j(answers), comment: comments[k] && surveyId === SUMMER ? comments[k] : null, created_at: surveyId === SPRING ? dAgo(35) : dAgo(2) });
    }
  }

  // ── Pulse (10 weeks of history; current week partial) ──────────────────────
  const moodBase = { 'Senior Leadership': 4.1, 'People & Culture': 4.2, 'Programs': 4.2, 'Operations': 3.5, 'Guest Services': 3.9, 'Food Services': 3.5, 'Marketing': 4.0, 'Finance': 3.8, 'Leadership Studio': 4.3 };
  for (let w = 10; w >= 1; w--) {
    const week = weeksAgoKey(w);
    const trend = (10 - w) * 0.04; // gently rising into summer
    for (const k of allKeys) {
      if (rng() < 0.18) continue; // ~82% weekly participation
      const dept = ROSTER.find((r) => r[0] === k)[3];
      const mood = clamp15(moodBase[dept] + trend + (rng() - 0.5) * 1.5);
      const enps = Math.max(0, Math.min(10, Math.round(6.6 + trend * 4 + (rng() - 0.35) * 3.4)));
      await ins('pulse_responses', { id: uid('pr'), week, user_id: U[k], mood, enps, comment: null, created_at: week + 'T12:00:00.000Z' });
    }
  }
  const thisWeek = weekKey();
  const pulseDone = ['elliot','dana','tessa','grace','sofia','noah','ruby','maren','naomi','jordan','mateo','lily','caleb'];
  for (const k of pulseDone) {
    const dept = ROSTER.find((r) => r[0] === k)[3];
    await ins('pulse_responses', { id: uid('pr'), week: thisWeek, user_id: U[k], mood: clamp15(moodBase[dept] + 0.4 + (rng() - 0.5) * 1.2), enps: Math.max(0, Math.min(10, Math.round(7.4 + (rng() - 0.35) * 3))), comment: k === 'mateo' ? 'Ready for the season. Kitchen crew is gelling.' : null, created_at: now() });
  }

  // ── Reviews ─────────────────────────────────────────────────────────────────
  const COMPETENCIES = ['Mission & Values', 'Craft & Quality', 'Communication', 'Care for People', 'Ownership & Initiative', 'Growth Mindset'];
  const WINTER = 'rc_winter26';
  const SUMMER_RC = 'rc_summer26';
  await ins('review_cycles', { id: WINTER, name: 'Winter 2026 Check-in', status: 'closed', due: dAgo(95).slice(0, 10), competencies_json: j(COMPETENCIES), created_at: dAgo(150) });
  await ins('review_cycles', { id: SUMMER_RC, name: 'Summer 2026 Growth Conversations', status: 'active', due: dateOnly(19), competencies_json: j(COMPETENCIES), created_at: dAgo(10) });

  const addAssessment = async (cycle, subject, author, type, o = {}) => ins('assessments', {
    id: uid('as'), cycle_id: cycle, subject_id: U[subject], author_id: U[author], a_type: type,
    ratings_json: j(o.ratings || {}), wins: o.wins || '', growth: o.growth || '', next_goals: o.next || '',
    status: o.submitted ? 'submitted' : 'draft', submitted_at: o.submitted ? dAgo(o.daysAgo ?? 3) : null, updated_at: dAgo(o.daysAgo ?? 3),
  });
  const R = (a, b, c, d, e, f) => Object.fromEntries(COMPETENCIES.map((k, i) => [k, [a, b, c, d, e, f][i]]));

  // Winter (closed) — Jack has both sides for the compare view
  await addAssessment(WINTER, 'jack', 'jack', 'self', { submitted: true, daysAgo: 100, ratings: R(5, 4, 3, 4, 5, 4), wins: 'Built the winter out-trip pilot from nothing; kept every trip safe and on budget.', growth: 'I rush briefings when I’m excited. Slowing down my comms would make the crew better.', next: 'Design the 2027 LIT out-trip program and present it to Programs leadership.' });
  await addAssessment(WINTER, 'jack', 'jake', 'manager', { submitted: true, daysAgo: 98, ratings: R(5, 4, 3, 5, 5, 4), wins: 'Jack’s out-trip pilot was the bravest program bet of the winter — and it landed. Campers and parents raved.', growth: 'Briefings and handoffs: when Jack moves fast, details fall to whoever’s nearest. A written run-sheet habit would close the gap.', next: 'Own the LIT out-trip build with a real budget; co-teach one Studio session per cohort.' });
  await addAssessment(WINTER, 'maren', 'maren', 'self', { submitted: true, daysAgo: 101, ratings: R(5, 4, 4, 5, 4, 5), wins: 'Onboarding redesign shipped; new-hire satisfaction up.', growth: 'Public speaking still scares me — I avoid the mic.', next: 'Facilitate three all-staff moments this year.' });
  await addAssessment(WINTER, 'maren', 'avery', 'manager', { submitted: true, daysAgo: 97, ratings: R(5, 5, 4, 5, 4, 5), wins: 'Maren’s onboarding work is the quiet engine of our retention numbers.', growth: 'She underestimates herself in rooms with directors. The work earns her a louder voice.', next: 'Facilitation reps + shadow Avery in two leadership meetings per quarter.' });

  // Summer (active) — mixed progress for a lively cycle screen
  await addAssessment(SUMMER_RC, 'dre', 'dre', 'self', { submitted: true, daysAgo: 2, ratings: R(4, 5, 3, 4, 4, 4), wins: 'Dock rebuild ahead of schedule; pool opened clean on first inspection.', growth: 'Radio discipline when switching buildings. Also want to get certified on small engines.', next: 'Small-engine certification; mentor one seasonal maintenance hire.' });
  await addAssessment(SUMMER_RC, 'maya', 'maya', 'self', { submitted: true, daysAgo: 1, ratings: R(5, 3, 4, 4, 4, 5), wins: 'Theme-night supply system; survived (loved) my first May rush.', growth: 'I say yes to everything — prioritization when weeks stack up.', next: 'Lead two theme nights end-to-end; learn the budget side of programs.' });
  await addAssessment(SUMMER_RC, 'tessa', 'dana', 'manager', { submitted: false, daysAgo: 1, ratings: R(5, 5, 4, 4, 5, 4), wins: 'Training week machine. The run-sheet alone is a masterclass.', growth: '', next: '' });

  // ── Learning ────────────────────────────────────────────────────────────────
  const addCourse = async (id, title, descr, emoji, category, minutes, required, modules) => ins('courses', {
    id, title, descr, emoji, category, minutes, required,
    modules_json: j(modules.map(([t, c], i) => ({ id: `${id}_m${i}`, title: t, content: c }))), created_at: dAgo(60),
  });

  await addCourse('c_safeguard', 'Safeguarding & Duty of Care', 'Required for all full-time staff. Our promise to every camper, guest and teammate.', '🛡️', 'Required', 50, true, [
    ['Why this matters', 'Every family that drives up the hill is handing us what they love most. Duty of care is not a policy binder — it is the posture of noticing: who is alone, who is struggling, what feels off.\n\nThis module sets the standard: if you see something, you own it until the right person has it.\n\n**Try this:** on your next walk through camp, count the things you’d flag. Then flag them.'],
    ['Recognizing concerns', 'Concerns rarely announce themselves. Watch for changes: a camper who stops eating with their cabin, a guest lingering where they shouldn’t, a teammate who has gone quiet.\n\nYour job is never to investigate — it is to notice, record and report. Write what you saw, not what you concluded.\n\n**Try this:** practice writing one observation in neutral language. Facts first.'],
    ['Reporting pathways', 'Every report goes to the Duty Manager or directly to People & Culture — in person or by phone, never just a text that can be missed. There is no such thing as a report that is "too small."\n\nYou will never be penalized for raising a concern in good faith. Silence is the only wrong move.\n\n**Try this:** find the duty phone number right now and save it. Yes, now.'],
    ['Digital boundaries', 'Staff never contact campers privately on personal channels — all communication lives on official platforms. Photos follow the consent list, every time.\n\nIf a camper or guest reaches out to you personally, screenshot, do not reply, and hand it to your leader the same day.\n\n**Try this:** audit your own socials for camp content. Anything without consent comes down.'],
    ['Scenario practice', 'Walk through four real-shaped scenarios with your leader: the lingering visitor, the gift from a parent, the camper who confides, the teammate who jokes past the line.\n\nFor each: what do you notice, who do you tell, what do you write down?\n\n**Try this:** book 20 minutes in your next 1:1 to run these together.'],
  ]);
  await addCourse('c_leading', 'Leading at the Woods 101', 'For new and aspiring leaders: how leadership actually works here.', '🌲', 'Leadership', 45, false, [
    ['Leadership is hospitality', 'At the Woods, leading people and hosting people are the same skill: you prepare the ground, you pay attention, you serve first. Titles open doors; warmth keeps them open.\n\n**Try this:** start your next team huddle with one genuine question and actually wait for the answer.'],
    ['The weekly rhythm', 'Great leaders here run a rhythm: a real 1:1 every week, a team huddle every morning of season, a debrief every Friday. Rhythm beats heroics — it is how nothing and no one gets dropped.\n\n**Try this:** look at your calendar. If your people aren’t on it weekly, fix that today.'],
    ['Feedback without fear', 'Feedback at the Woods is specific, kind and fast. "Great job" is a greeting, not feedback. Name the behaviour, name the impact, say what is next.\n\n**Try this:** give one piece of specific praise today using behaviour + impact.'],
    ['Delegation that develops', 'Delegate outcomes, not chores — and match the stretch to the person. The question is never "who is free?" but "who would grow?"\n\n**Try this:** find one thing on your plate this week that someone else should own. Hand it over with context, not instructions.'],
  ]);
  await addCourse('c_difficult', 'Hard Conversations by the Campfire', 'Saying the true thing while keeping the relationship.', '🔥', 'Communication', 40, false, [
    ['Why we avoid it', 'We avoid hard conversations to protect comfort, and we lose trust to buy it. Naming a problem early is an act of respect — letting it fester is not kindness, it is cowardice with good manners.\n\n**Try this:** write down the conversation you have been avoiding. Just the first sentence of it.'],
    ['Open with the headline', 'Do not bury the message under pleasantries. One warm sentence of care, then the headline: "I want to talk about Tuesday’s shift handover, because it created a safety gap."\n\n**Try this:** draft your headline in 25 words or fewer. If it takes more, you have two conversations.'],
    ['Listen like a guide', 'After the headline, the other person gets the floor. Your job is the guide’s job: keep the path visible, do not carry their pack. Summarize what you heard before you respond.\n\n**Try this:** in your next disagreement, summarize the other side until they say "yes, exactly." Then reply.'],
    ['Land the agreement', 'A hard conversation without a clear next step is just shared discomfort. End with: what changes, who does it, when do we check back.\n\n**Try this:** close your next tough conversation by booking the follow-up on the spot.'],
  ]);
  await addCourse('c_coaching', 'Coaching Conversations', 'Ask more, tell less — the Studio method for growing people.', '🧭', 'Leadership', 35, false, [
    ['The coaching stance', 'Coaching assumes the other person has the answer and your questions can find it. Advice creates dependence; questions create capability.\n\n**Try this:** next time someone brings you a problem, ask "what have you considered?" before offering anything.'],
    ['Questions that open', 'Closed questions confirm; open questions discover. "What does success look like?" "What is the real challenge here for you?" "What would you do if you owned this completely?"\n\n**Try this:** keep three open questions on a sticky note for your next 1:1.'],
    ['Silence is a tool', 'The best coaching moment is usually three seconds after the silence gets uncomfortable. Count to five in your head. Let them fill the space — that is where the thinking happens.\n\n**Try this:** in one conversation today, wait five full seconds after asking a question.'],
    ['Commitments that stick', 'End every coaching conversation with their words, not yours: "So what will you do?" Written down, with a date, revisited next time. Accountability is part of the care.\n\n**Try this:** start your next 1:1 by revisiting last week’s commitment. Gently. Always.'],
  ]);
  await addCourse('c_hospitality', 'Hospitality Heart', 'Guest experience for every role — yes, including yours.', '🤝', 'Guest Experience', 30, false, [
    ['Everyone is front-of-house', 'Guests cannot tell departments apart, and they should not have to. The maintenance tech who waves, the cook who remembers an allergy, the accountant who gives directions — all of it is the experience.\n\n**Try this:** next time you cross the property, greet every guest you pass. Count the smiles back.'],
    ['The 10-foot rule', 'Within ten feet: eye contact, a smile, a greeting. Within ten seconds of a question: ownership. "I’ll find out" beats "not my department" every single time.\n\n**Try this:** own one stray guest question this week all the way to the answer.'],
    ['Recover like you mean it', 'Things go wrong — the magic is in the recovery. Acknowledge fast, fix generously, follow up personally. A problem solved well builds more loyalty than no problem at all.\n\n**Try this:** when the next thing breaks, write the follow-up note yourself instead of delegating it.'],
  ]);
  await addCourse('c_storytelling', 'Storytelling for Impact', 'Make your updates, asks and reports land — campfire rules.', '🎙️', 'Communication', 25, false, [
    ['Start with the spark', 'Every campfire story starts with a spark, not a syllabus. Your updates should too: lead with the moment, the number or the tension — then explain.\n\n**Try this:** rewrite the first line of your last email update as a single vivid sentence.'],
    ['One story, one point', 'A story that makes three points makes none. Choose the single thing you want remembered and cut everything that does not serve it.\n\n**Try this:** take a recent update and delete a third of it. Notice nothing important left.'],
    ['End with the ask', 'Stories move people; asks direct the movement. End with exactly what you need: a decision, a budget, a yes. Make the next step impossible to miss.\n\n**Try this:** add a one-line "what I need from you" to your next report.'],
  ]);

  // Enrollments — required course rolled out to everyone, mixed progress
  const courseMods = { c_safeguard: 5, c_leading: 4, c_difficult: 4, c_coaching: 4, c_hospitality: 3, c_storytelling: 3 };
  const modIds = (cid, n) => Array.from({ length: n }, (_, i) => `${cid}_m${i}`);
  for (const k of allKeys) {
    const total = courseMods.c_safeguard;
    const doneCount = rng() < 0.45 ? total : Math.floor(rng() * total);
    await ins('enrollments', {
      id: uid('en'), user_id: U[k], course_id: 'c_safeguard', progress_json: j(modIds('c_safeguard', total).slice(0, doneCount)),
      assigned_by: U.avery, completed_at: doneCount === total ? dAgo(5 + Math.floor(rng() * 20)) : null, created_at: dAgo(40),
    });
  }
  const extraEnrollments = [
    ['maya','c_leading',2],['maren','c_storytelling',3],['jack','c_coaching',1],['dre','c_hospitality',3],
    ['tessa','c_difficult',4],['grace','c_hospitality',3],['drew','c_coaching',4],['hannah','c_difficult',2],
    ['priya','c_storytelling',1],['ethan','c_storytelling',2],['sofia','c_hospitality',2],['noah','c_leading',1],
  ];
  for (const [k, cid, doneCount] of extraEnrollments) {
    const total = courseMods[cid];
    await ins('enrollments', {
      id: uid('en'), user_id: U[k], course_id: cid, progress_json: j(modIds(cid, total).slice(0, doneCount)),
      assigned_by: doneCount === 0 ? null : U[ROSTER.find((r) => r[0] === k)[5] || 'avery'],
      completed_at: doneCount === total ? dAgo(3 + Math.floor(rng() * 15)) : null, created_at: dAgo(25),
    });
  }

  // ── Community ───────────────────────────────────────────────────────────────
  const addPost = async (kind, author, body, daysAgo, o = {}) => ins('posts', {
    id: uid('p'), kind, author_id: U[author], anonymous: !!o.anon, title: o.title || null, body,
    reactions_json: j(Object.fromEntries(Object.entries(o.reactions || {}).map(([e, ks]) => [e, ks.map((k2) => U[k2])]))),
    comments_json: j((o.comments || []).map(([by, text, ago]) => ({ id: uid('c'), authorId: U[by], text, at: dAgo(ago ?? daysAgo - 1, 15) }))),
    pinned: !!o.pinned, created_at: dAgo(daysAgo, 8 + Math.floor(rng() * 9)),
  });

  await addPost('announcement', 'avery', 'Summer staff arrive Monday, June 22! 🎉 Welcome-crew signup sheet is outside the staff lounge — we need 12 people for move-in day. First-years remember their welcome forever. Be part of it.', 1, { title: 'Summer staff arrive June 22', pinned: true, reactions: { '🎉': ['maya','tessa','grace','jake','maren','priya'], '❤️': ['naomi'] }, comments: [['maya','Signed up for the morning shift! Bringing the bell. 🔔', 0],['jake','Waterfront crew will do the dock tour at 2pm.', 0]] });
  await addPost('announcement', 'rob', 'The new dock at Cedar Point is OPEN. 🛶 Huge thanks to Dre, Jake and the crew — cedar decking, wider ramp, and yes, the diving board passed inspection. Fuel dock reopens Thursday.', 3, { title: 'Cedar Point dock is open', reactions: { '🎉': ['elliot','dana','hannah','jack','grace'], '🔥': ['dre','jake'] } });
  await addPost('praise', 'grace', '10 years ago this week, Sofia folded her first loon towel at the Woods. A decade of making people feel expected and welcome. Stop by housekeeping and embarrass her with applause. 🎂', 2, { reactions: { '❤️': ['isabel','priya','ruby','avery','naomi','maren','elliot'], '🎉': ['sofia'] }, comments: [['sofia','You are all ridiculous and I love you. ❤️', 1],['isabel','A decade of excellence. Espresso’s on me all week, Sofia.', 1]] });
  await addPost('prayer', 'naomi', 'My dad goes in for heart surgery Thursday morning. He’s in good hands but it’s a big one. Would love your prayers for him — and for my mum in the waiting room. 🙏', 1, { reactions: { '🙏': ['avery','jordan','maren','grace','elliot','sofia','dre','jake','helen','drew'] }, comments: [['jordan','Praying Thursday morning, Naomi. The Studio crew has your back — take the day.', 0],['avery','Calendar’s cleared for you Thursday. We’ve got everything here. 🙏', 0]] });
  await addPost('prayer', 'jack', 'One of last summer’s LIT campers is going through a rough season at home. Can’t share details, but the Woods family knows how to pray for a kid who needs steady ground. 🙏', 4, { anon: false, reactions: { '🙏': ['jake','naomi','jordan','drew','maya','tessa','avery'] } });
  await addPost('praise', 'mateo', 'The kitchen crew plated 412 dinners for the leadership retreat in 38 minutes flat — with two burners down. Lily called the line like a symphony conductor. I have never been prouder of a brigade. 🔥', 5, { reactions: { '🔥': ['lily','isabel','elliot','sofia'], '👏': ['grace','helen','dana'] } });

  const addEvent = async (title, dayOffset, location, emoji, descr) =>
    ins('events', { id: uid('ev'), title, date: dFwd(dayOffset, 17), end_date: null, location, emoji, descr, created_at: dAgo(15) });
  await addEvent('All-Staff BBQ & Bonfire', 8, 'Waterfront Point', '🔥', 'Burgers at 5:30, bonfire at dusk. Bring a camp chair and your best (worst) campfire song.');
  await addEvent('Summer Staff Training Week', 11, 'All Camp', '🎒', '140 summer staff, five days, one mission. FT staff session assignments are posted in Programs.');
  await addEvent('Canada Day on the Point', 20, 'Marina & Amphitheatre', '🇨🇦', 'Community open day — regatta at 2, concert at 7, fireworks over the lake at 10.');
  await addEvent('Leadership Studio Open House', 27, 'Hilltop Chapel', '🧭', 'Parents, partners and school boards tour the new year-round Studio. All hands welcome.');
  await addEvent('Directors’ Offsite', 15, 'Maple Lodge', '🗺️', 'Season-readiness review and 2027 first-pass planning. Directors only, 9am–4pm.');

  // ── Notifications (a lived-in inbox for the demo personas) ──────────────────
  const addNotif = async (userKey, icon, text, route, daysAgo, read = false) => ins('notifications', {
    id: uid('n'), user_id: U[userKey], icon, text, route, read, created_at: dAgo(daysAgo, 9 + Math.floor(rng() * 9)),
  });
  await addNotif('avery', 'kudos', 'Maren received kudos from you — 3 people reacted', '/recognition', 4, true);
  await addNotif('avery', 'feedback', 'Maren answered your feedback request', '/feedback', 3);
  await addNotif('avery', 'review', 'Summer Growth Conversations: your self-assessment is waiting', '/reviews', 2);
  await addNotif('avery', 'meeting', 'Elliot moved your 1:1 to Thursday 11:00', '/meetings', 1);
  await addNotif('avery', 'survey', 'Summer Readiness Survey closes in 9 days — 17 of 27 in', '/surveys', 1);
  await addNotif('hannah', 'task', 'Fire panel test is due today', '/tasks', 0);
  await addNotif('hannah', 'kudos', 'Rob sent Marcus kudos on your team', '/recognition', 9, true);
  await addNotif('hannah', 'review', 'Dre submitted his self-assessment', '/reviews', 2);
  await addNotif('dre', 'kudos', 'Hannah sent you kudos: "Dock decking is ahead of schedule…" 🔥', '/recognition', 1);
  await addNotif('dre', 'meeting', 'Your 1:1 with Hannah is tomorrow at 1:00', '/meetings', 0);
  await addNotif('dre', 'learning', 'Safeguarding & Duty of Care: 2 modules left', '/learning', 3);
  await addNotif('elliot', 'feedback', 'Avery asked you for feedback', '/feedback', 2);
  await addNotif('elliot', 'goal', 'Ops goal "zero red-tag items" marked behind', '/goals', 4);
  await addNotif('jake', 'feedback', 'Jack asked you for feedback', '/feedback', 1);
  await addNotif('maya', 'kudos', 'Tessa sent you kudos: "Week one energy, sustained." 👏', '/recognition', 13, true);
  await addNotif('maya', 'review', 'Your self-assessment was submitted — nice work', '/reviews', 1, true);

  // ── Audit trail starter ─────────────────────────────────────────────────────
  await ins('audit', { id: uid('aud'), by_id: U.noah, action: 'workspace.seeded', detail: 'Demo workspace created', created_at: now() });

  console.log('[seed] demo workspace ready — 27 staff, password: ' + DEMO_PASSWORD);
}
