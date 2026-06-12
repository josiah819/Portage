import type { ImportField, ParsedSheet, Priority, Status, Task } from '@/types'
import { parseDateLoose } from './utils'

// ─── Parsing ──────────────────────────────────────────────────────────────────

/** RFC-ish CSV/TSV parser: quoted fields, escaped quotes, CRLF, custom delimiter. */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  const pushCell = () => { row.push(cell); cell = '' }
  const pushRow = () => { pushCell(); rows.push(row); row = [] }

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++ } else inQuotes = false
      } else cell += ch
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      pushCell()
    } else if (ch === '\n') {
      pushRow()
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++
      pushRow()
    } else {
      cell += ch
    }
  }
  if (cell !== '' || row.length > 0) pushRow()
  // Drop fully-empty trailing rows
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

export function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 8).join('\n')
  const counts: [string, number][] = [
    ['\t', (sample.match(/\t/g) || []).length],
    [',', (sample.match(/,/g) || []).length],
    [';', (sample.match(/;/g) || []).length],
  ]
  counts.sort((a, b) => b[1] - a[1])
  return counts[0][1] > 0 ? counts[0][0] : ','
}

/** Heuristic: does the first row look like headers rather than data? */
export function looksLikeHeader(rows: string[][]): boolean {
  if (rows.length < 2) return true
  const first = rows[0]
  const hasDate = first.some((c) => parseDateLoose(c) !== null && /\d/.test(c))
  if (hasDate) return false
  const wordy = first.filter((c) => c.trim() !== '' && c.length < 40 && !/^\d+$/.test(c.trim()))
  return wordy.length >= Math.max(1, first.length - 1)
}

export function parseSheet(text: string): ParsedSheet {
  const delimiter = detectDelimiter(text)
  const all = parseDelimited(text, delimiter)
  const width = Math.max(0, ...all.map((r) => r.length))
  const rows = all.map((r) => { const c = [...r]; while (c.length < width) c.push(''); return c })
  const hasHeader = looksLikeHeader(rows)
  return {
    rows,
    delimiter,
    hasHeader,
    headers: hasHeader && rows[0] ? rows[0] : Array.from({ length: width }, (_, i) => `Column ${i + 1}`),
  }
}

// ─── Column auto-mapping ──────────────────────────────────────────────────────

const HEADER_HINTS: [ImportField, RegExp][] = [
  ['title', /^(task|item|title|name|to.?do|todo|project|job|work|description of work|what)/i],
  ['location', /(location|building|place|site|room|facility|where|cabin|lodge)/i],
  ['zone', /(zone|region|section|^area$)/i],
  ['status', /(status|state|stage|^progress$)/i],
  ['done', /(^done|complete[d]?$|finished|^✓|^check(ed)?$)/i],
  ['assignee', /(assign|who|owner|person|staff|responsible|lead|crew|by whom)/i],
  ['priority', /(priorit|urgen|importance|severity)/i],
  ['due', /(due|deadline|target|finish by|complete by|^date$|^when$|^eta$)/i],
  ['tags', /(tags?|labels?|^type$)/i],
  ['category', /(category|dept|department)/i],
  ['notes', /(notes?|details?|comments?|remarks|description)/i],
]

const STATUS_WORDS = /^(done|complete|completed|finished|in.?progress|wip|started|working|ongoing|blocked|waiting|on.?hold|stuck|to.?do|todo|not.?started|open|pending|new|backlog|paused)$/i
const PRIORITY_WORDS = /^(low|med|medium|normal|high|urgent|critical|asap|p[0-3])$/i
const BOOL_WORDS = /^(true|false|yes|no|y|n|x|✓|✔|done|1|0)$/i

