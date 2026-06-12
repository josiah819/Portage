// Database layer — real PostgreSQL in production, pg-mem for dependency-free local dev.
// All dates are stored as ISO-8601 text and all nested structures as JSON text,
// which keeps every query trivially portable and lets the app do its (tiny-org-sized)
// aggregation in JS where it is easy to test and reason about.
let pool = null;
let memDb = null;

const MEM = process.env.DB === 'memory';

export async function initDb() {
  if (MEM) {
    const { newDb } = await import('pg-mem');
    memDb = newDb();
    const adapter = memDb.adapters.createPg();
    pool = new adapter.Pool();
    console.log('[db] using in-memory Postgres (pg-mem) — dev mode, data is not persisted');
    return;
  }
  const { default: pg } = await import('pg');
  const url = process.env.DATABASE_URL
    || `postgres://${process.env.POSTGRES_USER || 'summit'}:${process.env.POSTGRES_PASSWORD || 'summit'}@${process.env.POSTGRES_HOST || 'db'}:${process.env.POSTGRES_PORT || 5432}/${process.env.POSTGRES_DB || 'summit'}`;
  pool = new pg.Pool({ connectionString: url, max: 10 });

  // Wait for Postgres to accept connections (compose may start us in parallel with the db)
  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      await pool.query('SELECT 1');
      console.log('[db] connected to PostgreSQL');
      return;
    } catch (e) {
      if (Date.now() > deadline) throw new Error('Could not reach PostgreSQL: ' + e.message);
      await new Promise((r) => setTimeout(r, 1500));
      console.log('[db] waiting for PostgreSQL…');
    }
  }
}

export const q = async (sql, params = []) => {
  const res = await pool.query(sql, params);
  return res.rows;
};

export const one = async (sql, params = []) => (await q(sql, params))[0] || null;

// JSON column helpers — values are stored as text
export const j = (v) => JSON.stringify(v ?? null);
export const pj = (v, fallback = null) => {
  if (v == null) return fallback;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch { return fallback; }
};

export async function closeDb() { try { await pool?.end(); } catch {} }
