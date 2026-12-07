/* Offline-first content cache & conflict-free sync queue (IndexedDB + localStorage fallback). */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilOfflineSync = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';

  const DB_NAME = 'akimli-offline-v1';
  const DB_VER = 1;
  const STORES = { CONTENT: 'content', QUEUE: 'sync_queue', TELEMETRY: 'telemetry' };
  const LS_QUEUE = 'akimli-sync-queue-v1';
  const LS_META = 'akimli-content-meta-v1';
  const MAX_QUEUE_EVENTS = 25;

  let dbPromise = null;
  let flushPromise = null;
  let memQueue = null;
  let memMeta = null;
  let revSeq = 0;

  function safeStorageGet(key) {
    try { return root.localStorage ? root.localStorage.getItem(key) : null; } catch { return null; }
  }

  function safeStorageSet(key, val) {
    try { if (root.localStorage) { root.localStorage.setItem(key, val); return true; } } catch {}
    return false;
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    if (!root.indexedDB || typeof root.indexedDB.open !== 'function') {
      return Promise.resolve(null);
    }
    dbPromise = new Promise(resolve => {
      try {
        const req = root.indexedDB.open(DB_NAME, DB_VER);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORES.CONTENT)) db.createObjectStore(STORES.CONTENT, { keyPath: 'key' });
          if (!db.objectStoreNames.contains(STORES.QUEUE)) db.createObjectStore(STORES.QUEUE, { keyPath: 'id' });
          if (!db.objectStoreNames.contains(STORES.TELEMETRY)) db.createObjectStore(STORES.TELEMETRY, { keyPath: 'key' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => { dbPromise = null; resolve(null); };
        req.onblocked = () => resolve(null);
      } catch {
        dbPromise = null;
        resolve(null);
      }
    });
    return dbPromise;
  }

  function idbTx(storeName, mode, fn) {
    return openDb().then(db => {
      if (!db) return null;
      return new Promise(resolve => {
        try {
          const tx = db.transaction(storeName, mode);
          const store = tx.objectStore(storeName);
          const res = fn(store);
          tx.oncomplete = () => resolve(res && 'result' in res ? res.result : true);
          tx.onerror = () => resolve(null);
          tx.onabort = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    });
  }

  function idbPut(storeName, value) {
    return idbTx(storeName, 'readwrite', store => store.put(value));
  }

  function idbGet(storeName, key) {
    return openDb().then(db => {
      if (!db) return null;
      return new Promise(resolve => {
        try {
          const tx = db.transaction(storeName, 'readonly');
          const req = tx.objectStore(storeName).get(key);
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    });
  }

  function idbReplaceQueue(items) {
    return idbTx(STORES.QUEUE, 'readwrite', store => {
      store.clear();
      for (const item of items) store.put(item);
      return null;
    });
  }

  function fnv1a(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  function computeContentVersion(bundle) {
    const sig = JSON.stringify({
      u: bundle.units?.length || 0,
      l: bundle.lessons?.length || 0,
      q: bundle.questions ? Object.keys(bundle.questions).length : 0,
      t: bundle.terms?.length || 0,
      ids: bundle.lessons ? bundle.lessons.map(x => x.id + ':' + (x.qs?.length || 0)) : []
    });
    return 'v1-' + fnv1a(sig);
  }

  function getContentMeta() {
    const raw = safeStorageGet(LS_META);
    if (raw) {
      try { return JSON.parse(raw); } catch {}
    }
    return memMeta;
  }

  async function seedContent(payload) {
    if (!payload || typeof payload !== 'object') return null;
    const units = Array.isArray(payload.units) ? payload.units : [];
    const lessons = Array.isArray(payload.lessons) ? payload.lessons : [];
    const questions = payload.questions && typeof payload.questions === 'object' ? payload.questions : {};
    const terms = Array.isArray(payload.terms) ? payload.terms : [];
    const circuits = {};
    for (const [id, q] of Object.entries(questions)) {
      if (q && (q.c || q.b || q.sim)) circuits[id] = { c: q.c || null, b: q.b || null, sim: q.sim || null, fl: q.fl ?? null };
    }
    const version = computeContentVersion({ units, lessons, questions, terms });
    const prev = getContentMeta();
    const meta = {
      version,
      unitCount: units.length,
      lessonCount: lessons.length,
      questionCount: Object.keys(questions).length,
      circuitCount: Object.keys(circuits).length,
      termCount: terms.length,
      cachedAt: prev?.version === version && prev?.cachedAt ? prev.cachedAt : Date.now()
    };
    memMeta = meta;
    safeStorageSet(LS_META, JSON.stringify(meta));
    if (prev?.version === version) {
      const existing = await idbGet(STORES.CONTENT, 'bundle');
      if (existing && existing.version === version) return meta;
    }
    await idbPut(STORES.CONTENT, {
      key: 'bundle',
      ...meta,
      units,
      lessons: lessons.map(l => ({ id: l.id, unit: l.unit, name: l.name, z: l.z, qCount: l.qs?.length || 0 })),
      questions,
      circuits,
      terms
    });
    return meta;
  }

  async function getCachedContent() {
    return idbGet(STORES.CONTENT, 'bundle');
  }

  function readQueueRaw() {
    const raw = safeStorageGet(LS_QUEUE);
    if (raw !== null) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memQueue = parsed;
          return parsed;
        }
      } catch {}
      memQueue = [];
      safeStorageSet(LS_QUEUE, '[]');
      return [];
    }
    return Array.isArray(memQueue) ? memQueue : [];
  }

  function writeQueueRaw(items) {
    memQueue = items;
    safeStorageSet(LS_QUEUE, JSON.stringify(items));
    idbReplaceQueue(items);
  }

  function sanitizeQueueItem(item) {
    if (!item || typeof item !== 'object') return null;
    if (typeof item.op !== 'string' || !Number.isFinite(item.rev)) return null;
    return {
      id: typeof item.id === 'string' ? item.id : `q-${item.rev}`,
      rev: item.rev,
      op: item.op,
      day: Number.isInteger(item.day) ? item.day : 0,
      ts: Number.isFinite(item.ts) ? item.ts : Date.now(),
      payload: item.payload ?? null,
      attempts: Number.isInteger(item.attempts) && item.attempts >= 0 ? item.attempts : 0,
      lastError: typeof item.lastError === 'string' ? item.lastError.slice(0, 120) : ''
    };
  }

  function getPending() {
    return readQueueRaw().map(sanitizeQueueItem).filter(Boolean);
  }

  function peekCount() {
    return getPending().length;
  }

  function nextRev(existing) {
    const maxExisting = existing.reduce((m, x) => Math.max(m, x.rev || 0), 0);
    revSeq = Math.max(revSeq + 1, maxExisting + 1, Date.now());
    return revSeq;
  }

  function coalesceQueue(items, newItem) {
    const events = items.filter(x => x.op !== 'state_snapshot');
    if (newItem.op === 'state_snapshot') {
      return [...events.slice(-(MAX_QUEUE_EVENTS - 1)), newItem];
    }
    const snapshots = items.filter(x => x.op === 'state_snapshot').slice(-1);
    const mergedEvents = [...events, newItem].slice(-(MAX_QUEUE_EVENTS - snapshots.length));
    return [...mergedEvents, ...snapshots].sort((a, b) => a.rev - b.rev);
  }

  function requestBackgroundSync() {
    try {
      if (root.navigator?.serviceWorker?.ready) {
        root.navigator.serviceWorker.ready.then(reg => {
          reg?.sync?.register?.('akimli-sync').catch(() => {});
        }).catch(() => {});
      }
    } catch {}
  }

  function enqueue(op, payload, meta = {}) {
    const cur = getPending();
    const rev = nextRev(cur);
    const item = {
      id: `${op}-${rev}`,
      rev,
      op: String(op || 'state_snapshot'),
      day: Number.isInteger(meta.day) ? meta.day : 0,
      ts: Number.isFinite(meta.ts) ? meta.ts : Date.now(),
      payload: payload ?? null,
      attempts: 0,
      lastError: ''
    };
    const next = coalesceQueue(cur, item);
    writeQueueRaw(next);
    requestBackgroundSync();
    return item;
  }

  function ackUpTo(rev) {
    const cur = getPending();
    const rest = cur.filter(x => x.rev > rev);
    writeQueueRaw(rest);
    return rest.length;
  }

  function clearQueue() {
    writeQueueRaw([]);
  }

  async function hydrateFromIdb() {
    const lsQueue = getPending();
    if (lsQueue.length) return lsQueue;
    const db = await openDb();
    if (!db) return [];
    const fromIdb = await new Promise(resolve => {
      try {
        const tx = db.transaction(STORES.QUEUE, 'readonly');
        const req = tx.objectStore(STORES.QUEUE).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
    const clean = fromIdb.map(sanitizeQueueItem).filter(Boolean).sort((a, b) => a.rev - b.rev);
    if (clean.length) {
      memQueue = clean;
      safeStorageSet(LS_QUEUE, JSON.stringify(clean));
    }
    return clean;
  }

  async function flush(opts) {
    if (flushPromise) return flushPromise;
    flushPromise = (async () => {
      const queue = getPending();
      if (!queue.length) return { flushed: 0, pending: 0, skipped: false };
      if (!opts?.isOnline || !opts?.canSync || typeof opts?.syncFn !== 'function') {
        return { flushed: 0, pending: queue.length, skipped: true };
      }
      const targetRev = queue[queue.length - 1].rev;
      try {
        await opts.syncFn(queue);
        const remaining = ackUpTo(targetRev);
        return { flushed: queue.length, pending: remaining, skipped: false, rev: targetRev };
      } catch (err) {
        const msg = String(err?.message || err || 'sync_failed').slice(0, 120);
        const updated = getPending().map(item => item.rev <= targetRev
          ? { ...item, attempts: item.attempts + 1, lastError: msg }
          : item);
        writeQueueRaw(updated);
        return { flushed: 0, pending: updated.length, skipped: false, error: msg };
      }
    })().finally(() => {
      flushPromise = null;
    });
    return flushPromise;
  }

  function resetForTests() {
    dbPromise = null;
    flushPromise = null;
    memQueue = null;
    memMeta = null;
    revSeq = 0;
  }

  return {
    DB_NAME,
    STORES,
    LS_QUEUE,
    LS_META,
    seedContent,
    getContentMeta,
    getCachedContent,
    enqueue,
    getPending,
    peekCount,
    ackUpTo,
    clearQueue,
    hydrateFromIdb,
    flush,
    computeContentVersion,
    resetForTests
  };
});
