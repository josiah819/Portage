import { q, one } from './db.js';
import { uid, now, newToken, verifyPassword, boom, rank } from './util.js';

const COOKIE = 'portage_sid';
const SESSION_DAYS = 30;

// ── Cookie helpers (no dependency needed) ────────────────────────────────────
export function readCookie(req, name = COOKIE) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function setSessionCookie(req, res, token) {
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.setHeader('Set-Cookie',
    `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure ? '; Secure' : ''}`);
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

// ── Login rate limiting (per-IP, in memory) ──────────────────────────────────
const attempts = new Map();
export function checkRate(ip) {
  const nowMs = Date.now();
  const a = attempts.get(ip) || { count: 0, reset: nowMs + 10 * 60_000 };
  if (nowMs > a.reset) { a.count = 0; a.reset = nowMs + 10 * 60_000; }
  a.count += 1;
  attempts.set(ip, a);
  if (a.count > 25) boom(429, 'Too many attempts — try again in a few minutes');
}

// ── Sessions ─────────────────────────────────────────────────────────────────
export async function createSession(userId, ua = '') {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  await q(`INSERT INTO sessions (token, user_id, created_at, expires_at, ua) VALUES ($1,$2,$3,$4,$5)`,
    [token, userId, now(), expires, String(ua).slice(0, 300)]);
  return token;
}

export async function destroySession(token) {
  if (token) await q(`DELETE FROM sessions WHERE token = $1`, [token]);
}

export async function login(email, password) {
  const user = await one(`SELECT * FROM users WHERE lower(email) = lower($1)`, [String(email || '').trim()]);
  if (!user || !user.active) boom(401, 'Invalid email or password');
  if (!verifyPassword(password, user.pass)) boom(401, 'Invalid email or password');
  return user;
}

// ── Middleware ───────────────────────────────────────────────────────────────
export async function attachUser(req, _res, next) {
  try {
    const token = readCookie(req);
    if (token) {
      const sess = await one(`SELECT * FROM sessions WHERE token = $1`, [token]);
      if (sess && sess.expires_at > now()) {
        const user = await one(`SELECT * FROM users WHERE id = $1 AND active = true`, [sess.user_id]);
        if (user) { req.user = user; req.sessionToken = token; }
      } else if (sess) {
        await destroySession(token);
      }
    }
    next();
  } catch (e) { next(e); }
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(Object.assign(new Error('Sign in required'), { status: 401 }));
  next();
}

export const requireRole = (minRole) => (req, _res, next) => {
  if (!req.user) return next(Object.assign(new Error('Sign in required'), { status: 401 }));
  if (rank(req.user.role) < rank(minRole)) {
    return next(Object.assign(new Error('You need more access for that'), { status: 403 }));
  }
  next();
};

// Simple CSRF shield: state-changing requests must carry our custom header
// (cross-site forms can't add headers; SameSite=Lax blocks cookie on XHR too).
export function csrfGuard(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.headers['x-portage'] !== '1') {
    return next(Object.assign(new Error('Bad request origin'), { status: 403 }));
  }
  next();
}

export async function audit(byId, action, detail = '') {
  await q(`INSERT INTO audit (id, by_id, action, detail, created_at) VALUES ($1,$2,$3,$4,$5)`,
    [uid('aud'), byId, action, String(detail).slice(0, 500), now()]);
}
