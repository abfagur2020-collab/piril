/**
 * PirilPlacement — Seviye Tespit ve Ünite Atlama Motoru (Hafta 2 / P1)
 * Firestore `S.done` şemasıyla %100 uyumlu (kilit açma = önceki dersleri S.done içine yazma).
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilPlacement = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function () {
  'use strict';

  var LEVELS = {
    temel:   { id: 'temel',   name: 'Temel',                  desc: 'Yük, akım, gerilim ve Ohm yasasından başla.', unlockUpToUnit: 0 },
    devre:   { id: 'devre',   name: 'Devre Analizi',          desc: 'Temelleri biliyorum; Op-Amp ve geri beslemeden başla.', unlockUpToUnit: 5 },
    guc:     { id: 'guc',     name: 'Güç Elektroniği',        desc: 'Buck, Boost, BMS ve Motor sürücülere geç.', unlockUpToUnit: 8 },
    mulakat: { id: 'mulakat', name: 'Savunma Sanayi Mülakat', desc: 'Tüm üniteleri ve mülakat simülasyonunu aç.', unlockUpToUnit: 11 }
  };

  function pickOneFromUnit(lessons, unitIdx) {
    var ls = lessons.filter(function (l) { return l.unit === unitIdx && Array.isArray(l.qs) && l.qs.length > 0; });
    if (!ls.length) return null;
    var l = ls[0];
    var qIdx = l.qs.findIndex(function (q) { return q.t === 'mc' || q.t === 'num'; });
    if (qIdx < 0) qIdx = 0;
    return l.id + '-' + (qIdx + 1);
  }

  function buildPlacementQuiz(units, lessons) {
    if (!Array.isArray(units) || !Array.isArray(lessons)) return [];
    var sampleUnits = [0, 2, 4, 6, 8, Math.max(0, units.length - 2)];
    var seen = {}, out = [];
    for (var i = 0; i < sampleUnits.length; i++) {
      var uIdx = Math.min(units.length - 1, sampleUnits[i]);
      var qid = pickOneFromUnit(lessons, uIdx);
      if (qid && !seen[qid]) { seen[qid] = true; out.push({ id: qid, unit: uIdx }); }
    }
    return out.slice(0, 6);
  }

  function evaluatePlacement(answers, units) {
    var list = Array.isArray(answers) ? answers : [];
    var correct = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i] === true || (list[i] && list[i].correct === true)) correct++;
    }
    var maxU = Array.isArray(units) && units.length ? units.length - 1 : 11;
    if (correct >= 6) return { level: LEVELS.mulakat, correct: correct, total: list.length, targetUnit: maxU };
    if (correct >= 4) return { level: LEVELS.guc,     correct: correct, total: list.length, targetUnit: Math.min(8, maxU) };
    if (correct >= 2) return { level: LEVELS.devre,   correct: correct, total: list.length, targetUnit: Math.min(5, maxU) };
    return { level: LEVELS.temel, correct: correct, total: list.length, targetUnit: 0 };
  }

  function buildUnitSkipQuiz(unitIndex, lessons) {
    if (!Array.isArray(lessons)) return [];
    var ls = lessons.filter(function (l) { return l.unit === unitIndex && Array.isArray(l.qs); });
    var ids = [];
    for (var i = 0; i < ls.length; i++) {
      for (var j = 0; j < ls[i].qs.length; j++) {
        ids.push(ls[i].id + '-' + (j + 1));
      }
    }
    // Dengeli 5 soru seç (her dersten sırayla)
    var out = [], step = Math.max(1, Math.floor(ids.length / 5));
    for (var k = 0; k < ids.length && out.length < 5; k += step) out.push(ids[k]);
    for (var m = 0; m < ids.length && out.length < 5; m++) {
      if (out.indexOf(ids[m]) === -1) out.push(ids[m]);
    }
    return out;
  }

  function applyUnitUnlock(state, lessons, targetUnitIndex) {
    if (!state || typeof state !== 'object' || !Array.isArray(lessons)) return 0;
    if (!state.done || typeof state.done !== 'object') state.done = {};
    var target = Math.max(0, Number(targetUnitIndex) || 0);
    var added = 0;
    for (var i = 0; i < lessons.length; i++) {
      var l = lessons[i];
      if (l.unit < target && !(l.id in state.done)) {
        state.done[l.id] = Array.isArray(l.qs) ? Math.max(1, Math.ceil(l.qs.length * 0.8)) : 1;
        added++;
      }
    }
    return added;
  }

  return {
    LEVELS: LEVELS,
    buildPlacementQuiz: buildPlacementQuiz,
    evaluatePlacement: evaluatePlacement,
    buildUnitSkipQuiz: buildUnitSkipQuiz,
    applyUnitUnlock: applyUnitUnlock
  };
}));
