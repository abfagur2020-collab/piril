/**
 * PirilTelemetryBridge — Akımlı (Pırıl) Telemetri & Crashlytics Köprüsü
 * - Capacitor Firebase Crashlytics (Capacitor.Plugins.FirebaseCrashlytics) köprüsü
 * - PII içermeyen tanılama JSON raporu: buildDiagnosticReport(telemetry, state)
 * - İsteğe bağlı anonim endpoint'e sendBeacon / fetch gönderimi: flush(endpoint, payload)
 */
(function (root, factory) {
  'use strict';
  var api = factory(typeof globalThis !== 'undefined' ? globalThis : root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilTelemetryBridge = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function (root) {
  'use strict';

  var SUMMARY_KEYS = ['ob', 'ls', 'lc', 'lq', 'rs', 'rc', 'sf', 'err'];
  var FORBIDDEN_KEY_RE = /^(email|e_mail|mail|uid|userid|user_id|name|fullname|displayname|phone|tel|mobile|token|idtoken|accesstoken|refreshtoken|authorization|auth|password|secret|cookie|ip|address|photourl|avatar|location|ad|lakap|prof)$/i;
  var EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
  var JWT_RE = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g;
  var BEARER_RE = /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi;
  var UID_PATH_RE = /(users\/)[A-Za-z0-9_-]{6,}/g;

  function getWin() {
    if (typeof window !== 'undefined' && window) return window;
    if (root && root.window) return root.window;
    return root || {};
  }

  function getCrashlytics() {
    var win = getWin();
    return (win && win.Capacitor && win.Capacitor.Plugins && win.Capacitor.Plugins.FirebaseCrashlytics) || null;
  }

  function scrubText(val, max) {
    if (val == null) return '';
    return String(val)
      .replace(EMAIL_RE, '[email]')
      .replace(JWT_RE, '[token]')
      .replace(BEARER_RE, 'Bearer [token]')
      .replace(UID_PATH_RE, '$1[uid]')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max || 160);
  }

  function sanitizeObj(obj, depth) {
    if (depth > 3 || !obj || typeof obj !== 'object') return {};
    var out = {};
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (FORBIDDEN_KEY_RE.test(k)) continue;
      var v = obj[k];
      if (v === undefined || typeof v === 'function') continue;
      if (typeof v === 'number') out[k] = Number.isFinite(v) ? v : 0;
      else if (typeof v === 'boolean') out[k] = v;
      else if (typeof v === 'string') out[k] = scrubText(v, 140);
      else if (Array.isArray(v)) out[k] = v.slice(0, 20).map(function (x) { return typeof x === 'object' ? sanitizeObj(x, (depth || 0) + 1) : scrubText(x, 80); });
      else out[k] = sanitizeObj(v, (depth || 0) + 1);
    }
    return out;
  }

  async function recordError(err, context) {
    var msg = scrubText(err && err.message ? err.message : String(err || 'Unknown error'), 200);
    var cl = getCrashlytics();
    if (!cl) return { sent: false, reason: 'no_plugin', message: msg };
    try {
      if (context && typeof cl.log === 'function') {
        await cl.log({ message: JSON.stringify(sanitizeObj(context, 0)).slice(0, 240) });
      }
      if (typeof cl.recordException === 'function') {
        await cl.recordException({ message: msg });
      } else if (typeof cl.log === 'function') {
        await cl.log({ message: 'ERR: ' + msg });
      }
      return { sent: true, message: msg };
    } catch (e) {
      return { sent: false, reason: 'plugin_error', message: msg };
    }
  }

  async function logEvent(eventName, props) {
    var name = scrubText(eventName, 40);
    var cleanProps = sanitizeObj(props || {}, 0);
    var cl = getCrashlytics();
    if (!cl || typeof cl.log !== 'function') return { sent: false, reason: 'no_plugin', event: name };
    try {
      await cl.log({ message: name + ' ' + JSON.stringify(cleanProps).slice(0, 200) });
      return { sent: true, event: name };
    } catch (_) {
      return { sent: false, reason: 'plugin_error', event: name };
    }
  }

  function buildDiagnosticReport(telemetry, state) {
    var win = getWin();
    var cap = win && win.Capacitor ? win.Capacitor : null;
    var platform = cap && typeof cap.getPlatform === 'function' ? cap.getPlatform() : 'web';
    var summary = {};
    var rawTel = (state && state.tel) || (telemetry && telemetry.summary) || {};
    for (var i = 0; i < SUMMARY_KEYS.length; i++) {
      var k = SUMMARY_KEYS[i];
      var v = rawTel[k];
      summary[k] = Number.isInteger(v) && v >= 0 ? v : 0;
    }

    var snap = telemetry && typeof telemetry.getSnapshot === 'function' ? telemetry.getSnapshot() : (telemetry || {});
    var recentErrors = Array.isArray(snap.errors)
      ? snap.errors.slice(-15).map(function (e) {
          return {
            ts: Number(e && e.ts) || 0,
            src: scrubText(e && e.src, 30),
            msg: scrubText(e && e.msg, 140)
          };
        })
      : [];

    var recentEvents = Array.isArray(snap.events)
      ? snap.events.slice(-20).map(function (ev) { return sanitizeObj(ev, 0); })
      : [];

    return {
      schema: 'akimli-diag-v1',
      generatedAt: new Date().toISOString(),
      platform: scrubText(platform, 20),
      summary: summary,
      progress: {
        xp: state && Number.isInteger(state.xp) ? state.xp : 0,
        doneLessons: state && state.done && typeof state.done === 'object' ? Object.keys(state.done).length : 0,
        reviewBoxSize: state && state.box && typeof state.box === 'object' ? Object.keys(state.box).length : 0,
        streak: state && Number.isInteger(state.streak) ? state.streak : 0
      },
      recentErrors: recentErrors,
      recentEvents: recentEvents
    };
  }

  async function flush(endpoint, payload) {
    if (!endpoint || typeof endpoint !== 'string') return { ok: false, reason: 'no_endpoint' };
    var body = JSON.stringify(sanitizeObj(payload || {}, 0));
    var win = getWin();
    var nav = (win && win.navigator) || (typeof navigator !== 'undefined' ? navigator : null);
    if (nav && typeof nav.sendBeacon === 'function') {
      try {
        var blob = typeof Blob === 'function' ? new Blob([body], { type: 'application/json' }) : body;
        if (nav.sendBeacon(endpoint, blob)) return { ok: true, via: 'beacon' };
      } catch (_) {}
    }
    var fetchFn = (win && typeof win.fetch === 'function' && win.fetch.bind(win)) || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) return { ok: false, reason: 'no_transport' };
    try {
      var res = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body,
        keepalive: true
      });
      return { ok: Boolean(res && res.ok), via: 'fetch', status: res ? res.status : 0 };
    } catch (_) {
      return { ok: false, reason: 'network_error' };
    }
  }

  return {
    recordError: recordError,
    logEvent: logEvent,
    buildDiagnosticReport: buildDiagnosticReport,
    flush: flush,
    scrubText: scrubText
  };
}));
