// Workspace store — server-backed. The ops slices (statuses/categories/people/
// locations/tasks) keep the exact interface the board, list, drawer and import
// views were built against, but every mutation now applies optimistically and
// posts to the API; Server-Sent Events keep all signed-in devices in sync.
import { create } from 'zustand'
import type {
  Category, Loc, Person, Snapshot, Status, Task, ServerTask, Workspace, User,
} from '@/types'
import { ROLE_LABEL } from '@/types'
import { deepClone, nowISO, orderBetween, uid } from '@/lib/utils'
import { del, get as apiGet, patch as apiPatch, post as apiPost, put as apiPut } from '@/lib/api'
import { useUI } from './ui'

const CACHE_KEY = 'portage-ws-cache-v1'

const toastErr = (e: unknown) =>
  useUI.getState().toast({ kind: 'danger', title: 'That didn’t save', detail: e instanceof Error ? e.message : 'Network hiccup — try again' })

const toastInfo = (title: string, detail?: string) => useUI.getState().toast({ kind: 'info', title, detail })

/** Convert a server task row to the ops view shape (nulls → undefined). */
const fromServer = (t: ServerTask): Task => ({
  id: t.id,
  title: t.title,
  notes: t.notes ?? undefined,
  statusId: t.statusId ?? '',
  priority: t.priority,
  locationId: t.locationId ?? undefined,
  assigneeIds: t.assigneeIds,
  due: t.due ?? undefined,
  tags: t.tags,
  checklist: t.checklist,
  activity: t.activity,
  order: t.order,
  createdAt: t.createdAt,
  updatedAt: t.updatedAt ?? t.createdAt,
  completedAt: t.completedAt ?? undefined,
  personal: t.personal,
  creatorId: t.creatorId,
  sourceMeetingId: t.sourceMeetingId,
})

const personOf = (u: User): Person => ({
  id: u.id,
  name: u.name,
  role: u.title ?? ROLE_LABEL[u.role],
  color: u.color ?? '#1E5B45',
})

export interface DataStore {
  // ── Server world ────────────────────────────────────────────────────────────
  ws: Workspace | null
  booted: boolean
  authed: boolean | null
  offline: boolean
  syncing: boolean
  boot: () => Promise<void>
  sync: () => Promise<void>
  logout: () => Promise<void>

  // ── Ops slices (compatible with board/list/drawer/import views) ───────────
  workspaceName: string
  onboarded: boolean
  statuses: Status[]
  categories: Category[]
  people: Person[]
  locations: Loc[]
  tasks: Task[]

  setWorkspaceName: (name: string) => void
  setOnboarded: (v: boolean) => void

  addTask: (
    partial: { title: string } & Partial<Pick<Task, 'notes' | 'statusId' | 'priority' | 'locationId' | 'assigneeIds' | 'due' | 'tags' | 'personal' | 'sourceMeetingId'>>,
  ) => string
  updateTask: (id: string, patch: Partial<Task>) => void
  moveTask: (id: string, statusId: string, beforeOrder?: number, afterOrder?: number) => void
  toggleDone: (id: string) => void
  deleteTasks: (ids: string[]) => void
  duplicateTask: (id: string) => string | undefined
  bulkUpdate: (ids: string[], patch: Partial<Pick<Task, 'statusId' | 'priority' | 'locationId'>> & { addAssignee?: string }) => void

  addCheckItem: (taskId: string, text: string) => void
  toggleCheckItem: (taskId: string, itemId: string) => void
  removeCheckItem: (taskId: string, itemId: string) => void

