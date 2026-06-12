import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft, ArrowRight, Check, ChevronDown, ClipboardPaste, FileSpreadsheet, MapPin,
  PartyPopper, Sparkles, Upload, Users, Wand2, X,
} from 'lucide-react'
import { cn, parseDateLoose, plural, swatchHex, uid, STATUS_SWATCHES } from '@/lib/utils'
import type { ImportField, Loc, ParsedSheet, Person, Priority, Status } from '@/types'
import {
  guessMapping, guessStatusKind, isTruthyCell, matchStatus, parsePriorityLoose, parseSheet, splitMulti,
} from '@/lib/csv'
import { SAMPLE_SHEET } from '@/lib/seed'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { PineMark } from '@/components/graphics'
import { Btn, Kbd, Menu, MenuItem, useEsc, useResolvedDark, useScrollLock } from '@/components/ui'

const FIELD_LABELS: Record<ImportField, string> = {
  title: 'Task title',
  notes: 'Notes',
  location: 'Location',
  zone: 'Zone (of location)',
  category: 'Category (of location)',
  status: 'Status',
  done: 'Done flag (✓ / TRUE)',
  assignee: 'Assignee(s)',
  priority: 'Priority',
  due: 'Due date',
  tags: 'Tags',
  skip: '— Skip column —',
}
const FIELD_ORDER: ImportField[] = ['title', 'status', 'done', 'location', 'zone', 'category', 'assignee', 'priority', 'due', 'tags', 'notes', 'skip']

type StatusDecision = { kind: 'existing'; id: string } | { kind: 'new' }

export function ImportWizard() {
  const open = useUI((s) => s.importOpen)
  const setOpen = useUI((s) => s.setImportOpen)
  useScrollLock(open)

  return createPortal(
    <AnimatePresence>
      {open && <WizardBody key="wizard" onClose={() => setOpen(false)} />}
    </AnimatePresence>,
    document.body,
  )
}