/** Guess a target field for each column from headers + cell contents. */
export function guessMapping(sheet: ParsedSheet): ImportField[] {
  const { headers, rows, hasHeader } = sheet
  const dataRows = hasHeader ? rows.slice(1) : rows
  const width = headers.length
  const used = new Set<ImportField>()
  const result: ImportField[] = Array(width).fill('skip')

  const claim = (i: number, f: ImportField) => {
    const reusable: ImportField[] = ['tags', 'notes', 'skip']
    if (used.has(f) && !reusable.includes(f)) return false
    result[i] = f
    used.add(f)
    return true
  }

  if (hasHeader) {
    for (let i = 0; i < width; i++) {
      const h = headers[i].trim()
      if (!h) continue
      for (const [field, re] of HEADER_HINTS) {
        if (re.test(h) && result[i] === 'skip') { if (claim(i, field)) break }
      }
    }
  }

  // Content-based fallbacks for unmapped columns
  const sample = dataRows.slice(0, 60)
  const colCells = (i: number) => sample.map((r) => (r[i] ?? '').trim()).filter(Boolean)
  for (let i = 0; i < width; i++) {
    if (result[i] !== 'skip') continue
    const cells = colCells(i)
    if (cells.length === 0) continue
    const frac = (re: RegExp) => cells.filter((c) => re.test(c)).length / cells.length
    if (frac(STATUS_WORDS) > 0.7) { claim(i, 'status'); continue }
    if (frac(PRIORITY_WORDS) > 0.7) { claim(i, 'priority'); continue }
    if (frac(BOOL_WORDS) > 0.85 && new Set(cells.map((c) => c.toLowerCase())).size <= 3) { claim(i, 'done'); continue }
    if (cells.filter((c) => parseDateLoose(c)).length / cells.length > 0.7) { claim(i, 'due'); continue }
  }

  // Still no title? Take the unmapped column with the longest average text.
  if (!used.has('title')) {
    let best = -1
    let bestLen = 0
    for (let i = 0; i < width; i++) {
      if (result[i] !== 'skip') continue
      const cells = colCells(i)
      const avg = cells.reduce((a, c) => a + c.length, 0) / Math.max(1, cells.length)
      if (avg > bestLen) { bestLen = avg; best = i }
    }
    if (best >= 0) claim(best, 'title')
  }
  return result
}

// ─── Value translators ────────────────────────────────────────────────────────

export type StatusKindGuess = 'open' | 'active' | 'blocked' | 'done' | null

export function guessStatusKind(value: string): StatusKindGuess {
  const v = value.trim().toLowerCase().replace(/[\s_-]+/g, ' ')
  if (/^(done|complete|completed|finished|closed|✓|✔|yes)$/.test(v)) return 'done'
  if (/^(in progress|wip|started|working|ongoing|underway|active|doing)$/.test(v)) return 'active'
  if (/^(blocked|waiting|on hold|hold|stuck|paused|pending parts)$/.test(v)) return 'blocked'
  if (/^(to do|todo|not started|open|pending|new|backlog|upcoming|planned)$/.test(v)) return 'open'
  return null
}

/** Best default status for an unseen sheet value, given the live status list. */
export function matchStatus(value: string, statuses: Status[]): Status | null {
  const v = value.trim().toLowerCase()
  const direct = statuses.find((s) => s.name.trim().toLowerCase() === v)
  if (direct) return direct
  const kind = guessStatusKind(value)
  if (kind) return statuses.find((s) => s.kind === kind) ?? null
  return null
}

export function parsePriorityLoose(value: string): Priority | null {
  const v = value.trim().toLowerCase()
  if (!v) return null
  if (/^(urgent|critical|asap|p0|emergency|now|!!!)$/.test(v)) return 3
  if (/^(high|p1|important|!!)$/.test(v)) return 2
  if (/^(med|medium|normal|p2|standard|!)$/.test(v)) return 1
  if (/^(low|minor|p3|someday|later)$/.test(v)) return 0
  return null
}

export function isTruthyCell(value: string): boolean {
  return /^(true|yes|y|x|✓|✔|done|1)$/i.test(value.trim())
}

export function splitMulti(value: string): string[] {
  return value
    .split(/[,;/+]|\s+&\s+|\s+and\s+/i)
    .map((s) => s.trim())
    .filter(Boolean)
}

// ─── Export ───────────────────────────────────────────────────────────────────

function csvEscape(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

export function tasksToCsv(
  tasks: Task[],
  lookup: {
    statusName: (id: string) => string
    locationName: (id?: string) => string
    personNames: (ids: string[]) => string
  },
): string {
  const head = ['Title', 'Status', 'Priority', 'Location', 'Assignees', 'Due', 'Tags', 'Notes', 'Checklist', 'Created', 'Completed']
  const P = ['Low', 'Medium', 'High', 'Urgent']
  const lines = tasks.map((t) =>
    [
      t.title,
      lookup.statusName(t.statusId),
      P[t.priority],
      lookup.locationName(t.locationId),
      lookup.personNames(t.assigneeIds),
      t.due ?? '',
      t.tags.join(', '),
      t.notes ?? '',
      t.checklist.length ? `${t.checklist.filter((c) => c.done).length}/${t.checklist.length}` : '',
      t.createdAt.slice(0, 10),
      t.completedAt ? t.completedAt.slice(0, 10) : '',
    ]
      .map(csvEscape)
      .join(','),
  )
  return [head.join(','), ...lines].join('\r\n')
}