  addPerson: (p: Omit<Person, 'id'>) => string
  updatePerson: (id: string, patch: Partial<Person>) => void
  deletePerson: (id: string) => void
  addLocation: (l: Omit<Loc, 'id' | 'createdAt'>) => string
  updateLocation: (id: string, patch: Partial<Loc>) => void
  deleteLocation: (id: string) => void
  addCategory: (c: Omit<Category, 'id'>) => string
  updateCategory: (id: string, patch: Partial<Category>) => void
  deleteCategory: (id: string) => void
  addStatus: (s: Omit<Status, 'id'>) => string
  updateStatus: (id: string, patch: Partial<Status>) => void
  deleteStatus: (id: string) => void
  moveStatus: (id: string, dir: -1 | 1) => void

  renameTag: (from: string, to: string) => void
  deleteTag: (tag: string) => void

  importBundle: (bundle: {
    tasks: Omit<Task, 'id' | 'order' | 'createdAt' | 'updatedAt' | 'activity'>[]
    newLocations: Loc[]
    newPeople: Person[]
    newStatuses: Status[]
  }) => void
  loadSample: () => void
  eraseAll: () => void
  exportJSON: () => string
  restoreBackup: (json: string) => { ok: boolean; error?: string }

  takeSnapshot: () => Snapshot
  restoreSnapshot: (s: Snapshot) => void
}

// ── Fire-and-reconcile plumbing ───────────────────────────────────────────────
let es: EventSource | null = null
let syncTimer: number | undefined
const patchTimers = new Map<string, number>()
const patchQueues = new Map<string, Record<string, unknown>>()
const pendingTasks = new Set<string>() // tasks with un-flushed local edits — sync won't clobber them

function fire(p: Promise<unknown>) {
  p.catch((e) => {
    toastErr(e)
    void useData.getState().sync()
  })
}

const serverPatch = (t: Partial<Task>) => {
  const out: Record<string, unknown> = {}
  if ('title' in t) out.title = t.title
  if ('notes' in t) out.notes = t.notes ?? null
  if ('due' in t) out.due = t.due ?? null
  if ('priority' in t) out.priority = t.priority
  if ('locationId' in t) out.locationId = t.locationId ?? null
  if ('assigneeIds' in t) out.assigneeIds = t.assigneeIds
  if ('tags' in t) out.tags = t.tags
  if ('checklist' in t) out.checklist = t.checklist
  if ('order' in t) out.order = t.order
  if ('statusId' in t) out.statusId = t.statusId
  return out
}

/** Queue a PATCH for a task; text-ish edits debounce, structural ones flush now. */
function queueTaskPatch(id: string, patch: Partial<Task>, immediate = false) {
  const body = { ...(patchQueues.get(id) ?? {}), ...serverPatch(patch) }
  patchQueues.set(id, body)
  pendingTasks.add(id)
  window.clearTimeout(patchTimers.get(id))
  const flush = () => {
    const queued = patchQueues.get(id)
    patchQueues.delete(id)
    patchTimers.delete(id)
    if (!queued || Object.keys(queued).length === 0) {
      pendingTasks.delete(id)
      return
    }
    apiPatch(`/tasks/${id}`, queued)
      .catch((e) => {
        toastErr(e)
      })
      .finally(() => {
        pendingTasks.delete(id)
      })
  }
  if (immediate) flush()
  else patchTimers.set(id, window.setTimeout(flush, 450))
}

function connectEvents() {
  if (es) es.close()
  es = new EventSource('/api/events')
  es.addEventListener('sync', () => {
    window.clearTimeout(syncTimer)
    syncTimer = window.setTimeout(() => void useData.getState().sync(), 300)
  })
}

/** Derive the ops-view slices from a workspace payload. */
function derive(ws: Workspace, current?: { tasks: Task[] }) {
  const fresh = ws.tasks.map(fromServer)
  // Keep locally-edited tasks (debounced patches in flight) over server copies
  const tasks = current
    ? fresh.map((t) => (pendingTasks.has(t.id) ? current.tasks.find((c) => c.id === t.id) ?? t : t))
    : fresh
  return {
    ws,
    workspaceName: ws.org.name,
    onboarded: ws.me.onboarded ?? true,
    statuses: [...ws.ops.statuses].sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0)),
    categories: ws.ops.categories,
    people: ws.users.filter((u) => u.active).map(personOf),
    locations: ws.ops.locations.map((l) => ({
      id: l.id, name: l.name, categoryId: l.categoryId ?? undefined,
      zone: l.zone ?? undefined, notes: l.notes ?? undefined, createdAt: l.createdAt,
    })),
    tasks,
  }
}

