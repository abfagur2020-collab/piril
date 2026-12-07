/**
 * PirilWeakness — 12 Ünite Yetkinlik & Zayıflık Haritası (Hafta 2 / P1)
 * Mevcut S.box, S.sr (SM-2 ef, lapses) ve S.done verisinden ünite bazlı 0–100 skor üretir.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilWeakness = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function () {
  'use strict';

  function analyzeUnits(units, lessons, state, today) {
    if (!Array.isArray(units) || !Array.isArray(lessons)) return [];
    var s = state || {};
    var done = s.done || {};
    var box = s.box || {};
    var sr = s.sr || {};
    var nowDay = Number.isInteger(today) ? today : Math.floor(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) / 864e5);

    return units.map(function (u, uIdx) {
      var uLessons = lessons.filter(function (l) { return l.unit === uIdx; });
      var totalLessons = uLessons.length;
      var doneLessons = 0, totalQ = 0, totalLapses = 0, dueCount = 0, efSum = 0, efCnt = 0;

      for (var i = 0; i < uLessons.length; i++) {
        var l = uLessons[i];
        if (l.id in done) doneLessons++;
        var qs = Array.isArray(l.qs) ? l.qs : [];
        totalQ += qs.length;
        for (var j = 0; j < qs.length; j++) {
          var qid = l.id + '-' + (j + 1);
          if (Array.isArray(box[qid]) && box[qid][1] <= nowDay) dueCount++;
          if (sr[qid]) {
            totalLapses += sr[qid].lapses || 0;
            if (typeof sr[qid].ef === 'number') { efSum += sr[qid].ef; efCnt++; }
          }
        }
      }

      var avgEf = efCnt > 0 ? Math.round((efSum / efCnt) * 100) / 100 : 2.5;
      var completionPct = totalLessons > 0 ? (doneLessons / totalLessons) * 100 : 0;

      var status, score;
      if (doneLessons === 0 && efCnt === 0 && dueCount === 0) {
        status = 'yeni';
        score = 0;
      } else {
        var efFactor = Math.max(0, Math.min(1, (avgEf - 1.3) / (2.8 - 1.3)));
        var raw = completionPct * 0.55 + efFactor * 45 - totalLapses * 6 - dueCount * 5;
        score = Math.max(5, Math.min(100, Math.round(raw)));
        status = score >= 75 ? 'guclu' : (score >= 45 ? 'orta' : 'zayif');
      }

      return {
        unitIndex: uIdx,
        name: u.name || ('Ünite ' + (uIdx + 1)),
        totalQ: totalQ,
        doneLessons: doneLessons,
        totalLessons: totalLessons,
        avgEf: avgEf,
        totalLapses: totalLapses,
        dueCount: dueCount,
        score: score,
        status: status
      };
    });
  }

  function pickWeakDrill(units, lessons, state, maxCount, today) {
    var limit = Number.isInteger(maxCount) && maxCount > 0 ? maxCount : 6;
    var analysis = analyzeUnits(units, lessons, state, today);
    var active = analysis.filter(function (u) { return u.status !== 'yeni'; });
    var targets = (active.length ? active : analysis)
      .slice()
      .sort(function (a, b) {
        if (a.score !== b.score) return a.score - b.score;
        return b.totalLapses - a.totalLapses;
      })
      .slice(0, 2);

    var sr = (state && state.sr) || {};
    var box = (state && state.box) || {};
    var candidates = [];

    for (var t = 0; t < targets.length; t++) {
      var uIdx = targets[t].unitIndex;
      var uLessons = lessons.filter(function (l) { return l.unit === uIdx; });
      for (var i = 0; i < uLessons.length; i++) {
        var l = uLessons[i];
        var qs = Array.isArray(l.qs) ? l.qs : [];
        for (var j = 0; j < qs.length; j++) {
          var qid = l.id + '-' + (j + 1);
          var prio = (sr[qid] ? (sr[qid].lapses || 0) * 30 + Math.round((2.8 - (sr[qid].ef || 2.5)) * 20) : 0)
            + (Array.isArray(box[qid]) ? 25 : 0);
          candidates.push({ id: qid, prio: prio });
        }
      }
    }

    candidates.sort(function (a, b) { return b.prio - a.prio; });
    var out = [], seen = {};
    for (var k = 0; k < candidates.length && out.length < limit; k++) {
      if (!seen[candidates[k].id]) { seen[candidates[k].id] = true; out.push(candidates[k].id); }
    }
    return out;
  }

  return {
    analyzeUnits: analyzeUnits,
    pickWeakDrill: pickWeakDrill
  };
}));
