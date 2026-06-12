import { useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowDown, ArrowUp, Check, Download, FileSpreadsheet, Laptop, Moon, Pencil, Plus,
  RefreshCcw, Sun, Trash2, Upload, X,
} from 'lucide-react'
import { cn, download, plural, swatchHex, STATUS_SWATCHES } from '@/lib/utils'
import type { StatusKind, ThemeMode } from '@/types'
import { tagCounts, useData } from '@/store/data'
import { useUI } from '@/store/ui'
import { tasksToCsv } from '@/lib/csv'
import { CATEGORY_ICONS, CategoryIcon } from './Locations'
import { Btn, Field, Kbd, Menu, MenuItem, Modal, ModalTitle, Segmented, TextInput, useResolvedDark } from '@/components/ui'
import { PineMark } from '@/components/graphics'

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl border border-line bg-surface p-5 shadow-card"
    >
      <h3 className="font-display text-[16px] font-semibold tracking-tight text-ink">{title}</h3>
      {desc && <p className="mt-0.5 text-[13px] font-medium text-dim">{desc}</p>}
      <div className="mt-4">{children}</div>
    </motion.section>
  )
}

const KINDS: { value: StatusKind; label: string }[] = [
  { value: 'open', label: 'Not started' },
  { value: 'active', label: 'In motion' },
  { value: 'blocked', label: 'Stuck' },
  { value: 'done', label: 'Counts as done' },
]