export const useData = create<DataStore>()((set, get) => ({
  ws: null,
  booted: false,
  authed: null,
  offline: false,
  syncing: false,

  workspaceName: 'Muskoka Woods',
  onboarded: true,
  statuses: [],
  categories: [],
  people: [],
  locations: [],
  tasks: [],

  boot: async () => {
    try {
      const ws = await apiGet<Workspace>('/state')
      localStorage.setItem(CACHE_KEY, JSON.stringify(ws))
      set({ ...derive(ws), authed: true, booted: true, offline: false })
      connectEvents()
    } catch (e: any) {
      if (e?.status === 401) {
        set({ authed: false, booted: true, ws: null })
      } else {
        const cached = localStorage.getItem(CACHE_KEY)
        if (cached) {
          try {
            set({ ...derive(JSON.parse(cached)), authed: true, booted: true, offline: true })
            return
          } catch { /* corrupt cache */ }
        }
        set({ authed: false, booted: true, offline: true })
      }
    }
  },

  sync: async () => {
    if (get().syncing) return
    set({ syncing: true })
    try {
      const ws = await apiGet<Workspace>('/state')
      localStorage.setItem(CACHE_KEY, JSON.stringify(ws))
      set({ ...derive(ws, get()), authed: true, offline: false })
    } catch (e: any) {
      if (e?.status === 401) {
        es?.close()
        set({ authed: false, ws: null })
      } else {
        set({ offline: true })
      }
    } finally {
      set({ syncing: false })
    }
  },

  logout: async () => {
    try { await apiPost('/auth/logout') } catch { /* best effort */ }
    es?.close()
    es = null
    localStorage.removeItem(CACHE_KEY)
    set({ ws: null, authed: false, tasks: [], people: [], locations: [], statuses: [], categories: [] })
  },

  // ── Workspace meta ──────────────────────────────────────────────────────────
  setWorkspaceName: (name) => {
    const next = name.trim() || 'Muskoka Woods'
    if (get().ws?.me.role !== 'admin') {
      toastInfo('Admins rename the workspace', 'Ask People & Culture or IT.')
      return
    }
    set({ workspaceName: next })
    fire(apiPut('/admin/org', { name: next }))
  },
  setOnboarded: (v) => {
    set({ onboarded: v })
    if (v) fire(apiPost('/me/onboarded'))
  },

  // ── Tasks ───────────────────────────────────────────────────────────────────
  addTask: (partial) => {
    const { statuses, tasks } = get()
    const statusId = partial.statusId ?? statuses[0]?.id ?? ''
    const maxOrder = Math.max(0, ...tasks.filter((t) => t.statusId === statusId).map((t) => t.order))
    const id = uid()
    const now = nowISO()
    const task: Task = {
      id,
      title: partial.title.trim(),
      notes: partial.notes,
      statusId,
      priority: partial.priority ?? 1,
      locationId: partial.locationId,
      assigneeIds: partial.assigneeIds ?? [],
      due: partial.due,
      tags: partial.tags ?? [],
      checklist: [],
      activity: [{ ts: now, text: 'Created' }],
      order: maxOrder + 1000,
      createdAt: now,
      updatedAt: now,
      personal: partial.personal ?? false,
      sourceMeetingId: partial.sourceMeetingId ?? null,
    }
    set({ tasks: [...tasks, task] })
    fire(apiPost('/tasks', {
      id,
      title: task.title,
      notes: task.notes ?? null,
      statusId,
      priority: task.priority,
      locationId: task.locationId ?? null,
      assigneeIds: task.assigneeIds,
      due: task.due ?? null,
      tags: task.tags,
      order: task.order,
      personal: task.personal,
      sourceMeetingId: task.sourceMeetingId ?? null,
    }))
    return id
  },

  updateTask: (id, patch) => {
    const { statuses, people } = get()
    const knownPeople = new Set(people.map((p) => p.id))
    if (patch.assigneeIds) patch = { ...patch, assigneeIds: patch.assigneeIds.filter((a) => knownPeople.has(a)) }
    let structural = false
    set((st) => ({
      tasks: st.tasks.map((t) => {
        if (t.id !== id) return t
        let next: Task = { ...t, ...patch }
        const log = (text: string) => {
          next = { ...next, activity: [...next.activity.slice(-49), { ts: nowISO(), text }] }
        }
        if (patch.statusId && patch.statusId !== t.statusId) {
          structural = true
          const s = statuses.find((x) => x.id === patch.statusId)
          log(s?.kind === 'done' ? 'Completed' : `Moved to ${s?.name ?? 'unknown'}`)
          next.completedAt = s?.kind === 'done' ? nowISO() : undefined
        }
        if (patch.assigneeIds) {
          structural = true
          const added = patch.assigneeIds.filter((a) => !t.assigneeIds.includes(a))
          const removed = t.assigneeIds.filter((a) => !patch.assigneeIds!.includes(a))
          for (const a of added) log(`Assigned ${people.find((p) => p.id === a)?.name ?? 'someone'}`)
          for (const a of removed) log(`Unassigned ${people.find((p) => p.id === a)?.name ?? 'someone'}`)
        }
        if ('due' in patch && patch.due !== t.due) log(patch.due ? `Due date set to ${patch.due}` : 'Due date cleared')
        if (patch.priority !== undefined && patch.priority !== t.priority) {
          log(`Priority set to ${['Low', 'Medium', 'High', 'Urgent'][patch.priority]}`)
        }
        return { ...next, updatedAt: nowISO() }
      }),
    }))
    queueTaskPatch(id, patch, structural)
  },

  moveTask: (id, statusId, beforeOrder, afterOrder) => {
    const { statuses } = get()
    const order = orderBetween(beforeOrder, afterOrder)
    set((st) => ({
      tasks: st.tasks.map((t) => {
        if (t.id !== id) return t
        let next: Task = { ...t, order }
        if (statusId !== t.statusId) {
          const s = statuses.find((x) => x.id === statusId)
          next = {
            ...next,
            statusId,
            completedAt: s?.kind === 'done' ? nowISO() : undefined,
            activity: [...t.activity.slice(-49), { ts: nowISO(), text: s?.kind === 'done' ? 'Completed' : `Moved to ${s?.name ?? 'unknown'}` }],
          }
        }
        return { ...next, updatedAt: nowISO() }
      }),
    }))
    queueTaskPatch(id, { statusId, order }, true)
  },

  toggleDone: (id) => {
    const { statuses, tasks } = get()
    const t = tasks.find((x) => x.id === id)
    if (!t) return
    const cur = statuses.find((s) => s.id === t.statusId)
    const target = cur?.kind === 'done'
      ? statuses.find((s) => s.kind !== 'done') ?? statuses[0]
      : statuses.find((s) => s.kind === 'done')
    if (target) get().updateTask(id, { statusId: target.id })
  },

  deleteTasks: (ids) => {
    const drop = new Set(ids)
    set((st) => ({ tasks: st.tasks.filter((t) => !drop.has(t.id)) }))
    for (const id of ids) fire(del(`/tasks/${id}`))
  },

  duplicateTask: (id) => {
    const t = get().tasks.find((x) => x.id === id)
    if (!t) return undefined
    const newId = uid()
    const now = nowISO()
    const copy: Task = {
      ...deepClone(t),
      id: newId,
      title: `${t.title} (copy)`,
      order: t.order + 1,
      createdAt: now,
      updatedAt: now,
      completedAt: undefined,
      activity: [{ ts: now, text: 'Duplicated' }],
      checklist: t.checklist.map((c) => ({ ...c, id: uid(), done: false })),
    }
    set((st) => ({ tasks: [...st.tasks, copy] }))
    fire(apiPost('/tasks', {
      id: newId, title: copy.title, notes: copy.notes ?? null, statusId: copy.statusId,
      priority: copy.priority, locationId: copy.locationId ?? null, assigneeIds: copy.assigneeIds,
      due: copy.due ?? null, tags: copy.tags, checklist: copy.checklist, order: copy.order,
      personal: copy.personal ?? false,
    }))
    return newId
  },

  bulkUpdate: (ids, patch) => {
    for (const id of ids) {
      const t = get().tasks.find((x) => x.id === id)
      if (!t) continue
      const next: Partial<Task> = {}
      if (patch.statusId) next.statusId = patch.statusId
      if (patch.priority !== undefined) next.priority = patch.priority
      if ('locationId' in patch) next.locationId = patch.locationId
      if (patch.addAssignee && !t.assigneeIds.includes(patch.addAssignee)) {
        next.assigneeIds = [...t.assigneeIds, patch.addAssignee]
      }
      if (Object.keys(next).length) get().updateTask(id, next)
    }
  },

  addCheckItem: (taskId, text) => {
    const t = get().tasks.find((x) => x.id === taskId)
    if (!t) return
    get().updateTask(taskId, { checklist: [...t.checklist, { id: uid(), text: text.trim(), done: false }] })
  },
  toggleCheckItem: (taskId, itemId) => {
    const t = get().tasks.find((x) => x.id === taskId)
    if (!t) return
    get().updateTask(taskId, { checklist: t.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)) })
  },
  removeCheckItem: (taskId, itemId) => {
    const t = get().tasks.find((x) => x.id === taskId)
    if (!t) return
    get().updateTask(taskId, { checklist: t.checklist.filter((c) => c.id !== itemId) })
  },

  // ── People (real accounts now — managed in Admin) ──────────────────────────
  addPerson: () => {
    toastInfo('Teammates are real accounts now', 'Admins add people in Admin → People.')
    return ''
  },
  updatePerson: () => toastInfo('Profiles live in People', 'Open someone’s profile to see more.'),
  deletePerson: () => toastInfo('Teammates are real accounts now', 'Admins deactivate people in Admin → People.'),

  // ── Locations ───────────────────────────────────────────────────────────────
  addLocation: (l) => {
    const id = uid()
    set((st) => ({ locations: [...st.locations, { ...l, id, name: l.name.trim(), createdAt: nowISO() }] }))
    fire(apiPost('/locations', { id, name: l.name.trim(), categoryId: l.categoryId ?? null, zone: l.zone ?? null, notes: l.notes ?? null }))
    return id
  },
  updateLocation: (id, patch) => {
    set((st) => ({ locations: st.locations.map((l) => (l.id === id ? { ...l, ...patch } : l)) }))
    const l = get().locations.find((x) => x.id === id)
    if (l) fire(apiPatch(`/locations/${id}`, { name: l.name, categoryId: l.categoryId ?? null, zone: l.zone ?? null, notes: l.notes ?? null }))
  },
  deleteLocation: (id) => {
    set((st) => ({
      locations: st.locations.filter((l) => l.id !== id),
      tasks: st.tasks.map((t) => (t.locationId === id ? { ...t, locationId: undefined } : t)),
    }))
    fire(del(`/locations/${id}`))
  },

  // ── Categories ─────────────────────────────────────────────────────────────
  addCategory: (c) => {
    const id = uid()
    set((st) => ({ categories: [...st.categories, { ...c, id }] }))
    fire(apiPost('/categories', { id, name: c.name, icon: c.icon }))
    return id
  },
  updateCategory: (id, patch) => {
    set((st) => ({ categories: st.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))
    const c = get().categories.find((x) => x.id === id)
    if (c) fire(apiPatch(`/categories/${id}`, { name: c.name, icon: c.icon }))
  },
  deleteCategory: (id) => {
    set((st) => ({
      categories: st.categories.filter((c) => c.id !== id),
      locations: st.locations.map((l) => (l.categoryId === id ? { ...l, categoryId: undefined } : l)),
    }))
    fire(del(`/categories/${id}`))
  },

  // ── Board statuses ──────────────────────────────────────────────────────────
  addStatus: (s) => {
    const id = uid()
    set((st) => ({ statuses: [...st.statuses, { ...s, id }] }))
    fire(apiPost('/statuses', { id, name: s.name, color: s.color, kind: s.kind }))
    return id
  },
  updateStatus: (id, patch) => {
    set((st) => ({ statuses: st.statuses.map((s) => (s.id === id ? { ...s, ...patch } : s)) }))
    const s = get().statuses.find((x) => x.id === id)
    if (s) fire(apiPatch(`/statuses/${id}`, { name: s.name, color: s.color, kind: s.kind }))
  },
  deleteStatus: (id) => {
    const { statuses } = get()
    if (statuses.length <= 1) return
    const fallback = statuses.find((s) => s.id !== id)
    if (!fallback) return
    set((st) => ({
      statuses: st.statuses.filter((s) => s.id !== id),
      tasks: st.tasks.map((t) => (t.statusId === id ? { ...t, statusId: fallback.id } : t)),
    }))
    fire(del(`/statuses/${id}`))
  },
  moveStatus: (id, dir) => {
    const st = get().statuses
    const i = st.findIndex((s) => s.id === id)
    const jdx = i + dir
    if (i < 0 || jdx < 0 || jdx >= st.length) return
    const next = [...st]
    ;[next[i], next[jdx]] = [next[jdx], next[i]]
    set({ statuses: next })
    next.forEach((s, ord) => fire(apiPatch(`/statuses/${s.id}`, { ord })))
  },

  // ── Tags ────────────────────────────────────────────────────────────────────
  renameTag: (from, to) => {
    for (const t of get().tasks.filter((t) => t.tags.includes(from))) {
      get().updateTask(t.id, { tags: Array.from(new Set(t.tags.map((x) => (x === from ? to : x)))) })
    }
  },
  deleteTag: (tag) => {
    for (const t of get().tasks.filter((t) => t.tags.includes(tag))) {
      get().updateTask(t.id, { tags: t.tags.filter((x) => x !== tag) })
    }
  },

  // ── Bulk data ops ───────────────────────────────────────────────────────────
  importBundle: (bundle) => {
    const known = new Set(get().people.map((p) => p.id))
    for (const s of bundle.newStatuses) {
      set((st) => ({ statuses: [...st.statuses, s] }))
      fire(apiPost('/statuses', { id: s.id, name: s.name, color: s.color, kind: s.kind }))
    }
    for (const l of bundle.newLocations) {
      set((st) => ({ locations: [...st.locations, l] }))
      fire(apiPost('/locations', { id: l.id, name: l.name, categoryId: l.categoryId ?? null, zone: l.zone ?? null, notes: l.notes ?? null }))
    }
    let order = Math.max(0, ...get().tasks.map((t) => t.order))
    const now = nowISO()
    for (const t of bundle.tasks) {
      const id = uid()
      order += 1000
      const assignees = t.assigneeIds.filter((a) => known.has(a))
      const task: Task = {
        ...t, id, order, createdAt: now, updatedAt: now,
        assigneeIds: assignees,
        activity: [{ ts: now, text: 'Imported from sheet' }],
        completedAt: get().statuses.find((s) => s.id === t.statusId)?.kind === 'done' ? now : undefined,
      }
      set((st) => ({ tasks: [...st.tasks, task] }))
      fire(apiPost('/tasks', {
        id, title: task.title, notes: task.notes ?? null, statusId: task.statusId, priority: task.priority,
        locationId: task.locationId ?? null, assigneeIds: assignees, due: task.due ?? null, tags: task.tags,
        checklist: task.checklist, order, personal: false,
      }))
    }
    if (bundle.newPeople.length) {
      toastInfo(`${bundle.newPeople.length} unmatched name${bundle.newPeople.length === 1 ? '' : 's'} skipped`, 'Teammates are real accounts — admins add them in Admin → People.')
    }
  },

  loadSample: () => toastInfo('The demo camp lives on the server', 'Admins can reset it in Admin → Data.'),
  eraseAll: () => toastInfo('Erasing moved to Admin → Data', 'Resetting the workspace is an admin action now.'),

  exportJSON: () => {
    const { workspaceName, statuses, categories, people, locations, tasks } = get()
    return JSON.stringify(
      { app: 'portage', version: 2, exportedAt: nowISO(), workspaceName, statuses, categories, people, locations, tasks },
      null,
      2,
    )
  },
  restoreBackup: () => ({ ok: false, error: 'Portage now keeps data on the server — admins can export/reset in Admin → Data.' }),

  // ── Undo (delete-resurrection via client-supplied ids) ─────────────────────
  takeSnapshot: () => {
    const { statuses, categories, people, locations, tasks } = get()
    return deepClone({ statuses, categories, people, locations, tasks })
  },
  restoreSnapshot: (s) => {
    const current = get()
    const curTasks = new Set(current.tasks.map((t) => t.id))
    const curLocs = new Set(current.locations.map((l) => l.id))
    for (const l of s.locations.filter((l) => !curLocs.has(l.id))) {
      set((st) => ({ locations: [...st.locations, l] }))
      fire(apiPost('/locations', { id: l.id, name: l.name, categoryId: l.categoryId ?? null, zone: l.zone ?? null, notes: l.notes ?? null }))
    }
    for (const t of s.tasks.filter((t) => !curTasks.has(t.id))) {
      set((st) => ({ tasks: [...st.tasks, t] }))
      fire(apiPost('/tasks', {
        id: t.id, title: t.title, notes: t.notes ?? null, statusId: t.statusId, priority: t.priority,
        locationId: t.locationId ?? null, assigneeIds: t.assigneeIds, due: t.due ?? null, tags: t.tags,
        checklist: t.checklist, order: t.order, personal: t.personal ?? false,
      }))
    }
  },
}))

