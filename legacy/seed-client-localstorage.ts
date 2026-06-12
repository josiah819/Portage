import { addDays, format, subDays, subHours } from 'date-fns'
import type { Category, Loc, Person, Status, Task } from '@/types'
import { uid } from './utils'

/** Default workflow — editable in Settings. */
export function defaultStatuses(): Status[] {
  return [
    { id: uid(), name: 'To Do', color: 'stone', kind: 'open' },
    { id: uid(), name: 'In Progress', color: 'lake', kind: 'active' },
    { id: uid(), name: 'Blocked', color: 'ember', kind: 'blocked' },
    { id: uid(), name: 'Done', color: 'pine', kind: 'done' },
  ]
}

export function defaultCategories(): Category[] {
  return [
    { id: uid(), name: 'Lodging', icon: 'bed' },
    { id: uid(), name: 'Dining', icon: 'dining' },
    { id: uid(), name: 'Activity', icon: 'activity' },
    { id: uid(), name: 'Waterfront', icon: 'waterfront' },
    { id: uid(), name: 'Grounds', icon: 'grounds' },
    { id: uid(), name: 'Admin', icon: 'admin' },
    { id: uid(), name: 'Maintenance', icon: 'maintenance' },
  ]
}

const d = (offset: number) => format(addDays(new Date(), offset), 'yyyy-MM-dd')
const ts = (hoursAgo: number) => subHours(new Date(), hoursAgo).toISOString()
const dayAgo = (n: number) => subDays(new Date(), n).toISOString()

export interface SampleBundle {
  statuses: Status[]
  categories: Category[]
  people: Person[]
  locations: Loc[]
  tasks: Task[]
}