function WizardBody({ onClose }: { onClose: () => void }) {
  const dark = useResolvedDark()
  const { statuses, people, locations, categories, importBundle, addCategory } = useData()
  const { toast, fireConfetti, setView } = useUI()

  const [step, setStep] = useState(0)
  const [raw, setRaw] = useState('')
  const [sheet, setSheet] = useState<ParsedSheet | null>(null)
  const [mapping, setMapping] = useState<ImportField[]>([])
  const [fillDown, setFillDown] = useState(true)
  const [statusDecisions, setStatusDecisions] = useState<Map<string, StatusDecision>>(new Map())
  const [imported, setImported] = useState<{ tasks: number; locations: number; people: number } | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEsc(true, () => { if (step !== 3) onClose() })

  // ─── Step 1: parse text ─────────────────────────────────────────────────────

  const applyText = useCallback((text: string) => {
    setRaw(text)
    if (text.trim()) {
      const s = parseSheet(text)
      setSheet(s)
      setMapping(guessMapping(s))
    } else {
      setSheet(null)
      setMapping([])
    }
  }, [])

  const onFile = async (file: File) => {
    const text = await file.text()
    applyText(text)
  }

  const toggleHeader = () => {
    if (!sheet) return
    const hasHeader = !sheet.hasHeader
    const next: ParsedSheet = {
      ...sheet,
      hasHeader,
      headers: hasHeader ? sheet.rows[0] : sheet.rows[0].map((_, i) => `Column ${i + 1}`),
    }
    setSheet(next)
    setMapping(guessMapping(next))
  }

  const dataRows = useMemo(() => (sheet ? (sheet.hasHeader ? sheet.rows.slice(1) : sheet.rows) : []), [sheet])
  const titleCol = mapping.indexOf('title')
  const statusCol = mapping.indexOf('status')
  const doneCol = mapping.indexOf('done')
  const locationCol = mapping.indexOf('location')
  const assigneeCol = mapping.indexOf('assignee')
  const dueCol = mapping.indexOf('due')
  const priorityCol = mapping.indexOf('priority')

  // location values w/ fill-down applied (used by analysis + import)
  const locationValues = useMemo(() => {
    if (locationCol < 0) return []
    let last = ''
    return dataRows.map((r) => {
      const v = (r[locationCol] ?? '').trim()
      if (v) { last = v; return v }
      return fillDown ? last : ''
    })
  }, [dataRows, locationCol, fillDown])

  // ─── Step 3 analysis ────────────────────────────────────────────────────────

  const analysis = useMemo(() => {
    if (!sheet || titleCol < 0) return null
    const validRows = dataRows.filter((r) => (r[titleCol] ?? '').trim())
    const skipped = dataRows.length - validRows.length

    const statusValues = new Map<string, number>()
    if (statusCol >= 0)
      for (const r of validRows) {
        const v = (r[statusCol] ?? '').trim()
        if (v) statusValues.set(v, (statusValues.get(v) ?? 0) + 1)
      }

    const peopleNames = new Map<string, number>()
    if (assigneeCol >= 0)
      for (const r of validRows)
        for (const name of splitMulti(r[assigneeCol] ?? '')) {
          peopleNames.set(name, (peopleNames.get(name) ?? 0) + 1)
        }

    const locNames = new Map<string, number>()
    if (locationCol >= 0)
      dataRows.forEach((r, i) => {
        if (!(r[titleCol] ?? '').trim()) return
        const v = locationValues[i]
        if (v) locNames.set(v, (locNames.get(v) ?? 0) + 1)
      })

    let datesParsed = 0
    let datesTotal = 0
    if (dueCol >= 0)
      for (const r of validRows) {
        const v = (r[dueCol] ?? '').trim()
        if (v) {
          datesTotal++
          if (parseDateLoose(v)) datesParsed++
        }
      }

    let prioritiesRecognized = 0
    let prioritiesTotal = 0
    if (priorityCol >= 0)
      for (const r of validRows) {
        const v = (r[priorityCol] ?? '').trim()
        if (v) {
          prioritiesTotal++
          if (parsePriorityLoose(v) !== null) prioritiesRecognized++
        }
      }

    const matchedPeople: string[] = []
    const newPeople: string[] = []
    for (const name of peopleNames.keys()) {
      if (people.some((p) => p.name.toLowerCase() === name.toLowerCase())) matchedPeople.push(name)
      else newPeople.push(name)
    }
    const matchedLocs: string[] = []
    const newLocs: string[] = []
    for (const name of locNames.keys()) {
      if (locations.some((l) => l.name.toLowerCase() === name.toLowerCase())) matchedLocs.push(name)
      else newLocs.push(name)
    }

    return {
      validRows: validRows.length,
      skipped,
      statusValues: [...statusValues.entries()].sort((a, b) => b[1] - a[1]),
      matchedPeople, newPeople, matchedLocs, newLocs,
      datesParsed, datesTotal, prioritiesRecognized, prioritiesTotal,
    }
  }, [sheet, dataRows, titleCol, statusCol, assigneeCol, locationCol, dueCol, priorityCol, locationValues, people, locations])

  // default status decisions whenever the distinct set changes
  useEffect(() => {
    if (!analysis) return
    setStatusDecisions((prev) => {
      const next = new Map<string, StatusDecision>()
      for (const [value] of analysis.statusValues) {
        const existing = prev.get(value)
        if (existing) { next.set(value, existing); continue }
        const match = matchStatus(value, statuses)
        next.set(value, match ? { kind: 'existing', id: match.id } : { kind: 'new' })
      }
      return next
    })
  }, [analysis, statuses])

  // ─── The import itself ──────────────────────────────────────────────────────

  const runImport = () => {
    if (!sheet || titleCol < 0 || !analysis) return

    const newStatuses: Status[] = []
    const usedColors = statuses.map((s) => s.color)
    const freeColor = () => {
      const k = Object.keys(STATUS_SWATCHES).find((key) => !usedColors.includes(key)) ?? Object.keys(STATUS_SWATCHES)[newStatuses.length % 10]
      usedColors.push(k)
      return k
    }
    const statusIdFor = new Map<string, string>()
    for (const [value] of analysis.statusValues) {
      const d = statusDecisions.get(value)
      if (d?.kind === 'existing') statusIdFor.set(value.toLowerCase(), d.id)
      else {
        const existingNew = newStatuses.find((s) => s.name.toLowerCase() === value.toLowerCase())
        if (existingNew) statusIdFor.set(value.toLowerCase(), existingNew.id)
        else {
          const st: Status = { id: uid(), name: value, color: freeColor(), kind: guessStatusKind(value) ?? 'open' }
          newStatuses.push(st)
          statusIdFor.set(value.toLowerCase(), st.id)
        }
      }
    }
    const allStatuses = [...statuses, ...newStatuses]
    const defaultStatus = allStatuses[0]
    const doneStatus = allStatuses.find((s) => s.kind === 'done')

    const newPeople: Person[] = []
    const personColors = people.map((p) => p.color)
    const personIdFor = (name: string): string => {
      const existing = people.find((p) => p.name.toLowerCase() === name.toLowerCase())
      if (existing) return existing.id
      const pending = newPeople.find((p) => p.name.toLowerCase() === name.toLowerCase())
      if (pending) return pending.id
      const counts = ['#1E5B45', '#C75B26', '#357490', '#B28426', '#7D5BA6', '#B2402E', '#5B8A3C', '#2F6F6A', '#8A5A3B', '#5A6B9C']
      const color = counts[(people.length + newPeople.length) % counts.length]
      void personColors
      const p: Person = { id: uid(), name, color }
      newPeople.push(p)
      return p.id
    }

    const zoneCol = mapping.indexOf('zone')
    const categoryCol = mapping.indexOf('category')
    const newLocations: Loc[] = []
    const categoryIdFor = (name: string): string | undefined => {
      if (!name.trim()) return undefined
      const existing = categories.find((c) => c.name.toLowerCase() === name.trim().toLowerCase())
      if (existing) return existing.id
      return addCategory({ name: name.trim(), icon: 'sparkles' })
    }
    const locationIdFor = (name: string, zone?: string, category?: string): string => {
      const existing = locations.find((l) => l.name.toLowerCase() === name.toLowerCase())
      if (existing) return existing.id
      const pending = newLocations.find((l) => l.name.toLowerCase() === name.toLowerCase())
      if (pending) return pending.id
      const l: Loc = {
        id: uid(),
        name,
        zone: zone?.trim() || undefined,
        categoryId: category ? categoryIdFor(category) : undefined,
        createdAt: new Date().toISOString(),
      }
      newLocations.push(l)
      return l.id
    }

    const notesCol = mapping.indexOf('notes')
    const tagsCol = mapping.indexOf('tags')

    const tasks: Parameters<typeof importBundle>[0]['tasks'] = []
    dataRows.forEach((r, i) => {
      const title = (r[titleCol] ?? '').trim()
      if (!title) return

      let statusId = defaultStatus?.id ?? statuses[0].id
      if (statusCol >= 0) {
        const v = (r[statusCol] ?? '').trim().toLowerCase()
        if (v && statusIdFor.has(v)) statusId = statusIdFor.get(v)!
      }
      if (doneCol >= 0 && isTruthyCell(r[doneCol] ?? '') && doneStatus) statusId = doneStatus.id

      let locationId: string | undefined
      const locName = locationValues[i]
      if (locName) {
        locationId = locationIdFor(
          locName,
          zoneCol >= 0 ? r[zoneCol] : undefined,
          categoryCol >= 0 ? r[categoryCol] : undefined,
        )
      }

      const assigneeIds = assigneeCol >= 0 ? splitMulti(r[assigneeCol] ?? '').map(personIdFor) : []
      const priority: Priority = priorityCol >= 0 ? (parsePriorityLoose(r[priorityCol] ?? '') ?? 1) : 1
      const due = dueCol >= 0 ? (parseDateLoose(r[dueCol] ?? '') ?? undefined) : undefined
      const tags = tagsCol >= 0 ? splitMulti(r[tagsCol] ?? '').map((t) => t.replace(/^#/, '')) : []
      const notes = notesCol >= 0 ? (r[notesCol] ?? '').trim() || undefined : undefined

      tasks.push({
        title, notes, statusId, priority, locationId,
        assigneeIds: [...new Set(assigneeIds)],
        due, tags, checklist: [], completedAt: undefined,
      })
    })

    importBundle({ tasks, newLocations, newPeople, newStatuses })
    setImported({ tasks: tasks.length, locations: newLocations.length, people: newPeople.length })
    setStep(3)
    fireConfetti()
  }

  const canMap = !!sheet && dataRows.length > 0
  const canReview = canMap && titleCol >= 0

  const steps = ['Source', 'Map columns', 'Review', 'Done']

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      className="fixed inset-0 z-[65] flex flex-col bg-bg"
      role="dialog"
      aria-modal="true"
      aria-label="Import wizard"
    >
      {/* Header */}
      <header className="flex shrink-0 items-center gap-3 border-b border-line bg-surface/70 px-4 py-3 backdrop-blur-sm md:px-8">
        <PineMark size={30} />
        <div className="min-w-0">
          <h2 className="font-display text-[16px] font-semibold tracking-tight text-ink">Translate your sheet</h2>
          <p className="hidden text-[11.5px] font-medium text-faint sm:block">Columns in, living board out. Nothing leaves this device.</p>
        </div>
        <div className="ml-auto hidden items-center gap-1 md:flex">
          {steps.slice(0, 3).map((s, i) => (
            <div key={s} className="flex items-center gap-1">
              {i > 0 && <span className="mx-1 h-px w-6 bg-line" />}
              <span
                className={cn(
                  'flex h-6 items-center gap-1.5 rounded-full px-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider',
                  step === i ? 'bg-pine text-white dark:text-bg' : step > i ? 'text-pine' : 'text-faint',
                )}
              >
                {step > i && <Check size={11} strokeWidth={3.5} />}
                {s}
              </span>
            </div>
          ))}
        </div>
        {step !== 3 && (
          <button onClick={onClose} className="ml-2 flex h-9 w-9 items-center justify-center rounded-xl text-dim transition-colors hover:bg-sunken hover:text-ink" aria-label="Close importer">
            <X size={19} />
          </button>
        )}
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          {/* ── STEP 0: SOURCE ── */}
          {step === 0 && (
            <motion.div key="s0" {...stepAnim} className="mx-auto max-w-3xl px-4 py-6 md:py-10">
              <h3 className="font-display text-[22px] font-semibold tracking-tight text-ink md:text-[26px]">
                Bring the old sheet in. <span className="text-dim">As-is.</span>
              </h3>
              <p className="mt-1.5 max-w-xl text-sm font-medium leading-relaxed text-dim">
                In Google Sheets: select your rows (headers too), copy, and paste below — or download it as CSV and drop the file here.
                Portage auto-detects tabs, commas and semicolons.
              </p>

              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragOver(false)
                  const f = e.dataTransfer.files?.[0]
                  if (f) onFile(f)
                }}
                className={cn('mt-5 rounded-2xl border-2 border-dashed p-1 transition-colors', dragOver ? 'border-pine bg-pine/5' : 'border-line')}
              >
                <textarea
                  value={raw}
                  onChange={(e) => applyText(e.target.value)}
                  placeholder={'Paste here…\n\nTask\tLocation\tAssigned To\tStatus\tDue\nFix dock light\tMarina\tDre\tIn Progress\t6/14'}
                  spellCheck={false}
                  className="h-48 w-full resize-none rounded-xl bg-transparent p-4 font-mono text-[12.5px] leading-relaxed text-ink placeholder:text-faint/70 focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
                  <Btn size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
                    <Upload size={14} /> Upload .csv / .tsv
                  </Btn>
                  <Btn size="sm" variant="ghost" onClick={() => applyText(SAMPLE_SHEET)}>
                    <Sparkles size={14} /> Try a sample sheet
                  </Btn>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) onFile(f)
                      e.target.value = ''
                    }}
                  />
                  {sheet && (
                    <span className="ml-auto flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-wide text-pine">
                      <ClipboardPaste size={13} />
                      {plural(dataRows.length, 'row')} · {plural(sheet.headers.length, 'column')} ·{' '}
                      {sheet.delimiter === '\t' ? 'tabs' : sheet.delimiter === ',' ? 'commas' : 'semicolons'}
                    </span>
                  )}
                </div>
              </div>

              {sheet && (
                <label className="mt-4 flex cursor-pointer select-none items-center gap-2.5 text-[13.5px] font-semibold text-ink">
                  <input type="checkbox" checked={sheet.hasHeader} onChange={toggleHeader} className="h-4 w-4 accent-[#1E5B45]" />
                  First row is headers
                  <span className="font-mono text-[11px] font-medium text-faint">
                    ({sheet.rows[0]?.slice(0, 4).filter(Boolean).join(' · ').slice(0, 60)}…)
                  </span>
                </label>
              )}

              <div className="mt-7 flex justify-end">
                <Btn variant="primary" size="lg" disabled={!canMap} onClick={() => setStep(1)}>
                  Map columns <ArrowRight size={16} />
                </Btn>
              </div>
            </motion.div>
          )}

          {/* ── STEP 1: MAP ── */}
          {step === 1 && sheet && (
            <motion.div key="s1" {...stepAnim} className="mx-auto max-w-5xl px-4 py-6 md:py-8">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 className="font-display text-[22px] font-semibold tracking-tight text-ink">Tell Portage what each column means</h3>
                  <p className="mt-1 text-sm font-medium text-dim">
                    <Wand2 size={13} className="mr-1 inline text-pine" />
                    Guessed from your headers — fix any that look wrong. Only <b className="text-ink">Task title</b> is required.
                  </p>
                </div>
                {!canReview && (
                  <span className="rounded-lg bg-gold/15 px-3 py-1.5 text-[12.5px] font-bold text-gold">
                    Pick a column for “Task title” to continue
                  </span>
                )}
              </div>

              <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-surface shadow-card">
                <table className="w-full min-w-[640px] border-collapse text-left">
                  <thead>
                    <tr>
                      {sheet.headers.map((h, col) => (
                        <th key={col} className={cn('border-b border-line p-2 align-bottom', mapping[col] !== 'skip' && 'bg-pine/[0.05]')}>
                          <div className="mb-1.5 truncate px-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-faint" title={h}>
                            {h || `Column ${col + 1}`}
                          </div>
                          <Menu
                            width={216}
                            block
                            trigger={
                              <button
                                className={cn(
                                  'flex h-8 w-full min-w-[130px] items-center gap-1.5 rounded-lg border px-2 text-[12.5px] font-bold transition-colors',
                                  mapping[col] === 'skip'
                                    ? 'border-line bg-surface text-faint hover:text-dim'
                                    : mapping[col] === 'title'
                                      ? 'border-pine/60 bg-pine/10 text-pine'
                                      : 'border-line bg-sunken text-ink',
                                )}
                              >
                                <span className="flex-1 truncate text-left">{FIELD_LABELS[mapping[col]]}</span>
                                <ChevronDown size={13} className="shrink-0 text-faint" />
                              </button>
                            }
                          >
                            {(close) =>
                              FIELD_ORDER.map((f) => (
                                <MenuItem
                                  key={f}
                                  selected={mapping[col] === f}
                                  onClick={() => {
                                    setMapping((m) => {
                                      const next = [...m]
                                      // single-claim fields: steal from previous column
                                      const exclusive: ImportField[] = ['title', 'status', 'done', 'location', 'zone', 'category', 'assignee', 'priority', 'due']
                                      if (exclusive.includes(f)) {
                                        for (let i = 0; i < next.length; i++) if (next[i] === f) next[i] = 'skip'
                                      }
                                      next[col] = f
                                      return next
                                    })
                                    close()
                                  }}
                                  className={f === 'skip' ? 'text-faint' : undefined}
                                >
                                  {FIELD_LABELS[f]}
                                </MenuItem>
                              ))
                            }
                          </Menu>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {dataRows.slice(0, 6).map((r, i) => (
                      <tr key={i}>
                        {sheet.headers.map((_, col) => (
                          <td
                            key={col}
                            className={cn(
                              'max-w-[200px] truncate border-b border-line/50 px-3 py-2 text-[12.5px] font-medium',
                              mapping[col] === 'skip' ? 'text-faint/70' : 'text-ink',
                              mapping[col] !== 'skip' && 'bg-pine/[0.03]',
                            )}
                          >
                            {r[col]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {dataRows.length > 6 && (
                  <div className="border-t border-line/60 px-3 py-2 font-mono text-[10.5px] uppercase tracking-wider text-faint">
                    + {dataRows.length - 6} more rows
                  </div>
                )}
              </div>

              {locationCol >= 0 && (
                <label className="mt-4 flex cursor-pointer select-none items-start gap-2.5 text-[13.5px] font-semibold text-ink">
                  <input type="checkbox" checked={fillDown} onChange={(e) => setFillDown(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#1E5B45]" />
                  <span>
                    Fill blank location cells from the row above
                    <span className="block text-xs font-medium text-faint">For sheets with merged cells or section headers — usually what you want.</span>
                  </span>
                </label>
              )}

              <div className="mt-7 flex justify-between">
                <Btn variant="ghost" size="lg" onClick={() => setStep(0)}>
                  <ArrowLeft size={16} /> Back
                </Btn>
                <Btn variant="primary" size="lg" disabled={!canReview} onClick={() => setStep(2)}>
                  Review <ArrowRight size={16} />
                </Btn>
              </div>
            </motion.div>
          )}

          {/* ── STEP 2: REVIEW ── */}
          {step === 2 && analysis && (
            <motion.div key="s2" {...stepAnim} className="mx-auto max-w-3xl px-4 py-6 md:py-8">
              <h3 className="font-display text-[22px] font-semibold tracking-tight text-ink">Last look before the carry</h3>
              <p className="mt-1 text-sm font-medium text-dim">Here’s exactly what lands in Portage. Adjust the status translations if needed.</p>

              {/* Summary numbers */}
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { n: analysis.validRows, label: 'tasks' },
                  { n: analysis.newLocs.length, label: 'new locations', sub: `${analysis.matchedLocs.length} matched` },
                  { n: analysis.newPeople.length, label: 'new people', sub: `${analysis.matchedPeople.length} matched` },
                  { n: analysis.datesTotal ? analysis.datesParsed : 0, label: 'dates read', sub: analysis.datesTotal ? `of ${analysis.datesTotal}` : 'no date column' },
                ].map((c) => (
                  <div key={c.label} className="rounded-2xl border border-line bg-surface p-3.5 shadow-card">
                    <div className="font-display text-[26px] font-semibold leading-none text-ink tabular">{c.n}</div>
                    <div className="fieldnote mt-1.5">{c.label}</div>
                    {c.sub && <div className="mt-0.5 text-[11px] font-medium text-faint">{c.sub}</div>}
                  </div>
                ))}
              </div>
              {analysis.skipped > 0 && (
                <p className="mt-2.5 text-[12.5px] font-semibold text-gold">
                  {plural(analysis.skipped, 'row')} without a title will be skipped.
                </p>
              )}

              {/* Status translation */}
              {analysis.statusValues.length > 0 && (
                <div className="mt-6">
                  <div className="fieldnote mb-2">Status translation</div>
                  <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                    {analysis.statusValues.map(([value, count], i) => {
                      const d = statusDecisions.get(value)
                      const chosen = d?.kind === 'existing' ? statuses.find((s) => s.id === d.id) : undefined
                      return (
                        <div key={value} className={cn('flex items-center gap-3 px-4 py-2.5', i > 0 && 'border-t border-line/60')}>
                          <span className="min-w-0 flex-1 truncate font-mono text-[12.5px] font-semibold text-ink">“{value}”</span>
                          <span className="shrink-0 font-mono text-[10.5px] text-faint tabular">×{count}</span>
                          <ArrowRight size={13} className="shrink-0 text-faint" />
                          <Menu
                            width={220}
                            align="end"
                            trigger={
                              <button className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-sunken px-2.5 text-[12.5px] font-bold text-ink transition-colors hover:border-faint">
                                {chosen ? (
                                  <>
                                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: swatchHex(chosen.color, dark) }} />
                                    {chosen.name}
                                  </>
                                ) : (
                                  <>
                                    <Sparkles size={12.5} className="text-pine" />
                                    New: “{value.length > 14 ? value.slice(0, 14) + '…' : value}”
                                  </>
                                )}
                                <ChevronDown size={12} className="text-faint" />
                              </button>
                            }
                          >
                            {(close) => (
                              <>
                                {statuses.map((s) => (
                                  <MenuItem
                                    key={s.id}
                                    selected={d?.kind === 'existing' && d.id === s.id}
                                    onClick={() => { setStatusDecisions(new Map(statusDecisions).set(value, { kind: 'existing', id: s.id })); close() }}
                                  >
                                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: swatchHex(s.color, dark) }} />
                                    {s.name}
                                  </MenuItem>
                                ))}
                                <MenuItem
                                  selected={d?.kind === 'new'}
                                  onClick={() => { setStatusDecisions(new Map(statusDecisions).set(value, { kind: 'new' })); close() }}
                                >
                                  <Sparkles size={13} className="text-pine" /> Create “{value}”
                                </MenuItem>
                              </>
                            )}
                          </Menu>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* New entities preview */}
              {(analysis.newLocs.length > 0 || analysis.newPeople.length > 0) && (
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {analysis.newLocs.length > 0 && (
                    <div>
                      <div className="fieldnote mb-2 flex items-center gap-1.5"><MapPin size={11} /> New locations</div>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.newLocs.slice(0, 12).map((l) => (
                          <span key={l} className="rounded-lg border border-line bg-surface px-2 py-1 text-xs font-semibold text-ink">{l}</span>
                        ))}
                        {analysis.newLocs.length > 12 && <span className="px-1 py-1 text-xs font-semibold text-faint">+{analysis.newLocs.length - 12} more</span>}
                      </div>
                    </div>
                  )}
                  {analysis.newPeople.length > 0 && (
                    <div>
                      <div className="fieldnote mb-2 flex items-center gap-1.5"><Users size={11} /> New people</div>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.newPeople.slice(0, 12).map((p) => (
                          <span key={p} className="rounded-lg border border-line bg-surface px-2 py-1 text-xs font-semibold text-ink">{p}</span>
                        ))}
                        {analysis.newPeople.length > 12 && <span className="px-1 py-1 text-xs font-semibold text-faint">+{analysis.newPeople.length - 12} more</span>}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {analysis.prioritiesTotal > 0 && (
                <p className="mt-4 text-[12.5px] font-medium text-faint">
                  Priorities: {analysis.prioritiesRecognized} of {analysis.prioritiesTotal} recognized — the rest default to Medium.
                  {analysis.datesTotal > analysis.datesParsed && ` · ${analysis.datesTotal - analysis.datesParsed} unreadable dates will be left blank.`}
                </p>
              )}

              <div className="mt-7 flex justify-between">
                <Btn variant="ghost" size="lg" onClick={() => setStep(1)}>
                  <ArrowLeft size={16} /> Back
                </Btn>
                <Btn variant="primary" size="lg" onClick={runImport}>
                  <FileSpreadsheet size={16} /> Import {plural(analysis.validRows, 'task')}
                </Btn>
              </div>
            </motion.div>
          )}

          {/* ── STEP 3: DONE ── */}
          {step === 3 && imported && (
            <motion.div key="s3" {...stepAnim} className="mx-auto flex max-w-xl flex-col items-center px-4 py-16 text-center">
              <motion.div
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', bounce: 0.5, duration: 0.7, delay: 0.1 }}
                className="flex h-16 w-16 items-center justify-center rounded-3xl bg-pine text-white dark:text-bg"
              >
                <PartyPopper size={30} />
              </motion.div>
              <h3 className="mt-5 font-display text-[26px] font-semibold tracking-tight text-ink">Carried across.</h3>
              <p className="mt-2 max-w-sm text-sm font-medium leading-relaxed text-dim">
                <b className="text-ink">{plural(imported.tasks, 'task')}</b>
                {imported.locations > 0 && <>, <b className="text-ink">{plural(imported.locations, 'new location')}</b></>}
                {imported.people > 0 && <> and <b className="text-ink">{plural(imported.people, 'new person', 'new people')}</b></>} just
                moved in. The old sheet can finally retire.
              </p>
              <div className="mt-7 flex gap-2">
                <Btn variant="primary" size="lg" onClick={() => { onClose(); setView('board') }}>
                  Open the board <ArrowRight size={16} />
                </Btn>
                <Btn variant="outline" size="lg" onClick={() => { onClose(); setView('locations') }}>
                  See locations
                </Btn>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {step === 0 && (
        <footer className="shrink-0 border-t border-line bg-surface/60 px-4 py-2.5 text-center font-mono text-[10.5px] uppercase tracking-[0.13em] text-faint backdrop-blur-sm">
          Tip — Google Sheets: File → Download → .csv &nbsp;·&nbsp; or just copy-paste the cells &nbsp;·&nbsp; <Kbd>esc</Kbd> to cancel
        </footer>
      )}
    </motion.div>
  )
}

const stepAnim = {
  initial: { opacity: 0, x: 26 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -26 },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
}
