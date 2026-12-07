/* Streak Freeze purchase, stock & timezone-safe day/gap logic. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilStreak = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const FREEZE_COST = 40;
  const FREEZE_MAX_TOTAL = 2; // 1 active (S.freeze) + up to 1 spare (S.freezeStock)
  const TZ_EAST_GRACE_MS = 42 * 3600 * 1000;

  function dayNum(d = new Date()) {
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  }

  function totalFreezes(s) {
    if (!s || typeof s !== 'object') return 0;
    const active = s.freeze ? 1 : 0;
    const stock = Number.isInteger(s.freezeStock) && s.freezeStock > 0 ? Math.min(1, s.freezeStock) : 0;
    return Math.min(FREEZE_MAX_TOTAL, active + stock);
  }

  function normalizeFreezeStock(s) {
    if (!s || typeof s !== 'object') return 0;
    let stock = Number.isInteger(s.freezeStock) && s.freezeStock >= 0 ? Math.min(FREEZE_MAX_TOTAL, s.freezeStock) : 0;
    if (!s.freeze && stock > 0) {
      s.freeze = true;
      s.refill = 0;
      stock -= 1;
    }
    s.freezeStock = Math.min(1, stock);
    return s.freezeStock;
  }

  // Computes calendar day gap while protecting against timezone jumps:
  // - Westward travel (today < last): clamped to 0 so streak never breaks.
  // - Eastward travel jumping 2 calendar dates within < 42 real hours: treated as 1 day.
  function effectiveGap(s, today, nowMs = Date.now()) {
    if (!s || s.last < 0) return Infinity;
    const gap = today - s.last;
    if (gap <= 0) return 0;
    if (gap === 2 && typeof s.lastActiveTs === 'number' && s.lastActiveTs > 0) {
      const elapsed = nowMs - s.lastActiveTs;
      if (elapsed >= 0 && elapsed < TZ_EAST_GRACE_MS) return 1;
    }
    return gap;
  }

  function liveStreak(s, today, nowMs = Date.now()) {
    const gap = effectiveGap(s, today, nowMs);
    return s.last >= 0 && (gap <= 1 || (gap === 2 && s.freeze)) ? s.streak : 0;
  }

  function touchStreak(s, today, nowMs = Date.now()) {
    normalizeFreezeStock(s);
    const gap = effectiveGap(s, today, nowMs);
    if (gap <= 0) {
      if (Number.isFinite(nowMs) && nowMs > (s.lastActiveTs || 0)) s.lastActiveTs = nowMs;
      return;
    }
    if (gap === 1 || (gap === 2 && s.freeze)) {
      s.streak++;
      if (gap === 2) {
        if (s.freezeStock > 0) {
          s.freezeStock--;
          s.freeze = true;
          s.refill = 0;
        } else {
          s.freeze = false;
          s.refill = 7;
        }
      } else if (!s.freeze && --s.refill <= 0) {
        s.freeze = true;
        s.refill = 0;
      }
    } else {
      s.streak = 1;
      s.freeze = true;
      s.freezeStock = 0;
      s.refill = 0;
    }
    s.last = Math.max(s.last, today);
    if (Number.isFinite(nowMs)) s.lastActiveTs = Math.max(s.lastActiveTs || 0, nowMs);
    s.bestStreak = Math.max(s.bestStreak || 0, s.streak);
  }

  function canBuyFreeze(s) {
    const total = totalFreezes(s);
    const coins = Number.isInteger(s?.coins) ? s.coins : 0;
    if (total >= FREEZE_MAX_TOTAL) return { ok: false, reason: 'max_stock', cost: FREEZE_COST, total, max: FREEZE_MAX_TOTAL, need: 0 };
    if (coins < FREEZE_COST) return { ok: false, reason: 'insufficient_coins', cost: FREEZE_COST, total, max: FREEZE_MAX_TOTAL, need: FREEZE_COST - coins };
    return { ok: true, reason: '', cost: FREEZE_COST, total, max: FREEZE_MAX_TOTAL, need: 0 };
  }

  function buyFreeze(s) {
    const chk = canBuyFreeze(s);
    if (!chk.ok) return chk;
    s.coins -= FREEZE_COST;
    if (!s.freeze) {
      s.freeze = true;
      s.refill = 0;
    } else {
      s.freezeStock = Math.min(1, (s.freezeStock || 0) + 1);
    }
    return {
      ok: true,
      cost: FREEZE_COST,
      coins: s.coins,
      freeze: s.freeze,
      freezeStock: s.freezeStock,
      total: totalFreezes(s),
      max: FREEZE_MAX_TOTAL
    };
  }

  return {
    FREEZE_COST,
    FREEZE_MAX_TOTAL,
    TZ_EAST_GRACE_MS,
    dayNum,
    totalFreezes,
    normalizeFreezeStock,
    effectiveGap,
    liveStreak,
    touchStreak,
    canBuyFreeze,
    buyFreeze
  };
});
