// Shared server utilities
import crypto from 'node:crypto';

export const uid = (p = 'x') => p + '_' + crypto.randomBytes(7).toString('base64url');

export const now = () => new Date().toISOString();

export const daysFromNow = (n, hour = null) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  if (hour !== null) d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

// Monday (00:00 local) of the week containing `d`, as YYYY-MM-DD
export const weekKey = (d = new Date()) => {
  const dt = new Date(d);
  const day = (dt.getDay() + 6) % 7; // 0 = Monday
  dt.setDate(dt.getDate() - day);
  const y = dt.getFullYear(), m = String(dt.getMonth() + 1).padStart(2, '0'), dd = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};

export const weeksAgoKey = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - 7 * n);
  return weekKey(d);
};

// Deterministic PRNG for seed data
export const mulberry32 = (a) => () => {
  a |= 0; a = (a + 0x6D2B79F5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Password hashing — scrypt (built-in, no native deps)
export const hashPassword = (pw) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return `${salt}:${hash}`;
};

export const verifyPassword = (pw, stored) => {
  try {
    const [salt, hash] = String(stored).split(':');
    const test = crypto.scryptSync(String(pw), salt, 64);
    const real = Buffer.from(hash, 'hex');
    return test.length === real.length && crypto.timingSafeEqual(test, real);
  } catch { return false; }
};

export const newToken = () => crypto.randomBytes(32).toString('base64url');

// HTTP error helper
export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const boom = (status, message) => { throw new HttpError(status, message); };

// Tiny validators
export const str = (v, name, { max = 4000, min = 0, optional = false } = {}) => {
  if (v == null || v === '') {
    if (optional) return null;
    boom(400, `${name} is required`);
  }
  if (typeof v !== 'string') boom(400, `${name} must be text`);
  const t = v.trim();
  if (t.length < min) boom(400, `${name} is too short`);
  if (t.length > max) boom(400, `${name} is too long (max ${max})`);
  return t;
};

export const int = (v, name, { min = -1e9, max = 1e9, optional = false } = {}) => {
  if (v == null || v === '') { if (optional) return null; boom(400, `${name} is required`); }
  const n = Number(v);
  if (!Number.isFinite(n)) boom(400, `${name} must be a number`);
  const i = Math.round(n);
  if (i < min || i > max) boom(400, `${name} out of range`);
  return i;
};

export const oneOf = (v, name, list, { optional = false } = {}) => {
  if (v == null) { if (optional) return null; boom(400, `${name} is required`); }
  if (!list.includes(v)) boom(400, `${name} must be one of: ${list.join(', ')}`);
  return v;
};

export const arr = (v, name, { max = 200, optional = false } = {}) => {
  if (v == null) { if (optional) return []; boom(400, `${name} is required`); }
  if (!Array.isArray(v)) boom(400, `${name} must be a list`);
  if (v.length > max) boom(400, `${name} has too many items`);
  return v;
};

export const ROLE_RANK = { staff: 0, lead: 1, director: 2, admin: 3 };
export const rank = (role) => ROLE_RANK[role] ?? 0;

export const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
export const round1 = (n) => Math.round(n * 10) / 10;
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
