/* Global error tracking & lightweight funnel telemetry with local ring-buffer (PII-free). */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilTelemetry = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';

  const LS_KEY = 'akimli-telemetry-v1';
  const MAX_EVENTS = 100;
  const MAX_ERRORS = 30;

  let handlersInstalled = false;
  let memStore = null;

  const emptySummary = () => ({ ob: 0, ls: 0, lc: 0, lq: 0, rs: 0, rc: 0, sf: 0, err: 0 });

  function sanitizeText(val, max = 140) {
    if (val == null) return '';
    return String(val)
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max);
  }

  function sanitizeProps(props) {
    if (!props || typeof props !== 'object' || Array.isArray(props)) return {};
    const clean = {};
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || typeof v === 'function') continue;
      if (typeof v === 'number') clean[k] = Number.isFinite(v) ? v : 0;
      else if (typeof v === 'boolean') clean[k] = v;
      else clean[k] = sanitizeText(v, 100);
    }
    return clean;
  }

  function readStore() {
    try {
      if (root.localStorage) {
        const raw = root.localStorage.getItem(LS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.events) && Array.isArray(parsed.errors)) {
            memStore = parsed;
            return parsed;
          }
        }
      }
    } catch {}
    return memStore || (memStore = { events: [], errors: [] });
  }

  function writeStore(store) {
    memStore = store;
    try {
      if (root.localStorage) root.localStorage.setItem(LS_KEY, JSON.stringify(store));
    } catch {}
  }

  function normalizeSummary(raw) {
    const out = emptySummary();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const k of Object.keys(out)) {
      const v = raw[k];
      out[k] = Number.isInteger(v) && v >= 0 && v <= 1e7 ? v : 0;
    }
    out.ob = out.ob ? 1 : 0;
    return out;
  }

  function mergeSummary(a, b) {
    const sa = normalizeSummary(a);
    const sb = normalizeSummary(b);
    const out = emptySummary();
    for (const k of Object.keys(out)) out[k] = Math.max(sa[k], sb[k]);
    return out;
  }

  function bumpSummary(summary, eventName) {
    if (!summary || typeof summary !== 'object') return;
    if (eventName === 'onboarding_complete') summary.ob = 1;
    else if (eventName === 'lesson_start') summary.ls = (summary.ls || 0) + 1;
    else if (eventName === 'lesson_complete') summary.lc = (summary.lc || 0) + 1;
    else if (eventName === 'lesson_quit') summary.lq = (summary.lq || 0) + 1;
    else if (eventName === 'review_start') summary.rs = (summary.rs || 0) + 1;
    else if (eventName === 'review_complete') summary.rc = (summary.rc || 0) + 1;
    else if (eventName === 'streak_freeze_buy') summary.sf = (summary.sf || 0) + 1;
    else if (eventName === 'app_error') summary.err = (summary.err || 0) + 1;
  }

  function track(eventName, props = {}, summaryTarget = null) {
    if (!eventName || typeof eventName !== 'string') return null;
    const store = readStore();
    const entry = {
      ev: sanitizeText(eventName, 40),
      ts: Date.now(),
      ...sanitizeProps(props)
    };
    store.events.push(entry);
    if (store.events.length > MAX_EVENTS) store.events = store.events.slice(-MAX_EVENTS);
    if (summaryTarget) bumpSummary(summaryTarget, entry.ev);
    writeStore(store);
    return entry;
  }

  function captureError(err, kind = 'error', extra = {}, summaryTarget = null) {
    const store = readStore();
    const message = sanitizeText(err?.message || err?.reason?.message || err?.reason || err || 'Bilinmeyen hata', 180);
    const file = sanitizeText(extra.file || err?.filename || '', 120);
    const stack = sanitizeText(err?.stack || err?.reason?.stack || '', 260);
    const entry = {
      kind: kind === 'unhandledrejection' ? 'unhandledrejection' : 'error',
      message,
      file,
      line: Number.isInteger(extra.line) ? extra.line : 0,
      col: Number.isInteger(extra.col) ? extra.col : 0,
      stack,
      ts: Date.now()
    };
    store.errors.push(entry);
    if (store.errors.length > MAX_ERRORS) store.errors = store.errors.slice(-MAX_ERRORS);
    writeStore(store);
    track('app_error', { kind: entry.kind, message: entry.message }, summaryTarget);
    return entry;
  }

  function installGlobalHandlers(getSummary) {
    if (handlersInstalled || typeof root.addEventListener !== 'function') return false;
    handlersInstalled = true;
    root.addEventListener('error', e => {
      try {
        captureError(e?.error || e?.message || 'Script error', 'error', {
          file: e?.filename || '',
          line: e?.lineno || 0,
          col: e?.colno || 0
        }, typeof getSummary === 'function' ? getSummary() : null);
      } catch {}
    });
    root.addEventListener('unhandledrejection', e => {
      try {
        captureError(e?.reason || 'Unhandled promise rejection', 'unhandledrejection', {},
          typeof getSummary === 'function' ? getSummary() : null);
      } catch {}
    });
    return true;
  }

  function getFunnelReport() {
    const store = readStore();
    const counts = {};
    for (const ev of store.events) counts[ev.ev] = (counts[ev.ev] || 0) + 1;
    const ls = counts.lesson_start || 0;
    const lc = counts.lesson_complete || 0;
    return {
      totalEvents: store.events.length,
      totalErrors: store.errors.length,
      counts,
      lessonCompletionRate: ls > 0 ? Math.round((lc / ls) * 100) : 0,
      recentErrors: store.errors.slice(-5),
      recentEvents: store.events.slice(-10)
    };
  }

  function clear() {
    writeStore({ events: [], errors: [] });
  }

  function resetForTests() {
    handlersInstalled = false;
    memStore = null;
  }

  return {
    LS_KEY,
    MAX_EVENTS,
    MAX_ERRORS,
    emptySummary,
    normalizeSummary,
    mergeSummary,
    track,
    captureError,
    installGlobalHandlers,
    getFunnelReport,
    clear,
    resetForTests
  };
});
