// Portage server — serves the API and the built React app from one process.
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initDb } from './db.js';
import { migrate } from './schema.js';
import { isSeeded, seed } from './seed.js';
import { attachUser, csrfGuard } from './auth.js';
import { api } from './api.js';
import { addClient } from './events.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 8080;

async function main() {
  await initDb();
  await migrate();
  if (!(await isSeeded())) {
    if (process.env.SEED_DEMO === 'false') console.log('[seed] skipped (SEED_DEMO=false) — create your first admin via psql');
    else await seed();
  }

  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Security headers (helmet-lite) + API cache policy
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));

  app.use('/api', csrfGuard, attachUser);

  // Live updates stream
  app.get('/api/events', (req, res) => {
    if (!req.user) return res.status(401).json({ error: 'Sign in required' });
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(': connected\n\n');
    addClient(req.user.id, res);
  });

  app.use('/api', api);

  // 404 for unknown API routes (before the SPA fallback)
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  // Static app (production build)
  if (fs.existsSync(DIST)) {
    app.use(express.static(DIST, {
      setHeaders: (res, filePath) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }));
    app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html')));
  } else {
    app.get('/', (_req, res) => res.send('Portage API is running. Build the frontend (npm run build) or use the Vite dev server.'));
  }

  // Central error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    if (status >= 500) console.error('[error]', err);
    res.status(status).json({ error: status >= 500 ? 'Something went wrong on our end' : err.message });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n  Portage is running → http://localhost:${PORT}\n`);
  });
}

main().catch((e) => {
  console.error('Fatal startup error:', e);
  process.exit(1);
});
