/* Daily reminder time parsing, scheduling & Capacitor LocalNotifications / Web Notification bridge. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilReminders = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';

  const DEFAULT_TIME = '20:00';
  const CAP_ID = 1001, GECE_ID = 1002, GECE_SAAT = 22;
  let webTimer = 0, geceSon = '';

  function parseTime(str) {
    if (typeof str === 'string') {
      const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(str.trim());
      if (m) return { hour: +m[1], minute: +m[2], text: `${m[1]}:${m[2]}` };
    }
    return { hour: 20, minute: 0, text: DEFAULT_TIME };
  }

  function isValidTime(str) {
    return typeof str === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.test(str.trim());
  }

  function getCapacitorLocalNotifications() {
    try { return root.Capacitor?.Plugins?.LocalNotifications || null; } catch { return null; }
  }

  function nextTriggerAt(remTime, now = new Date(), goalMetToday = false, remFreq = 1) {
    if (!remFreq) return null;
    const { hour, minute } = parseTime(remTime);
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
    const stepDays = remFreq === 2 ? 2 : 1;
    if (goalMetToday || target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + stepDays);
    }
    return target;
  }

  function clearWebTimer() {
    if (webTimer) {
      root.clearTimeout(webTimer);
      webTimer = 0;
    }
  }

  async function cancel() {
    clearWebTimer();
    const ln = getCapacitorLocalNotifications();
    if (ln && typeof ln.cancel === 'function') {
      geceSon = '';
      try { await ln.cancel({ notifications: [{ id: CAP_ID }, { id: GECE_ID }] }); } catch {}
    }
    return true;
  }

  async function scheduleNative(ln, opts) {
    const { hour, minute } = parseTime(opts.remTime);
    if (typeof ln.checkPermissions === 'function' && typeof ln.requestPermissions === 'function') {
      const st = await ln.checkPermissions();
      if (st?.display !== 'granted' && opts.ask) {
        const req = await ln.requestPermissions();
        if (req?.display !== 'granted') return req?.display === 'denied' ? 'red' : 'sor';
      } else if (st?.display && st.display !== 'granted') {
        return st.display === 'denied' ? 'red' : 'sor';
      }
    }
    await ln.cancel?.({ notifications: [{ id: CAP_ID }] }).catch(() => {});
    if (!opts.rem) return 'off';
    const body = opts.body || 'Bugünkü elektronik dersin seni bekliyor. 3 dakikan var mı?';
    await ln.schedule({
      notifications: [{
        id: CAP_ID,
        title: 'Akımlı',
        body,
        schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true }
      }]
    });
    return 'capacitor';
  }

  function scheduleWebInApp(opts) {
    clearWebTimer();
    if (!opts.rem) return null;
    const now = opts.now || new Date();
    const next = nextTriggerAt(opts.remTime, now, !!opts.goalMetToday, opts.rem);
    if (!next) return null;
    const delay = next.getTime() - now.getTime();
    if (delay > 0 && delay <= 24 * 3600 * 1000 && typeof opts.onFire === 'function') {
      webTimer = root.setTimeout(() => {
        webTimer = 0;
        try { opts.onFire(next); } catch {}
      }, delay);
    }
    return next;
  }

  /* Gece seri uyarısı (yalnız Android uygulaması; web'de sunucu gönderir): tek seferlik, 22.00. Bugün çalışılmadıysa bugüne,
     çalışıldıysa yarına kurulur. Her kayıtta çağrılır, durum değişmediyse hiçbir şey yapmaz. streak: canlı seri,
     freeze: hak var ve dün çalışıldı, yani seri bu gece bitmez (metin sunucudakiyle aynı: .github/hatirlat/gonder.mjs). */
  async function geceKur({ rem, gece, streak, freeze, active, now = new Date() }) {
    const ln = getCapacitorLocalNotifications();
    if (!ln || typeof ln.schedule !== 'function') return null;
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (active ? 1 : 0), GECE_SAAT);
    const kur = !!rem && !!gece && streak >= 2 && at > now, key = kur ? [+at, streak, !!freeze].join() : 'yok';
    if (key === geceSon) return null;
    if (kur && typeof ln.checkPermissions === 'function' && (await ln.checkPermissions())?.display !== 'granted') return null;
    geceSon = key;
    try {
      await ln.cancel({ notifications: [{ id: GECE_ID }] });
      if (!kur) return null;
      const body = freeze ? `Bugün boş geçerse ${streak} günlük serin dondurma hakkını harcar. Tek kısa ders yeter.` : `${streak} günlük serin gece yarısı bitiyor. Tek kısa ders yeter.`;
      await ln.schedule({ notifications: [{ id: GECE_ID, title: 'Akımlı', body, schedule: { at, allowWhileIdle: true } }] });
      return at;
    } catch { geceSon = ''; return null; }
  }

  async function syncSchedule(opts = {}) {
    if (!opts.rem) {
      await cancel();
      return { mode: 'off', nextAt: null };
    }
    const ln = getCapacitorLocalNotifications();
    if (ln && typeof ln.schedule === 'function') {
      try {
        const status = await scheduleNative(ln, opts);
        return { mode: 'capacitor', status, nextAt: nextTriggerAt(opts.remTime, opts.now, opts.goalMetToday, opts.rem) };
      } catch {}
    }
    const nextAt = scheduleWebInApp(opts);
    return { mode: 'web', status: null, nextAt };
  }

  return {
    DEFAULT_TIME,
    CAP_ID,
    GECE_ID,
    geceKur,
    parseTime,
    isValidTime,
    nextTriggerAt,
    cancel,
    scheduleWebInApp,
    syncSchedule,
    isNative: () => !!getCapacitorLocalNotifications()
  };
});
