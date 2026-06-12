// Server-Sent Events hub — keeps every signed-in browser tab in sync.
// Mutations call ping() and clients re-fetch their workspace (small payloads,
// tiny org — simple beats clever here).
const clients = new Map(); // userId -> Set<res>

export function addClient(userId, res) {
  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId).add(res);
  res.on('close', () => {
    const set = clients.get(userId);
    if (set) {
      set.delete(res);
      if (set.size === 0) clients.delete(userId);
    }
  });
}

function send(res, event, data) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch { /* dead socket — close handler cleans up */ }
}

/** Tell everyone (or specific users) that the workspace changed. */
export function ping(scope = 'sync', { only = null, except = null } = {}) {
  for (const [userId, set] of clients) {
    if (only && !only.includes(userId)) continue;
    if (except && except.includes(userId)) continue;
    for (const res of set) send(res, 'sync', { scope, at: Date.now() });
  }
}

/** Targeted nudge — e.g. "you have a new notification". */
export function notifyUser(userId, payload) {
  const set = clients.get(userId);
  if (!set) return;
  for (const res of set) send(res, 'notify', payload);
}

// Heartbeat keeps proxies from closing idle streams
setInterval(() => {
  for (const set of clients.values()) {
    for (const res of set) {
      try { res.write(': hb\n\n'); } catch { /* ignored */ }
    }
  }
}, 25_000).unref();