// Re-sync on focus / connectivity return
window.addEventListener('focus', () => {
  if (useData.getState().authed) void useData.getState().sync()
})
window.addEventListener('online', () => {
  if (useData.getState().authed) void useData.getState().sync()
})

// ─── Derived helpers (plain functions; call inside components) ────────────────

export function statusKindOf(statuses: Status[], id: string) {
  return statuses.find((s) => s.id === id)?.kind ?? 'open'
}

export function tasksInStatus(tasks: Task[], statusId: string): Task[] {
  return tasks.filter((t) => t.statusId === statusId && !t.personal).sort((a, b) => a.order - b.order)
}

export function allTags(tasks: Task[]): string[] {
  const counts = new Map<string, number>()
  for (const t of tasks) for (const tag of t.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([tag]) => tag)
}

export function tagCounts(tasks: Task[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const t of tasks) for (const tag of t.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return counts
}

/** Run a server mutation, then re-sync; toasts on failure. Returns success. */
export async function act(fn: () => Promise<unknown>, success?: { title: string; detail?: string }): Promise<boolean> {
  try {
    await fn()
    await useData.getState().sync()
    if (success) useUI.getState().toast({ kind: 'success', ...success })
    return true
  } catch (e) {
    toastErr(e)
    return false
  }
}