export function buildSample(): SampleBundle {
  const statuses = defaultStatuses()
  const [todo, doing, blocked, done] = statuses
  const categories = defaultCategories()
  const cat = (name: string) => categories.find((c) => c.name === name)!.id

  const people: Person[] = [
    { id: uid(), name: 'Hannah MacLean', role: 'Facilities Manager', color: '#1E5B45' },
    { id: uid(), name: 'Marcus Trottier', role: 'Grounds Crew Lead', color: '#C75B26' },
    { id: uid(), name: 'Priya Shah', role: 'Guest Services', color: '#357490' },
    { id: uid(), name: 'Jake Larkin', role: 'Waterfront Director', color: '#B28426' },
    { id: uid(), name: 'Sofia Cardoso', role: 'Housekeeping Lead', color: '#7D5BA6' },
    { id: uid(), name: 'Dre Whitfield', role: 'Maintenance Tech', color: '#B2402E' },
  ]
  const [hannah, marcus, priya, jake, sofia, dre] = people.map((p) => p.id)

  const mkLoc = (name: string, category: string, zone: string, notes?: string): Loc => ({
    id: uid(), name, categoryId: cat(category), zone, notes, createdAt: dayAgo(40),
  })

  const locations: Loc[] = [
    mkLoc('Main Lodge', 'Lodging', 'Centre Camp', 'Reception, staff offices and guest lounge.'),
    mkLoc('Pinecrest Cabins', 'Lodging', 'North Point', 'Cabins 1–12, sleeps 8 each.'),
    mkLoc('Maple Lodge', 'Lodging', 'The Hill'),
    mkLoc('Dining Hall', 'Dining', 'Centre Camp', 'Seats 600. Kitchen access from the south dock door.'),
    mkLoc('Hilltop Chapel', 'Activity', 'The Hill'),
    mkLoc('Welcome Centre', 'Admin', 'Gatehouse'),
    mkLoc('Rec Centre & Gym', 'Activity', 'Centre Camp'),
    mkLoc('Pool House', 'Activity', 'Centre Camp', 'Chemical room code with duty manager.'),
    mkLoc('Marina & Boathouse', 'Waterfront', 'Waterfront', 'Fuel dock closes at 6pm.'),
    mkLoc('Surf Shack', 'Waterfront', 'Waterfront'),
    mkLoc('High Ropes Course', 'Activity', 'South Trail', 'Annual inspection every May.'),
    mkLoc('Climbing Tower', 'Activity', 'South Trail'),
    mkLoc('Sports Fields', 'Grounds', 'North Point'),
    mkLoc('Skate Park', 'Activity', 'North Point'),
    mkLoc('Health Centre', 'Admin', 'Centre Camp'),
    mkLoc('Maintenance Shop', 'Maintenance', 'Back Forty', 'Parts cage inventory on the whiteboard.'),
    mkLoc('Staff Village', 'Lodging', 'Back Forty'),
    mkLoc('Amphitheatre', 'Activity', 'Waterfront'),
  ]
  const L = (name: string) => locations.find((l) => l.name === name)!.id

  let orderSeq = 0
  const mk = (
    title: string,
    opts: Partial<Task> & { status?: Status; loc?: string; people?: string[] } = {},
  ): Task => {
    const status = opts.status ?? todo
    const created = opts.createdAt ?? dayAgo(3 + Math.floor(Math.random() * 18))
    return {
      id: uid(),
      title,
      notes: opts.notes,
      statusId: status.id,
      priority: opts.priority ?? 1,
      locationId: opts.loc,
      assigneeIds: opts.people ?? [],
      due: opts.due,
      tags: opts.tags ?? [],
      checklist: opts.checklist ?? [],
      activity: opts.activity ?? [{ ts: created, text: 'Created' }],
      order: (orderSeq += 1000),
      createdAt: created,
      updatedAt: opts.updatedAt ?? created,
      completedAt: opts.completedAt,
    }
  }
  const check = (text: string, doneFlag = false) => ({ id: uid(), text, done: doneFlag })

  const tasks: Task[] = [
    mk('Replace rotted boards on the fuel dock', {
      status: doing, loc: L('Marina & Boathouse'), people: [dre, jake], priority: 2, due: d(-2),
      tags: ['dock', 'safety'],
      notes: 'Lumber arrived Tuesday — staged behind the boathouse. Close the fuel dock while decking is up.',
      checklist: [check('Pull old boards', true), check('Sister the two cracked joists', true), check('Lay new decking'), check('Re-mount fuel line clips')],
      activity: [{ ts: dayAgo(6), text: 'Created' }, { ts: ts(30), text: 'Moved to In Progress' }],
    }),
    mk('Annual high ropes inspection — book Adventureworks', {
      status: blocked, loc: L('High Ropes Course'), people: [hannah], priority: 3, due: d(-5),
      tags: ['safety', 'inspection'],
      notes: 'Waiting on inspector availability. Course stays closed until signed off.',
      activity: [{ ts: dayAgo(12), text: 'Created' }, { ts: dayAgo(4), text: 'Moved to Blocked' }],
    }),
    mk('Pool opening — balance chemistry & log readings', {
      status: doing, loc: L('Pool House'), people: [dre], priority: 2, due: d(0),
      tags: ['seasonal', 'safety'],
      checklist: [check('Shock treatment', true), check('Backwash filter', true), check('Chlorine + pH in range'), check('Post readings at Health Centre')],
      activity: [{ ts: dayAgo(2), text: 'Created' }, { ts: ts(5), text: 'Checklist updated' }],
    }),
    mk('Fix gym divider curtain motor', {
      loc: L('Rec Centre & Gym'), people: [dre], priority: 1, due: d(3), tags: ['electrical'],
      notes: 'Motor hums but won’t wind. Probably the limit switch again.',
    }),
    mk('Deep clean cabins 7–12 before June intake', {
      status: doing, loc: L('Pinecrest Cabins'), people: [sofia], priority: 2, due: d(1),
      tags: ['guest-ready', 'housekeeping'],
      checklist: [check('Cabin 7', true), check('Cabin 8', true), check('Cabin 9', true), check('Cabin 10'), check('Cabin 11'), check('Cabin 12')],
    }),
    mk('Stage 400 chairs for opening chapel', {
      loc: L('Hilltop Chapel'), people: [marcus, priya], priority: 1, due: d(2), tags: ['events', 'setup'],
    }),
    mk('Order chlorine pucks & test strips', {
      loc: L('Pool House'), people: [hannah], priority: 2, due: d(-1), tags: ['order', 'seasonal'],
      notes: 'Pinchin quote was 15% cheaper than last year — reorder through them.',
    }),
    mk('Re-string volleyball nets, check post anchors', {
      loc: L('Sports Fields'), people: [marcus], priority: 0, due: d(6), tags: ['seasonal'],
    }),
    mk('Patch drywall in Welcome Centre hallway', {
      loc: L('Welcome Centre'), people: [dre], priority: 0, due: d(9), tags: ['paint'],
    }),
    mk('Service ski boat engines (both Malibus)', {
      status: blocked, loc: L('Marina & Boathouse'), people: [jake], priority: 2, due: d(4),
      tags: ['waterfront', 'engine'],
      notes: 'Parts on backorder at Muskoka Marine — ETA Friday.',
      activity: [{ ts: dayAgo(8), text: 'Created' }, { ts: dayAgo(1), text: 'Moved to Blocked' }],
    }),
    mk('Walk septic field, flag soft spots', {
      loc: L('Staff Village'), people: [marcus], priority: 1, due: d(5), tags: ['grounds', 'inspection'],
    }),
    mk('Replace burned-out stage lights (3x PAR)', {
      loc: L('Amphitheatre'), people: [dre], priority: 1, due: d(8), tags: ['electrical', 'events'],
    }),
    mk('Calibrate walk-in fridge & freezer thermometers', {
      loc: L('Dining Hall'), people: [sofia], priority: 2, due: d(1), tags: ['kitchen', 'safety'],
    }),
    mk('Hang season banners on the gatehouse', {
      loc: L('Welcome Centre'), people: [priya], priority: 0, due: d(12), tags: ['events'],
    }),
    mk('Re-grade gravel on the North Point road washout', {
      status: doing, loc: L('Sports Fields'), people: [marcus], priority: 2, due: d(2), tags: ['grounds'],
      notes: 'Borrow the compactor from the shop. Culvert needs clearing first.',
    }),
    mk('Inventory lifejackets & cull sun-bleached ones', {
      loc: L('Surf Shack'), people: [jake], priority: 1, due: d(7), tags: ['waterfront', 'safety'],
      checklist: [check('Youth S/M'), check('Youth L'), check('Adult'), check('Order replacements')],
    }),
    mk('Repaint climbing tower base poles', {
      loc: L('Climbing Tower'), people: [marcus], priority: 0, tags: ['paint'],
    }),
    mk('Defrost & scrub Health Centre med fridge', {
      loc: L('Health Centre'), people: [sofia], priority: 1, due: d(4), tags: ['housekeeping'],
    }),
    mk('Test fire panel & log with Muskoka Alarm', {
      loc: L('Main Lodge'), people: [hannah], priority: 3, due: d(0), tags: ['safety', 'inspection'],
      notes: 'Monthly test. Call the monitoring line before triggering.',
    }),
    mk('Build new parts shelving in the shop', {
      loc: L('Maintenance Shop'), people: [dre], priority: 0, tags: ['shop'],
      checklist: [check('Tear out old shelf', true), check('Frame uprights'), check('Deck + label bins')],
    }),
    // Done pile — recent wins so the dashboard feels alive
    mk('Turn on water to Pinecrest cabins & flush lines', {
      status: done, loc: L('Pinecrest Cabins'), people: [dre], priority: 2, tags: ['seasonal', 'plumbing'],
      completedAt: dayAgo(2), updatedAt: dayAgo(2),
      activity: [{ ts: dayAgo(9), text: 'Created' }, { ts: dayAgo(2), text: 'Completed' }],
    }),
    mk('Install dock ladders at swim area', {
      status: done, loc: L('Marina & Boathouse'), people: [jake, marcus], priority: 1, tags: ['dock', 'seasonal'],
      completedAt: dayAgo(1), updatedAt: dayAgo(1),
      activity: [{ ts: dayAgo(7), text: 'Created' }, { ts: dayAgo(1), text: 'Completed' }],
    }),
    mk('Spring HVAC filter swap — Main Lodge & Dining Hall', {
      status: done, loc: L('Main Lodge'), people: [dre], priority: 1, tags: ['HVAC'],
      completedAt: dayAgo(4), updatedAt: dayAgo(4),
      activity: [{ ts: dayAgo(15), text: 'Created' }, { ts: dayAgo(4), text: 'Completed' }],
    }),
    mk('Line the soccer pitch & set nets', {
      status: done, loc: L('Sports Fields'), people: [marcus], priority: 0, tags: ['seasonal'],
      completedAt: dayAgo(3), updatedAt: dayAgo(3),
      activity: [{ ts: dayAgo(10), text: 'Created' }, { ts: dayAgo(3), text: 'Completed' }],
    }),
    mk('Pressure-wash Dining Hall entry & ramps', {
      status: done, loc: L('Dining Hall'), people: [sofia], priority: 0, tags: ['housekeeping'],
      completedAt: dayAgo(6), updatedAt: dayAgo(6),
      activity: [{ ts: dayAgo(13), text: 'Created' }, { ts: dayAgo(6), text: 'Completed' }],
    }),
    mk('Mount new trail signage on South Trail', {
      status: done, loc: L('High Ropes Course'), people: [marcus], priority: 1, tags: ['grounds'],
      completedAt: dayAgo(8), updatedAt: dayAgo(8),
      activity: [{ ts: dayAgo(20), text: 'Created' }, { ts: dayAgo(8), text: 'Completed' }],
    }),
  ]

  return { statuses, categories, people, locations, tasks }
}

/** Pasteable demo sheet for the import wizard's "try a sample" button. */
export const SAMPLE_SHEET = `Task\tLocation\tAssigned To\tStatus\tPriority\tDue Date\tNotes
Replace cracked window pane\tMain Lodge\tDre Whitfield\tIn Progress\tHigh\t6/15/2026\tGlass on order from Bracebridge
Stock first aid kits\tHealth Centre\tPriya Shah\tTo Do\tMedium\t6/14/2026\t
Grease zip line trolleys\tHigh Ropes Course\tHannah MacLean\tDone\tHigh\t6/2/2026\tSigned off by inspector
Repair mini-golf hole 7\tRec Centre & Gym\tMarcus Trottier\tTo Do\tLow\t\tAstroturf patch in shop
Flush water heaters\tStaff Village\tDre Whitfield\tBlocked\tMedium\t6/18/2026\tWaiting on anode rods
Paint canoe rack\tMarina & Boathouse\tJake Larkin\tTo Do\tLow\t6/22/2026\t
Wasp nest removal\tAmphitheatre\tMarcus Trottier\tIn Progress\tUrgent\t6/12/2026\tNorth light pole`
