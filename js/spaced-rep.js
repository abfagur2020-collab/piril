/* Spaced Repetition (SM-2 + Leitner GAPS=[0,1,3,7] backwards-compatible engine & prioritization). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilSR = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const GAPS = [0, 1, 3, 7];
  const MIN_EF = 1.3;
  const MAX_EF = 2.8;
  const DEFAULT_EF = 2.5;

  const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v));
  const round2 = v => Math.round(v * 100) / 100;

  function qualityFromAttempt(right, hintCount = 0) {
    if (!right) return 1;
    if (hintCount >= 2) return 3;
    if (hintCount === 1) return 4;
    return 5;
  }

  function normalizeEntry(entry, today) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const ef = typeof entry.ef === 'number' && Number.isFinite(entry.ef) ? round2(clamp(MIN_EF, MAX_EF, entry.ef)) : DEFAULT_EF;
    const rep = Number.isInteger(entry.rep) && entry.rep >= 0 && entry.rep <= 100 ? entry.rep : 0;
    const ivl = Number.isInteger(entry.ivl) && entry.ivl >= 0 && entry.ivl <= 3650 ? entry.ivl : 0;
    const lapses = Number.isInteger(entry.lapses) && entry.lapses >= 0 && entry.lapses <= 1000 ? entry.lapses : 0;
    const last = Number.isInteger(entry.last) && entry.last >= 0 && entry.last <= today ? entry.last : today;
    const q = Number.isInteger(entry.q) && entry.q >= 0 && entry.q <= 5 ? entry.q : 0;
    return { ef, rep, ivl, lapses, last, q };
  }

  function normalizeMap(rawSr, box, validIds, today) {
    if (!rawSr || typeof rawSr !== 'object' || Array.isArray(rawSr)) return {};
    const validSet = new Set(validIds || []);
    const out = {};
    for (const [id, v] of Object.entries(rawSr)) {
      if ((validIds && !validSet.has(id)) || (box && !(id in box))) continue;
      const clean = normalizeEntry(v, today);
      if (clean) out[id] = clean;
    }
    return out;
  }

  function updateSM2(prev, quality, today) {
    const base = prev ? normalizeEntry(prev, today) : { ef: DEFAULT_EF, rep: 0, ivl: 0, lapses: 0, last: today, q: 0 };
    const q = clamp(0, 5, Math.round(quality));
    if (q < 3) {
      return {
        ef: round2(clamp(MIN_EF, MAX_EF, base.ef - 0.2)),
        rep: 0,
        ivl: 0,
        lapses: base.lapses + 1,
        last: today,
        q
      };
    }
    const rep = base.rep + 1;
    let ivl;
    if (rep === 1) ivl = GAPS[1];
    else if (rep === 2) ivl = GAPS[2];
    else if (rep === 3) ivl = GAPS[3];
    else ivl = Math.max(GAPS[3], Math.round(base.ivl * base.ef));

    const delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
    const ef = round2(clamp(MIN_EF, MAX_EF, base.ef + delta));
    return { ef, rep, ivl, lapses: base.lapses, last: today, q };
  }

  function priorityScore(id, boxEntry, srEntry, today, question) {
    if (!Array.isArray(boxEntry)) return 0;
    const [level, dueDay] = boxEntry;
    const overdue = Math.max(0, today - dueDay);
    const lapses = srEntry?.lapses || 0;
    const ef = srEntry?.ef ?? DEFAULT_EF;
    const z = question?.z || 1;
    return overdue * 20 + lapses * 25 + (3 - level) * 12 + Math.round((MAX_EF - ef) * 30) + z * 3;
  }

  function prioritizeDue(box, sr, today, questions = {}) {
    if (!box || typeof box !== 'object') return [];
    const due = Object.keys(box).filter(id => Array.isArray(box[id]) && box[id][1] <= today);
    due.sort((a, b) => {
      const sa = priorityScore(a, box[a], sr?.[a], today, questions[a]);
      const sb = priorityScore(b, box[b], sr?.[b], today, questions[b]);
      if (sb !== sa) return sb - sa;
      return a.localeCompare(b);
    });
    return due;
  }

  function mergeSR(srA, srB, mergedBox) {
    const out = {};
    const keys = Object.keys(mergedBox || {});
    for (const id of keys) {
      const a = srA?.[id];
      const b = srB?.[id];
      if (!a && !b) continue;
      if (!a) { out[id] = { ...b }; continue; }
      if (!b) { out[id] = { ...a }; continue; }
      out[id] = {
        ef: round2(Math.min(a.ef, b.ef)),
        rep: Math.min(a.rep, b.rep),
        ivl: Math.min(a.ivl, b.ivl),
        lapses: Math.max(a.lapses, b.lapses),
        last: Math.max(a.last, b.last),
        q: a.last >= b.last ? a.q : b.q
      };
    }
    return out;
  }

  function describeItem(boxEntry, srEntry, today) {
    if (!Array.isArray(boxEntry)) return { badge: '', detail: '', priority: 0 };
    const [level, dueDay] = boxEntry;
    const overdue = Math.max(0, today - dueDay);
    const lapses = srEntry?.lapses || 0;
    const nextGap = GAPS[Math.min(3, level + 1)] || 7;
    const badge = overdue > 0
      ? `Gecikmiş (${overdue} gün)`
      : lapses >= 2
        ? `Öncelikli (${lapses} hata)`
        : level === 0
          ? 'Yeni yanlış'
          : `Kutu ${level}/3`;
    const efText = srEntry ? ` · EF ${srEntry.ef.toFixed(1).replace('.', ',')}` : '';
    const detail = level >= 3 ? `Son tekrar${efText}` : `Sonraki aralık: ${nextGap} gün${efText}`;
    return { badge, detail, overdue, lapses };
  }

  return {
    GAPS,
    MIN_EF,
    MAX_EF,
    DEFAULT_EF,
    qualityFromAttempt,
    normalizeEntry,
    normalizeMap,
    updateSM2,
    priorityScore,
    prioritizeDue,
    mergeSR,
    describeItem
  };
});
