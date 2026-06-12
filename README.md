# Portage 🌲

**People development + camp operations for Muskoka Woods full-time staff — self-hosted, in one box.**

*por·tage — the trail where you carry the canoe between lakes. Here, people and their work get carried from **someday** to **done**.*

Portage combines a full people-development platform (1:1s, goals, feedback, recognition, surveys, reviews, learning) with a camp operations HQ (kanban board, locations database, sheet import) — all running on your own hardware with PostgreSQL, real accounts, roles, and live sync between devices.

---

## Quick start (Docker)

Portage publishes **no host ports** — it plugs into a shared [Caddy](https://github.com/lucaslorentz/caddy-docker-proxy) reverse proxy over an external Docker network named `web`:

```bash
docker network create web        # once per host, if it doesn't exist yet
cp .env.example .env             # change POSTGRES_PASSWORD!
docker compose up -d --build
```

The proxy picks the app up automatically from its labels and serves it at **`https://portage.10.0.12.189.nip.io`** (change the host by editing the `caddy:` label in `docker-compose.yml`). Sign in:

| Persona | Email | Role |
|---|---|---|
| Avery Brooks | `avery@muskokawoods.test` | **Admin** — everything incl. Admin console |
| Elliot Hale | `elliot@muskokawoods.test` | Director (CEO) — org-wide insights |
| Hannah MacLean | `hannah@muskokawoods.test` | Team Lead — team insights, reviews for reports |
| Jake Larkin | `jake@muskokawoods.test` | Team Lead |
| Dre Whitfield | `dre@muskokawoods.test` | Staff |
| Maya Castillo | `maya@muskokawoods.test` | Staff |

**Password for every demo account: `woods2026`** (27 seeded staff across 9 departments).

### Proxmox LXC notes

Running Docker inside an LXC container works great — just enable these on the LXC (Options → Features):

- ✅ `nesting=1`
- ✅ `keyctl=1`

Then install Docker + Compose inside the container as usual. An unprivileged LXC with 2 vCPU / 2 GB RAM is plenty.

---

## What's inside

### Grow (people development)
- **Home** — time-aware dashboard: weekly pulse check-in, next 1:1, open tasks, goals, fresh kudos, camp mood trend, and a team table for leaders (1:1 cadence, goals at risk, recognition gaps).
- **1:1 Meetings** — schedule with agenda templates, shared talking points (check off as you go), action items that land in My Tasks, shared + private notes (autosaved), wrap-up summaries, recurring cadence with rollover of unfinished points, `.ics` calendar export.
- **Goals** — org → team → personal alignment, key results with auto-progress, check-in trail with status (on track / behind / at risk / achieved), confetti when you summit.
- **Feedback** — request feedback from multiple people with prompt presets, respond/decline inbox, give unsolicited praise/growth feedback, optional leader visibility.
- **Kudos** — recognition wall tied to your org values, emoji reactions, monthly leaderboards, values distribution.
- **Surveys & Pulse** — weekly anonymous pulse (mood + eNPS + comment) from the dashboard; full engagement surveys with category scoring, department heatmap, anonymous comments. **k-anonymity enforced server-side: groups under 3 never show numbers.**
- **Reviews** — review cycles with self + leader assessments, six competencies, side-by-side comparison once both submit, director progress tracking.
- **Learning** — course library (six seeded courses incl. required Safeguarding), module-by-module progress, leads can assign courses, completion tracking.
- **My Tasks** — personal action items + ops assignments in one list, quick-add, due buckets, undo on delete.

### Camp (operations)
- **Community** — announcements (directors), prayer & praise board with reactions/comments (optional anonymity), staff events with calendar export, birthdays & work anniversaries.
- **Ops Board / Tasks / Locations** — drag-friendly kanban, slice-anyway task list, 18 seeded camp locations with zones and categories, checklists, tags, priorities, activity journals.
- **Sheet import** — paste the old Google Sheet and Portage translates columns into tasks and locations.

### Organization
- **People** — searchable directory, org chart, rich profiles (DISC, Enneagram, strengths, "how to work with me", fun facts, kudos shelf, goals).
- **Insights** (leads+) — engagement, eNPS spectrum, mood trend, 1:1 consistency with named gaps, goals at risk, recognition gaps, learning compliance. Team / department / org scopes by role.
- **Admin** (admins) — **one-click feature toggles** (hide any module for the whole workspace instantly), people & role management (create accounts, change roles/managers, reset passwords, deactivate), org settings (name, values, departments), JSON export, demo reset, audit log.

### Platform
- **PWA** — installable, offline shell + last-synced snapshot, iPhone-notch-safe layout, bottom tab bar on mobile, home-screen shortcuts.
- **Live sync** — server-sent events keep every signed-in device fresh (toggle a feature on your laptop, watch it vanish on your phone).
- **Roles** — Staff → Team Lead → Director → Admin, enforced server-side on every endpoint.
- **Command palette** — `Ctrl/⌘ K` jumps anywhere, finds anyone.
- **Dark mode** — auto/light/dark with no flash on load.

---

## Configuration

Everything is in `.env` (see `.env.example`):

| Variable | Default | What it does |
|---|---|---|
| `APP_PORT` | `8080` | Host port |
| `TZ` | `America/Toronto` | Container timezone (pulse weeks, dates) |
| `POSTGRES_PASSWORD` | `change-me-please` | **Change this** |
| `SEED_DEMO` | `true` | Seed the demo workspace on first boot |
| `DEMO_LOGINS` | `true` | Show one-tap personas on the login page |
| `DEMO_PASSWORD` | `woods2026` | Password for seeded accounts |

### Going real (not a demo)

1. Set `DEMO_LOGINS=false` to remove the persona buttons from the login page.
2. Sign in as Avery → **Admin → People**: create real accounts (each gets a temp password you set), fix reporting lines, then deactivate the demo crew — or simply rename/repurpose the seeded accounts.
3. Prefer a totally clean slate? `docker compose down -v`, set `SEED_DEMO=false`, and create your first admin row directly in Postgres.

### Backups

Data lives in the `pgdata` Docker volume.

```bash
docker exec portage-db pg_dump -U portage portage > portage-backup.sql
```

Restore with `cat portage-backup.sql | docker exec -i portage-db psql -U portage portage`. The Admin → Data tab also exports everything as JSON (passwords excluded).

### Reverse proxy & HTTPS

This compose file is built to sit behind a shared **caddy-docker-proxy** instance on the external `web` network. The `app` service carries the routing labels:

```yaml
labels:
  caddy: portage.10.0.12.189.nip.io
  caddy.reverse_proxy: "{{upstreams 8080}}"
```

Caddy terminates TLS and forwards over the Docker network — the app trusts `X-Forwarded-Proto`, so session cookies are marked `Secure` automatically and the PWA (service worker, install-to-home-screen) works over the proxy's HTTPS. Only the `app` service joins `web`; PostgreSQL stays on `internal` and is never reachable from the proxy or the host.

To serve a different hostname, edit the `caddy:` label. No standalone proxy? Add a temporary `ports: ["8080:8080"]` to the `app` service for plain-HTTP LAN access (offline mode and install need the secure context the proxy provides).

---

## Development

```bash
# Postgres for dev
docker run -d --name portage-dev-db -e POSTGRES_USER=portage -e POSTGRES_PASSWORD=portage \
  -e POSTGRES_DB=portage -p 5434:5432 postgres:16-alpine

# API server (terminal 1)
DATABASE_URL=postgres://portage:portage@localhost:5434/portage npm run dev:server

# Vite with hot reload (terminal 2) — proxies /api to :8080
npm run dev
```

`npm run build` type-checks and bundles to `dist/`, which the server serves in production.

### Stack

- **Frontend:** React 18 + TypeScript + Vite + Tailwind, zustand, framer-motion, lucide. No router — a view store drives navigation (PWA-friendly).
- **Backend:** Node 22 + Express, session auth (scrypt + httpOnly cookies, CSRF header guard, login rate-limiting), SSE for live sync.
- **Database:** PostgreSQL 16. Schema auto-migrates on boot; demo seed runs only when empty.
- **Container:** multi-stage build, non-root user, healthchecked.

### Project map

```
server/          Express API, schema, seed, auth, insights (k-anonymity)
src/views/       19 views — Grow suite + Camp ops + Login/Admin
src/components/  UI kit, layout, palette, drawers, charts
src/store/       data.ts (server-backed workspace) · ui.ts (nav/theme)
public/          PWA manifest, service worker, icons
tools/           icon generator (PowerShell)
legacy/          earlier prototypes kept for reference
```

---

Built with care for the crew at the Woods. Paddle in sync. 🛶
