/**
 * PirilPlacement v2 — Detaylı Seviye Tespit & Ünite Atlama Motoru
 * Geriye dönük uyumlu (v7 testleri + yeni 4 hedefli 8 soruluk detaylı seviye raporu).
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilPlacement = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function () {
  'use strict';

  var VERSION = '2.0.0';

  var DOMAINS = [
    { id: 'temel',  name: 'Temel & Devre',   unitRange: [0, 4] },
    { id: 'analog', name: 'Analog & Op-Amp', unitRange: [5, 7] },
    { id: 'guc',    name: 'Güç Elektroniği', unitRange: [8, 9] },
    { id: 'motor',  name: 'Motor & BMS',     unitRange: [10, 11] }
  ];

  var GOALS = [
    { id: 'temel', name: 'Temel Elektrik & Devre', desc: 'Ohm, Kirchhoff, RC ve temel devre analizini sağlamlaştır.', unitRange: [0, 4] },
    { id: 'devre', name: 'Analog & Op-Amp Tasarımı', desc: 'BJT, MOSFET, Op-Amp ve geri besleme konularında derinleş.', unitRange: [5, 7] },
    { id: 'guc',   name: 'Güç Elektroniği', desc: 'Buck/Boost/Flyback, gate sürücüler ve anahtarlama kayıpları.', unitRange: [8, 9] },
    { id: 'motor', name: 'Motor Sürücü, BMS & Mülakat', desc: 'BLDC/FOC, BMS koruma ve savunma sanayi teknik mülakatları.', unitRange: [10, 11] }
  ];

  var LEVELS = {
    temel:   { id: 'temel',   name: 'Temel Seviye',          desc: 'Yük, akım, gerilim ve Ohm yasasından başla.', unlockUpToUnit: 0, minPct: 0 },
    devre:   { id: 'devre',   name: 'Devre & Analog',        desc: 'Temelleri biliyorsun; Op-Amp ve geri beslemeden başla.', unlockUpToUnit: 5, minPct: 38 },
    guc:     { id: 'guc',     name: 'Güç Elektroniği',       desc: 'Analog temelin güçlü; Buck, Boost ve BMS ünitelerine geç.', unlockUpToUnit: 8, minPct: 63 },
    mulakat: { id: 'mulakat', name: 'İleri & Mülakat Hazır', desc: 'Tüm üniteleri ve görüntülü mülakat odasını aç.', unlockUpToUnit: 11, minPct: 85 }
  };

  var FALLBACK_BANK = [
    { id: 'fb-t1', unit: 0, domain: 'Temel & Devre',   t: 'mc', q: '12 V kaynak ile seri bağlı 2 kΩ ve 4 kΩ dirençlerden geçen akım kaç mA olur?', o: ['1 mA', '2 mA', '3 mA', '6 mA'], a: 1 },
    { id: 'fb-t2', unit: 2, domain: 'Temel & Devre',   t: 'mc', q: 'Bir düğüme giren akımların toplamının çıkan akımlara eşit olması hangi yasadır?', o: ['Faraday', 'Kirchhoff Akımlar (KCL)', 'Kirchhoff Gerilimler (KVL)', 'Lenz'], a: 1 },
    { id: 'fb-a1', unit: 5, domain: 'Analog & Op-Amp', t: 'mc', q: 'İdeal evirmeyen Op-Amp yükselteçte Rf = 9 kΩ, Rin = 1 kΩ ise kazanç kaçtır?', o: ['9', '10', '-9', '0,1'], a: 1 },
    { id: 'fb-a2', unit: 6, domain: 'Analog & Op-Amp', t: 'mc', q: 'N-kanal güç MOSFET’inin iletime geçebilmesi için hangisi sağlanmalıdır?', o: ['Vgs < 0', 'Vgs > Vth', 'Vds = 0', 'Sürekli büyük DC gate akımı'], a: 1 },
    { id: 'fb-g1', unit: 8, domain: 'Güç Elektroniği', t: 'mc', q: 'CCM çalışan ideal bir Buck dönüştürücüde Vin = 24 V ve D = 0,25 ise Vout kaç V olur?', o: ['6 V', '12 V', '18 V', '96 V'], a: 0 },
    { id: 'fb-g2', unit: 8, domain: 'Güç Elektroniği', t: 'mc', q: 'Yarım köprüde üst (high-side) MOSFET için bootstrap kondansatörü ne zaman şarj olur?', o: ['Üst MOSFET açıkken', 'Alt MOSFET açıkken', 'İkisi kapalıyken', 'Sadece ilk açılışta'], a: 1 },
    { id: 'fb-m1', unit: 10, domain: 'Motor & BMS',    t: 'mc', q: 'FOC kontrolünde 3 fazlı akımları dönen d-q eksenine hangi dönüşümler taşır?', o: ['Laplace ve Fourier', 'Clarke ve Park', 'Thevenin ve Norton', 'Z ve Hilbert'], a: 1 },
    { id: 'fb-m2', unit: 10, domain: 'Motor & BMS',    t: 'mc', q: 'Lityum batarya paketinde seri hücreler arası gerilim farkını gideren BMS işlevi nedir?', o: ['Dead-time ekleme', 'Hücre dengeleme (balancing)', 'Alan zayıflatma', 'Frekans modülasyonu'], a: 1 }
  ];

  function getDomainForUnit(uIdx) {
    for (var i = 0; i < DOMAINS.length; i++) {
      if (uIdx >= DOMAINS[i].unitRange[0] && uIdx <= DOMAINS[i].unitRange[1]) return DOMAINS[i].name;
    }
    return DOMAINS[0].name;
  }

  function buildDetailedQuiz(units, lessons, goalId) {
    var out = [], seen = {};
    var safeLessons = Array.isArray(lessons) ? lessons : [];
    for (var d = 0; d < DOMAINS.length; d++) {
      var dom = DOMAINS[d], picked = [];
      for (var i = 0; i < safeLessons.length && picked.length < 2; i++) {
        var l = safeLessons[i];
        if (l.unit < dom.unitRange[0] || l.unit > dom.unitRange[1]) continue;
        var qs = Array.isArray(l.qs) ? l.qs : [];
        for (var j = 0; j < qs.length; j++) {
          var q = qs[j];
          if (q && q.t === 'mc' && Array.isArray(q.o) && q.o.length >= 2 && typeof q.a === 'number') {
            var qid = l.id + '-' + (j + 1);
            if (!seen[qid]) {
              seen[qid] = true;
              picked.push({ id: qid, unit: l.unit, domain: dom.name, q: q.q, o: q.o.slice(), a: q.a, u: q.u || '', t: 'mc' });
              break;
            }
          }
        }
      }
      var fbs = FALLBACK_BANK.filter(function (f) { return f.domain === dom.name; });
      for (var k = 0; k < fbs.length && picked.length < 2; k++) {
        if (!seen[fbs[k].id]) { seen[fbs[k].id] = true; picked.push(Object.assign({}, fbs[k], { o: fbs[k].o.slice() })); }
      }
      for (var p = 0; p < picked.length; p++) out.push(picked[p]);
    }
    return out;
  }

  function evaluateDetailed(questions, answers, units) {
    var qs = Array.isArray(questions) ? questions : [];
    var domMap = {}, order = [];
    DOMAINS.forEach(function (d) { domMap[d.name] = { domain: d.name, correct: 0, total: 0, pct: 0 }; order.push(d.name); });
    var correct = 0;
    for (var i = 0; i < qs.length; i++) {
      var q = qs[i], dn = q.domain || getDomainForUnit(q.unit || 0);
      if (!domMap[dn]) { domMap[dn] = { domain: dn, correct: 0, total: 0, pct: 0 }; order.push(dn); }
      domMap[dn].total++;
      var ans = Array.isArray(answers) ? answers[i] : (answers && answers[q.id]);
      if (ans === q.a || ans === true) { domMap[dn].correct++; correct++; }
    }
    var domains = [], strong = [], weak = [];
    order.forEach(function (dn) {
      var st = domMap[dn];
      st.pct = st.total ? Math.round((st.correct / st.total) * 100) : 0;
      if (st.total) { if (st.pct >= 75) strong.push(dn); else if (st.pct < 50) weak.push(dn); }
      domains.push(st);
    });
    var scorePct = qs.length ? Math.round((correct / qs.length) * 100) : 0;
    var level = scorePct >= 85 ? LEVELS.mulakat : (scorePct >= 63 ? LEVELS.guc : (scorePct >= 38 ? LEVELS.devre : LEVELS.temel));
    var maxU = Array.isArray(units) && units.length ? units.length - 1 : 11;
    var targetUnit = Math.min(level.unlockUpToUnit, maxU);
    var summary = 'Genel skorun %' + scorePct + ' (' + level.name + '). '
      + (strong.length ? strong.join(', ') + ' alanında güçlüsün. ' : '')
      + (weak.length ? weak.join(', ') + ' konularını pekiştirmen önerilir.' : level.desc);

    return {
      domains: domains,
      scorePct: scorePct,
      correct: correct,
      total: qs.length,
      level: level,
      targetUnit: targetUnit,
      strongDomains: strong,
      weakDomains: weak,
      summary: summary
    };
  }

  /* --- Geriye dönük uyumlu v1 API --- */
  function pickOneFromUnit(lessons, unitIdx) {
    var ls = lessons.filter(function (l) { return l.unit === unitIdx && Array.isArray(l.qs) && l.qs.length > 0; });
    if (!ls.length) return null;
    var l = ls[0], qIdx = l.qs.findIndex(function (q) { return q.t === 'mc' || q.t === 'num'; });
    return l.id + '-' + ((qIdx < 0 ? 0 : qIdx) + 1);
  }

  function buildPlacementQuiz(units, lessons) {
    if (!Array.isArray(units) || !Array.isArray(lessons)) return [];
    var sampleUnits = [0, 2, 4, 6, 8, Math.max(0, units.length - 2)], seen = {}, out = [];
    for (var i = 0; i < sampleUnits.length; i++) {
      var uIdx = Math.min(units.length - 1, sampleUnits[i]);
      var qid = pickOneFromUnit(lessons, uIdx);
      if (qid && !seen[qid]) { seen[qid] = true; out.push({ id: qid, unit: uIdx }); }
    }
    return out.slice(0, 6);
  }

  function evaluatePlacement(answers, units) {
    var list = Array.isArray(answers) ? answers : [], correct = 0;
    for (var i = 0; i < list.length; i++) if (list[i] === true || (list[i] && list[i].correct === true)) correct++;
    var maxU = Array.isArray(units) && units.length ? units.length - 1 : 11;
    if (correct >= 6) return { level: LEVELS.mulakat, correct: correct, total: list.length, targetUnit: maxU };
    if (correct >= 4) return { level: LEVELS.guc,     correct: correct, total: list.length, targetUnit: Math.min(8, maxU) };
    if (correct >= 2) return { level: LEVELS.devre,   correct: correct, total: list.length, targetUnit: Math.min(5, maxU) };
    return { level: LEVELS.temel, correct: correct, total: list.length, targetUnit: 0 };
  }

  function buildUnitSkipQuiz(unitIndex, lessons) {
    if (!Array.isArray(lessons)) return [];
    var ls = lessons.filter(function (l) { return l.unit === unitIndex && Array.isArray(l.qs); }), ids = [];
    for (var i = 0; i < ls.length; i++) for (var j = 0; j < ls[i].qs.length; j++) ids.push(ls[i].id + '-' + (j + 1));
    return ids.slice(0, 5);
  }

  function applyUnitUnlock(state, lessons, targetUnitIndex) {
    if (!state || typeof state !== 'object' || !Array.isArray(lessons)) return 0;
    if (!state.done || typeof state.done !== 'object') state.done = {};
    var target = Math.max(0, Number(targetUnitIndex) || 0), added = 0;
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
    VERSION: VERSION,
    DOMAINS: DOMAINS,
    GOALS: GOALS,
    LEVELS: LEVELS,
    buildDetailedQuiz: buildDetailedQuiz,
    evaluateDetailed: evaluateDetailed,
    buildPlacementQuiz: buildPlacementQuiz,
    evaluatePlacement: evaluatePlacement,
    buildUnitSkipQuiz: buildUnitSkipQuiz,
    applyUnitUnlock: applyUnitUnlock
  };
}));
