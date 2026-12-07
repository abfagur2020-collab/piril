/* Capacitor Haptics + Web Vibration API abstraction with reduced-motion & user setting guards. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilHaptics = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';

  const IMPACT_MS = { light: 8, medium: 14, heavy: 24 };
  const NOTIFY_PATTERNS = {
    success: [12],
    warning: [15, 45, 15],
    error: [20, 40, 20]
  };
  const EVENT_MAP = {
    tap: ['impact', 'light'],
    key: ['impact', 'light'],
    select: ['impact', 'light'],
    correct: ['notify', 'success'],
    wrong: ['notify', 'error'],
    locked: ['vibrate', 25],
    chest: ['vibrate', [10, 40, 10]],
    streak: ['vibrate', [15, 60, 15, 60, 30]],
    lesson_complete: ['vibrate', [15, 50, 25]]
  };

  function getCapacitorHaptics() {
    try { return root.Capacitor?.Plugins?.Haptics || null; } catch { return null; }
  }

  function isReducedMotion() {
    try { return !!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; } catch { return false; }
  }

  function canTrigger(opts = {}) {
    if (opts.enabled === false) return false;
    if (!opts.ignoreReducedMotion && isReducedMotion()) return false;
    return true;
  }

  function webVibrate(pattern) {
    try {
      const vib = root.navigator?.vibrate;
      if (typeof vib === 'function') {
        vib.call(root.navigator, pattern);
        return true;
      }
    } catch {}
    return false;
  }

  function impact(style = 'light', opts = {}) {
    if (!canTrigger(opts)) return false;
    const cap = getCapacitorHaptics();
    const norm = style === 'heavy' ? 'HEAVY' : style === 'medium' ? 'MEDIUM' : 'LIGHT';
    if (cap && typeof cap.impact === 'function') {
      try {
        Promise.resolve(cap.impact({ style: norm })).catch(() => {});
        return true;
      } catch {}
    }
    return webVibrate(IMPACT_MS[style] || IMPACT_MS.light);
  }

  function notification(type = 'success', opts = {}) {
    if (!canTrigger(opts)) return false;
    const cap = getCapacitorHaptics();
    const norm = type === 'error' ? 'ERROR' : type === 'warning' ? 'WARNING' : 'SUCCESS';
    if (cap && typeof cap.notification === 'function') {
      try {
        Promise.resolve(cap.notification({ type: norm })).catch(() => {});
        return true;
      } catch {}
    }
    return webVibrate(NOTIFY_PATTERNS[type] || NOTIFY_PATTERNS.success);
  }

  function vibrate(pattern, opts = {}) {
    if (!canTrigger(opts)) return false;
    const cap = getCapacitorHaptics();
    if (cap && typeof cap.vibrate === 'function') {
      const duration = Array.isArray(pattern)
        ? pattern.reduce((a, b) => a + (Number(b) || 0), 0)
        : Math.max(5, Number(pattern) || 10);
      try {
        Promise.resolve(cap.vibrate({ duration })).catch(() => {});
        return true;
      } catch {}
    }
    return webVibrate(pattern);
  }

  function trigger(eventName, opts = {}) {
    const spec = EVENT_MAP[eventName];
    if (!spec) return vibrate(typeof eventName === 'number' || Array.isArray(eventName) ? eventName : 8, opts);
    if (spec[0] === 'impact') return impact(spec[1], opts);
    if (spec[0] === 'notify') return notification(spec[1], opts);
    return vibrate(spec[1], opts);
  }

  return {
    IMPACT_MS,
    NOTIFY_PATTERNS,
    EVENT_MAP,
    isNative: () => !!getCapacitorHaptics(),
    isReducedMotion,
    canTrigger,
    impact,
    notification,
    vibrate,
    trigger
  };
});