export function SettingsView() {
  const data = useData()
  const {
    workspaceName, setWorkspaceName, statuses, categories, tasks,
    addStatus, updateStatus, deleteStatus, moveStatus,
    addCategory, updateCategory, deleteCategory,
    renameTag, deleteTag, exportJSON, restoreBackup, loadSample, eraseAll,
    takeSnapshot, restoreSnapshot,
  } = data
  const { theme, setTheme, toast, setImportOpen, fireConfetti } = useUI()
  const dark = useResolvedDark()

  const [wsName, setWsName] = useState(workspaceName)
  const [newStatus, setNewStatus] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [eraseOpen, setEraseOpen] = useState(false)
  const [eraseText, setEraseText] = useState('')
  const [renaming, setRenaming] = useState<{ tag: string; to: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const tags = useMemo(() => [...tagCounts(tasks).entries()].sort((a, b) => b[1] - a[1]), [tasks])

  const statusTaskCount = (id: string) => tasks.filter((t) => t.statusId === id).length

  const onBackupFile = async (file: File) => {
    const text = await file.text()
    const snap = takeSnapshot()
    const res = restoreBackup(text)
    if (res.ok) toast({ kind: 'success', title: 'Backup restored', undo: () => restoreSnapshot(snap) })
    else toast({ kind: 'danger', title: 'Restore failed', detail: res.error })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-8">
      <Section title="Workspace" desc="The name on the door.">
        <div className="flex gap-2">
          <TextInput value={wsName} onChange={(e) => setWsName(e.target.value)} className="max-w-xs" />
          <Btn
            variant="primary"
            disabled={wsName.trim() === workspaceName || !wsName.trim()}
            onClick={() => {
              setWorkspaceName(wsName)
              toast({ kind: 'success', title: 'Workspace renamed' })
            }}
          >
            Save
          </Btn>
        </div>
      </Section>

      <Section title="Appearance" desc="Daybreak, nightfall, or follow the device.">
        <Segmented<ThemeMode>
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'auto', label: <><Laptop size={14} /> Auto</> },
            { value: 'light', label: <><Sun size={14} /> Daybreak</> },
            { value: 'dark', label: <><Moon size={14} /> Nightfall</> },
          ]}
          className="w-full max-w-sm"
        />
      </Section>

      <Section
        title="Workflow columns"
        desc="Your board, your stages — rename, recolour, reorder, or add new ones. “Counts as done” feeds every progress number."
      >
        <div className="space-y-2">
          {statuses.map((s, i) => (
            <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-bg/60 p-2">
              <Menu
                width={196}
                trigger={
                  <button className="h-7 w-7 shrink-0 rounded-lg transition-transform hover:scale-110" aria-label="Colour" style={{ backgroundColor: swatchHex(s.color, dark) }} />
                }
              >
                {(close) => (
                  <div className="grid grid-cols-5 gap-1.5 p-1.5">
                    {Object.keys(STATUS_SWATCHES).map((key) => (
                      <button
                        key={key}
                        onClick={() => { updateStatus(s.id, { color: key }); close() }}
                        className={cn('flex h-8 w-8 items-center justify-center rounded-lg transition-transform hover:scale-110')}
                        style={{ backgroundColor: swatchHex(key, dark) }}
                        aria-label={key}
                      >
                        {s.color === key && <Check size={14} className="text-white" strokeWidth={3.2} />}
                      </button>
                    ))}
                  </div>
                )}
              </Menu>
              <input
                value={s.name}
                onChange={(e) => updateStatus(s.id, { name: e.target.value })}
                className="h-8 w-36 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 text-sm font-bold text-ink transition-colors hover:border-line focus:border-pine/60 focus:outline-none sm:flex-none"
                aria-label="Status name"
              />
              <Menu
                width={190}
                trigger={
                  <button className="h-8 rounded-lg bg-sunken px-2.5 text-xs font-bold text-dim transition-colors hover:text-ink">
                    {KINDS.find((k) => k.value === s.kind)?.label}
                  </button>
                }
              >
                {(close) => KINDS.map((k) => (
                  <MenuItem key={k.value} selected={k.value === s.kind} onClick={() => { updateStatus(s.id, { kind: k.value }); close() }}>
                    {k.label}
                  </MenuItem>
                ))}
              </Menu>
              <span className="font-mono text-[10.5px] text-faint tabular">{plural(statusTaskCount(s.id), 'task')}</span>
              <span className="ml-auto flex items-center">
                <button onClick={() => moveStatus(s.id, -1)} disabled={i === 0} className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:bg-sunken hover:text-ink disabled:opacity-30" aria-label="Move up">
                  <ArrowUp size={14} />
                </button>
                <button onClick={() => moveStatus(s.id, 1)} disabled={i === statuses.length - 1} className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:bg-sunken hover:text-ink disabled:opacity-30" aria-label="Move down">
                  <ArrowDown size={14} />
                </button>
                <button
                  onClick={() => {
                    if (statuses.length <= 1) return
                    const snap = takeSnapshot()
                    deleteStatus(s.id)
                    toast({
                      kind: 'danger',
                      title: `“${s.name}” removed`,
                      detail: statusTaskCount(s.id) > 0 ? 'Its tasks moved to the first column' : undefined,
                      undo: () => restoreSnapshot(snap),
                    })
                  }}
                  disabled={statuses.length <= 1}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:bg-danger/10 hover:text-danger disabled:opacity-30"
                  aria-label="Delete status"
                >
                  <Trash2 size={14} />
                </button>
              </span>
            </div>
          ))}
          <div className="flex gap-2 pt-1">
            <TextInput
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              placeholder="New column, e.g. Waiting on parts"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newStatus.trim()) {
                  const used = statuses.map((x) => x.color)
                  addStatus({ name: newStatus.trim(), color: Object.keys(STATUS_SWATCHES).find((k) => !used.includes(k)) ?? 'plum', kind: 'open' })
                  setNewStatus('')
                }
              }}
              className="max-w-xs"
            />
            <Btn
              onClick={() => {
                if (!newStatus.trim()) return
                const used = statuses.map((x) => x.color)
                addStatus({ name: newStatus.trim(), color: Object.keys(STATUS_SWATCHES).find((k) => !used.includes(k)) ?? 'plum', kind: 'open' })
                setNewStatus('')
              }}
              disabled={!newStatus.trim()}
            >
              <Plus size={15} /> Add
            </Btn>
          </div>
        </div>
      </Section>

      <Section title="Location categories" desc="The kinds of places on the property.">
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center gap-1.5 rounded-xl border border-line bg-bg/60 py-1.5 pl-2 pr-1">
              <Menu
                width={196}
                trigger={
                  <button className="flex h-7 w-7 items-center justify-center rounded-lg bg-pine/10 text-pine transition-transform hover:scale-110" aria-label="Change icon">
                    <CategoryIcon category={c} size={15} />
                  </button>
                }
              >
                {(close) => (
                  <div className="grid grid-cols-4 gap-1.5 p-1.5">
                    {Object.keys(CATEGORY_ICONS).map((key) => {
                      const Icon = CATEGORY_ICONS[key]
                      return (
                        <button
                          key={key}
                          onClick={() => { updateCategory(c.id, { icon: key }); close() }}
                          className={cn('flex h-9 w-9 items-center justify-center rounded-lg text-dim transition-colors hover:bg-sunken hover:text-ink', c.icon === key && 'bg-pine/10 text-pine')}
                          aria-label={key}
                        >
                          <Icon size={17} />
                        </button>
                      )
                    })}
                  </div>
                )}
              </Menu>
              <input
                value={c.name}
                onChange={(e) => updateCategory(c.id, { name: e.target.value })}
                className="h-7 w-24 bg-transparent text-[13px] font-semibold text-ink focus:outline-none"
                style={{ width: `${Math.max(5, c.name.length + 1)}ch` }}
                aria-label="Category name"
              />
              <button
                onClick={() => {
                  const snap = takeSnapshot()
                  deleteCategory(c.id)
                  toast({ kind: 'danger', title: `Category “${c.name}” removed`, undo: () => restoreSnapshot(snap) })
                }}
                className="flex h-6 w-6 items-center justify-center rounded-md text-faint hover:bg-danger/10 hover:text-danger"
                aria-label={`Delete ${c.name}`}
              >
                <X size={13} />
              </button>
            </div>
          ))}
          <div className="flex items-center gap-1.5">
            <TextInput
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="New category…"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newCategory.trim()) {
                  addCategory({ name: newCategory.trim(), icon: 'sparkles' })
                  setNewCategory('')
                }
              }}
              className="h-[42px] w-40"
            />
          </div>
        </div>
      </Section>

      <Section title="Tags" desc="Loose labels that cut across locations — rename or retire them here.">
        {tags.length === 0 ? (
          <p className="text-sm font-medium text-faint">No tags in use yet. Add them on any task.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {tags.map(([tag, n]) => (
              <span key={tag} className="flex items-center gap-1.5 rounded-lg border border-line bg-bg/60 py-1 pl-2.5 pr-1 font-mono text-xs font-medium text-dim">
                #{tag} <span className="text-faint tabular">{n}</span>
                <button onClick={() => setRenaming({ tag, to: tag })} className="flex h-5 w-5 items-center justify-center rounded text-faint hover:bg-sunken hover:text-ink" aria-label={`Rename ${tag}`}>
                  <Pencil size={11} />
                </button>
                <button
                  onClick={() => {
                    const snap = takeSnapshot()
                    deleteTag(tag)
                    toast({ kind: 'danger', title: `#${tag} removed everywhere`, undo: () => restoreSnapshot(snap) })
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded text-faint hover:bg-danger/10 hover:text-danger"
                  aria-label={`Delete ${tag}`}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </Section>

      <Section title="Data" desc="It’s yours. Take it anywhere, bring it back, or start clean.">
        <div className="flex flex-wrap gap-2">
          <Btn variant="outline" onClick={() => { download(`portage-backup-${new Date().toISOString().slice(0, 10)}.json`, exportJSON(), 'application/json'); toast({ kind: 'success', title: 'Backup downloaded' }) }}>
            <Download size={15} /> Backup (JSON)
          </Btn>
          <Btn
            variant="outline"
            onClick={() => {
              const csv = tasksToCsv(tasks, {
                statusName: (id) => statuses.find((s) => s.id === id)?.name ?? '',
                locationName: (id) => data.locations.find((l) => l.id === id)?.name ?? '',
                personNames: (ids) => data.people.filter((p) => ids.includes(p.id)).map((p) => p.name).join('; '),
              })
              download(`portage-tasks-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv')
              toast({ kind: 'success', title: 'CSV exported' })
            }}
          >
            <Download size={15} /> Tasks (CSV)
          </Btn>
          <Btn variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload size={15} /> Restore backup
          </Btn>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onBackupFile(f)
              e.target.value = ''
            }}
          />
          <Btn variant="outline" onClick={() => setImportOpen(true)}>
            <FileSpreadsheet size={15} /> Translate a sheet
          </Btn>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line/70 pt-3">
          <Btn
            variant="soft"
            onClick={() => {
              const snap = takeSnapshot()
              loadSample()
              fireConfetti()
              toast({ kind: 'info', title: 'Sample camp loaded', undo: () => restoreSnapshot(snap) })
            }}
          >
            <RefreshCcw size={14} /> Load sample data
          </Btn>
          <Btn variant="danger" onClick={() => setEraseOpen(true)}>
            <Trash2 size={14} /> Erase everything
          </Btn>
        </div>
      </Section>

      <Section title="Shortcuts" desc="For the keyboard-inclined.">
        <div className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
          {[
            ['Search & commands', ['Ctrl', 'K']],
            ['New task', ['N']],
            ['Switch views', ['1', '–', '6']],
            ['Close / back', ['Esc']],
          ].map(([label, keys]) => (
            <div key={label as string} className="flex items-center justify-between text-[13px] font-medium text-dim">
              {label}
              <span className="flex gap-1">{(keys as string[]).map((k) => <Kbd key={k}>{k}</Kbd>)}</span>
            </div>
          ))}
        </div>
      </Section>

      <div className="flex items-center gap-4 px-2 pt-2">
        <PineMark size={40} />
        <div>
          <p className="font-display text-[15px] font-semibold text-ink">Portage</p>
          <p className="max-w-md text-xs font-medium leading-relaxed text-dim">
            <span className="italic">por·tage</span> — carrying the canoe between lakes. Built for Muskoka Woods to carry work
            from “someday” to done. Your data lives in this browser; back it up from above anytime.
          </p>
        </div>
      </div>

      {/* Erase confirm */}
      <Modal open={eraseOpen} onClose={() => { setEraseOpen(false); setEraseText('') }} width={440}>
        <ModalTitle onClose={() => setEraseOpen(false)}>Erase everything?</ModalTitle>
        <p className="text-sm font-medium leading-relaxed text-dim">
          Every task, location, person and custom column on this device will be gone. Download a backup first if there’s any doubt.
          Type <span className="font-mono font-bold text-danger">ERASE</span> to confirm.
        </p>
        <TextInput value={eraseText} onChange={(e) => setEraseText(e.target.value)} placeholder="ERASE" className="mt-3 font-mono" />
        <div className="mt-4 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => { setEraseOpen(false); setEraseText('') }}>Cancel</Btn>
          <Btn
            variant="danger"
            disabled={eraseText !== 'ERASE'}
            onClick={() => {
              const snap = takeSnapshot()
              eraseAll()
              setEraseOpen(false)
              setEraseText('')
              toast({ kind: 'danger', title: 'Everything erased', undo: () => restoreSnapshot(snap) })
            }}
          >
            <Trash2 size={14} /> Erase it all
          </Btn>
        </div>
      </Modal>

      {/* Tag rename */}
      <Modal open={!!renaming} onClose={() => setRenaming(null)} width={400}>
        <ModalTitle onClose={() => setRenaming(null)}>Rename #{renaming?.tag}</ModalTitle>
        <TextInput
          autoFocus
          value={renaming?.to ?? ''}
          onChange={(e) => setRenaming(renaming ? { ...renaming, to: e.target.value } : null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && renaming && renaming.to.trim()) {
              renameTag(renaming.tag, renaming.to.trim().replace(/^#/, ''))
              setRenaming(null)
            }
          }}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setRenaming(null)}>Cancel</Btn>
          <Btn
            variant="primary"
            disabled={!renaming?.to.trim()}
            onClick={() => {
              if (renaming && renaming.to.trim()) {
                renameTag(renaming.tag, renaming.to.trim().replace(/^#/, ''))
                setRenaming(null)
              }
            }}
          >
            Rename
          </Btn>
        </div>
      </Modal>
    </div>
  )
}
