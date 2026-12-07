(function (root) {
  'use strict';

  var MIX_KEY = 'piril-qmix-v1';
  var memMix = null;

  function loadMix() {
    var base = { optLast: {}, optCounts: {}, qFirst: {}, varLast: {} };
    try {
      var raw = root.localStorage && root.localStorage.getItem(MIX_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.optLast && typeof parsed.optLast === 'object') base.optLast = parsed.optLast;
          if (parsed.optCounts && typeof parsed.optCounts === 'object') base.optCounts = parsed.optCounts;
          if (parsed.qFirst && typeof parsed.qFirst === 'object') base.qFirst = parsed.qFirst;
          if (parsed.varLast && typeof parsed.varLast === 'object') base.varLast = parsed.varLast;
        }
        memMix = base;
        return memMix;
      }
    } catch {}
    return memMix || (memMix = base);
  }

  function saveMix(m) {
    memMix = m;
    try {
      if (root.localStorage) root.localStorage.setItem(MIX_KEY, JSON.stringify(m));
    } catch {}
  }

  function resetMix() {
    memMix = { optLast: {}, optCounts: {}, qFirst: {}, varLast: {} };
    try {
      if (root.localStorage) root.localStorage.removeItem(MIX_KEY);
    } catch {}
  }

  function rawShuffle(arr, randFn) {
    var r = typeof randFn === 'function' ? randFn : Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function isIdentity(perm) {
    for (var i = 0; i < perm.length; i++) if (perm[i] !== i) return false;
    return true;
  }

  /**
   * Picks a balanced, non-repeating option permutation for mc and sira questions.
   * Preserves original option indices (data-i) while avoiding consecutive slot repeats.
   */
  function pickPerm(id, q, randFn) {
    var r = typeof randFn === 'function' ? randFn : Math.random;
    var n = q && Array.isArray(q.o) ? q.o.length : 0;
    if (n <= 1) return n === 1 ? [0] : [];
    var mix = loadMix();

    if (q.t === 'sira') {
      var prev = mix.optLast[id];
      var sPerm;
      for (var tries = 0; tries < 12; tries++) {
        sPerm = rawShuffle(Array.from({ length: n }, function (_, i) { return i; }), r);
        if (!isIdentity(sPerm) && (n < 3 || sPerm.join(',') !== prev)) break;
      }
      if (isIdentity(sPerm)) { var sw = sPerm[0]; sPerm[0] = sPerm[1]; sPerm[1] = sw; }
      mix.optLast[id] = sPerm.join(',');
      saveMix(mix);
      return sPerm;
    }

    var ansIdx = typeof q.a === 'number' ? q.a : 0;
    var lastPos = mix.optLast[id];
    var ck = String(n);
    var counts = Array.isArray(mix.optCounts[ck]) && mix.optCounts[ck].length === n
      ? mix.optCounts[ck] : Array(n).fill(0);

    var candidates = [];
    for (var pos = 0; pos < n; pos++) if (pos !== lastPos) candidates.push(pos);
    if (!candidates.length) candidates.push(0);

    var minC = Infinity;
    for (var ci = 0; ci < candidates.length; ci++) {
      if (counts[candidates[ci]] < minC) minC = counts[candidates[ci]];
    }
    var best = candidates.filter(function (pos) { return counts[pos] === minC; });
    var targetPos = best[Math.floor(r() * best.length)];

    var others = [];
    for (var oi = 0; oi < n; oi++) if (oi !== ansIdx) others.push(oi);
    others = rawShuffle(others, r);

    var perm = new Array(n);
    var k = 0;
    for (var p = 0; p < n; p++) perm[p] = p === targetPos ? ansIdx : others[k++];

    if (n >= 3 && isIdentity(perm)) {
      var alt = [];
      for (var ai = 0; ai < n; ai++) if (ai !== targetPos) alt.push(ai);
      var tmp = perm[alt[0]];
      perm[alt[0]] = perm[alt[1]];
      perm[alt[1]] = tmp;
    }

    mix.optLast[id] = targetPos;
    counts[targetPos] = (counts[targetPos] || 0) + 1;
    if (counts[targetPos] > 1000) {
      var base = Math.min.apply(null, counts);
      counts = counts.map(function (c) { return c - base; });
    }
    mix.optCounts[ck] = counts;
    saveMix(mix);
    return perm;
  }

  /**
   * Shuffles lesson question IDs on every entry and avoids repeating the opening question.
   */
  function shuffleLesson(ids, lid, randFn) {
    if (!Array.isArray(ids) || ids.length <= 1) return Array.isArray(ids) ? ids.slice() : [];
    var r = typeof randFn === 'function' ? randFn : Math.random;
    var mix = loadMix();
    var out = rawShuffle(ids, r);
    var key = lid || '_';
    if (out[0] === mix.qFirst[key]) {
      var j = 1 + Math.floor(r() * (out.length - 1));
      var tmp = out[0];
      out[0] = out[j];
      out[j] = tmp;
    }
    mix.qFirst[key] = out[0];
    saveMix(mix);
    return out;
  }

  function tr(n, digits) {
    var d = digits == null ? 3 : digits;
    var rounded = Number(Number(n).toFixed(d));
    if (Math.abs(rounded) < 1e-12) rounded = 0;
    return rounded.toLocaleString('tr-TR', { maximumFractionDigits: d, useGrouping: false });
  }

  function patchCircuit(els, pairs) {
    if (!Array.isArray(els)) return els;
    return els.map(function (el) {
      var copy = el.slice();
      if (typeof copy[5] === 'string') {
        for (var i = 0; i < pairs.length; i++) {
          var m = pairs[i][0], rep = pairs[i][1];
          if (typeof m === 'string' ? copy[5] === m : m.test(copy[5])) {
            copy[5] = typeof rep === 'function' ? rep(copy[5]) : rep;
            break;
          }
        }
      }
      return copy;
    });
  }

  function patchFlow(fl, vScale, iScale) {
    if (!Array.isArray(fl)) return fl;
    return fl.map(function (seg) {
      return {
        p: seg.p,
        v: seg.v.map(function (x) { return +(x * vScale).toFixed(3); }),
        i: +(seg.i * iScale).toFixed(4)
      };
    });
  }

  function pickVariantIndex(id, count, randFn) {
    if (count <= 1) return 0;
    var r = typeof randFn === 'function' ? randFn : Math.random;
    var mix = loadMix();
    var last = mix.varLast[id];
    var choices = [];
    for (var i = 0; i < count; i++) if (i !== last) choices.push(i);
    var idx = choices[Math.floor(r() * choices.length)];
    mix.varLast[id] = idx;
    saveMix(mix);
    return idx;
  }

  var COLORS = ['siyah', 'kahverengi', 'kırmızı', 'turuncu', 'sarı', 'yeşil', 'mavi', 'mor', 'gri', 'beyaz'];

  function makeResistorOku(valStr, bands, unit, multDesc, multPow, valMult) {
    var b1 = bands[0], b2 = bands[1], bm = bands[2], bt = bands[3] || 'altın';
    var d1 = COLORS.indexOf(b1), d2 = COLORS.indexOf(b2), dm = COLORS.indexOf(bm);
    var raw = (d1 * 10 + d2) * Math.pow(10, dm);
    var a = unit === 'kΩ' ? raw / 1000 : raw;
    return {
      q: 'Bu direncin değeri kaç ' + unit + '?',
      b: [b1, b2, bm, bt],
      a: a,
      u: unit,
      e: 'İlk iki bant rakamdır, üçüncü bant sonuna ' + dm + ' sıfır ekler (' + multDesc + ').',
      f: b1 + ' ' + d1 + ', ' + b2 + ' ' + d2 + ', ' + bm + ' ' + multPow + ' → ' + d1 + d2 + ' × ' + valMult + ' = ' + valStr + ' ' + unit
    };
  }

  function makeResistorKur(valStr, bands, valOhm) {
    var d1 = COLORS.indexOf(bands[0]), d2 = COLORS.indexOf(bands[1]), dm = COLORS.indexOf(bands[2]);
    return {
      q: valStr + ' direncin ilk üç bandını seç.',
      a: bands.slice(),
      v: valOhm,
      e: valOhm + ' = ' + d1 + d2 + ' × 10^' + dm + '. İlk iki rakam ve kuvvet olarak ayır.',
      f: d1 + ' ' + bands[0] + ', ' + d2 + ' ' + bands[1] + ', ×10^' + dm + ' ' + bands[2]
    };
  }

  /* ---------- Parametrik soru şablonları ---------- */
  var TEMPLATES = {
    // Ünite 1
    '1-1-2': [
      [3.2, 2], [1.6, 1], [4.8, 3], [6.4, 4], [8, 5]
    ].map(function (x) {
      return {
        q: 'Bir cisme ' + tr(x[0]) + ' µC yük aktarıldı. Kaç elektron hareket etti? Sonucu ×10¹³ cinsinden yaz.',
        a: x[1],
        f: 'n = ' + tr(x[0]) + '×10⁻⁶ / 1,6×10⁻¹⁹ = ' + tr(x[1]) + '×10¹³'
      };
    }),

    '1-1-5': [1000, 1500, 2000, 2500, 3000].map(function (mah) {
      var ah = mah / 1000, c = mah * 3.6;
      return {
        q: 'Üzerinde ' + mah + ' mAh yazan tam dolu bir pil toplam kaç C yük verebilir?',
        a: c,
        f: 'Q = I·t = ' + tr(ah) + ' A × 3600 s = ' + c + ' C'
      };
    }),

    '1-1-6': [
      ['2 katına çıkarsa', ['Dörtte birine iner', 'Yarıya iner', 'İki katına çıkar', 'Değişmez']],
      ['3 katına çıkarsa', ['Dokuzda birine iner', 'Üçte birine iner', 'Üç katına çıkar', 'Dokuz katına çıkar']],
      ['yarıya inerse', ['Dört katına çıkar', 'İki katına çıkar', 'Yarıya iner', 'Dörtte birine iner']],
      ['üçte birine inerse', ['Dokuz katına çıkar', 'Üç katına çıkar', 'Üçte birine iner', 'Dokuzda birine iner']]
    ].map(function (x) {
      return {
        q: 'İki nokta yük arasındaki uzaklık ' + x[0] + ' aralarındaki kuvvet ne olur?',
        o: x[1],
        a: 0
      };
    }),

    '1-2-1': [
      [2, 5, 400], [3, 5, 600], [3, 4, 750], [6, 12, 500], [1.5, 5, 300]
    ].map(function (x) {
      return {
        q: 'Bir telin kesitinden ' + x[1] + ' saniyede ' + tr(x[0]) + ' C yük geçiyor. Akım kaç mA?',
        a: x[2],
        f: 'I = Q / t = ' + tr(x[0]) + ' / ' + x[1] + ' = ' + tr(x[0] / x[1]) + ' A = ' + x[2] + ' mA'
      };
    }),

    '1-2-3': [
      [20, 1, 1.2], [30, 1, 1.8], [40, 1, 2.4], [25, 2, 3], [50, 2, 6]
    ].map(function (x) {
      var sec = x[1] * 60;
      return {
        q: x[0] + ' mA akım ' + x[1] + ' dakikada kaç C yük taşır?',
        a: x[2],
        f: 'Q = I·t = ' + tr(x[0] / 1000) + ' × ' + sec + ' = ' + tr(x[2]) + ' C'
      };
    }),

    '1-2-4': [
      [3000, 150, 20, ['20 saat', '2 saat', '45 saat', '4,5 saat']],
      [2400, 200, 12, ['12 saat', '1,2 saat', '24 saat', '4,8 saat']],
      [4000, 250, 16, ['16 saat', '1,6 saat', '10 saat', '25 saat']],
      [1800, 120, 15, ['15 saat', '1,5 saat', '21,6 saat', '12 saat']],
      [2000, 250, 8, ['8 saat', '0,8 saat', '5 saat', '12,5 saat']]
    ].map(function (x) {
      return {
        q: x[0] + ' mAh\'lik pil ' + x[1] + ' mA çeken bir devreyi ideal durumda kaç saat besler?',
        o: x[3],
        a: 0,
        f: 't = ' + x[0] + ' mAh / ' + x[1] + ' mA = ' + x[2] + ' h'
      };
    }),

    '1-3-1': [
      [6, 2, 3], [12, 3, 4], [15, 3, 5], [18, 2, 9], [24, 4, 6]
    ].map(function (x) {
      return {
        q: x[1] + ' C yükü taşımak için ' + x[0] + ' J iş yapılıyor. İki nokta arasındaki gerilim kaç V?',
        a: x[2],
        f: 'V = W / Q = ' + x[0] + ' / ' + x[1] + ' = ' + x[2] + ' V'
      };
    }),

    '1-3-3': [
      [12, 0.5, 6], [12, 1.5, 18], [24, 0.8, 19.2], [9, 0.4, 3.6], [15, 0.6, 9]
    ].map(function (x) {
      return {
        q: x[0] + ' V\'luk bir fan ' + tr(x[1]) + ' A çekiyor. Gücü kaç W?',
        a: x[2],
        f: 'P = V·I = ' + x[0] + ' × ' + tr(x[1]) + ' = ' + tr(x[2]) + ' W'
      };
    }),

    '1-3-4': [
      [5, 2, 1, 10, ['10 Wh', '2,5 Wh', '7 Wh', '20 Wh']],
      [12, 2, 1, 24, ['24 Wh', '6 Wh', '14 Wh', '12 Wh']],
      [5, 3, 2, 30, ['30 Wh', '15 Wh', '7,5 Wh', '10 Wh']],
      [9, 2, 1, 18, ['18 Wh', '4,5 Wh', '11 Wh', '9 Wh']],
      [12, 1.5, 2, 36, ['36 Wh', '18 Wh', '9 Wh', '24 Wh']]
    ].map(function (x) {
      return {
        q: x[0] + ' V, ' + tr(x[1]) + ' A veren bir adaptör ' + x[2] + ' saatte kaç Wh enerji aktarır?',
        o: x[4],
        a: 0,
        f: 'W = V·I·t = ' + x[0] + ' × ' + tr(x[1]) + ' × ' + x[2] + ' h = ' + x[3] + ' Wh'
      };
    }),

    '1-3-6': [
      [3.7, 100, 30, 666], [5, 200, 15, 900], [9, 100, 10, 540], [12, 50, 20, 720], [3.7, 200, 20, 888]
    ].map(function (x) {
      var iA = x[1] / 1000, s = x[2] * 60;
      return {
        q: tr(x[0]) + ' V\'luk pilden ' + x[1] + ' mA, ' + x[2] + ' dakika boyunca çekiliyor. Harcanan enerji kaç J?',
        a: x[3],
        f: 'W = V·I·t = ' + tr(x[0]) + ' × ' + tr(iA) + ' × ' + s + ' = ' + x[3] + ' J'
      };
    }),

    // Ünite 2
    '2-1-1': [
      [12, 470], [9, 330], [5, 220], [12, 680], [9, 470]
    ].map(function (x) {
      return function (base, H) {
        var ans = x[0] / x[1] * 1000;
        return {
          q: x[1] + ' Ω direnç ' + x[0] + ' V\'a bağlanıyor. Akım kaç mA?',
          c: H.loop(x[0] + ' V', [['R', 'R', x[1] + ' Ω']]),
          a: ans,
          f: 'I = V / R = ' + x[0] + ' / ' + x[1] + ' = ' + tr(ans, 1) + ' mA'
        };
      };
    }),

    '2-1-2': [
      ['Gerilim sabitken direnç iki katına çıkarsa', ['Yarıya iner', 'İki katına çıkar', 'Dörtte birine iner', 'Değişmez']],
      ['Gerilim sabitken direnç yarıya inerse', ['İki katına çıkar', 'Yarıya iner', 'Dört katına çıkar', 'Değişmez']],
      ['Direnç sabitken gerilim üç katına çıkarsa', ['Üç katına çıkar', 'Üçte birine iner', 'Dokuz katına çıkar', 'Değişmez']],
      ['Direnç sabitken gerilim yarıya inerse', ['Yarıya iner', 'İki katına çıkar', 'Dörtte birine iner', 'Değişmez']]
    ].map(function (x) {
      return {
        q: x[0] + ' akım ne olur?',
        o: x[1],
        a: 0,
        e: 'Ohm yasasına göre akım gerilimle doğru, dirençle ters orantılıdır.'
      };
    }),

    '2-1-3': [
      [5, 2, 2.5], [12, 5, 2.4], [9, 2, 4.5], [6, 4, 1.5], [15, 5, 3]
    ].map(function (x) {
      return {
        q: 'Bir direncin uçlarında ' + x[0] + ' V varken içinden ' + x[1] + ' mA geçiyor. Direnç kaç kΩ?',
        a: x[2],
        f: 'R = V / I = ' + x[0] + ' / ' + x[1] + ' mA = ' + tr(x[2]) + ' kΩ'
      };
    }),

    '2-1-4': [
      [3.3, 1.5, 4.95], [2.2, 2.5, 5.5], [4.7, 2, 9.4], [1.5, 4, 6], [6.8, 1.5, 10.2]
    ].map(function (x) {
      return {
        q: tr(x[0]) + ' kΩ dirençten ' + tr(x[1]) + ' mA geçiyor. Üzerindeki gerilim kaç V?',
        a: x[2],
        f: 'V = I·R = ' + tr(x[1]) + ' × ' + tr(x[0]) + ' = ' + tr(x[2]) + ' V'
      };
    }),

    '2-2-1': [
      makeResistorOku('1', ['kahverengi', 'siyah', 'kırmızı', 'altın'], 'kΩ', '×100 Ω', '×10²', '100'),
      makeResistorOku('2,2', ['kırmızı', 'kırmızı', 'kırmızı', 'altın'], 'kΩ', '×100 Ω', '×10²', '100'),
      makeResistorOku('3,3', ['turuncu', 'turuncu', 'kırmızı', 'altın'], 'kΩ', '×100 Ω', '×10²', '100'),
      makeResistorOku('4,7', ['sarı', 'mor', 'kırmızı', 'altın'], 'kΩ', '×100 Ω', '×10²', '100'),
      makeResistorOku('6,8', ['mavi', 'gri', 'kırmızı', 'altın'], 'kΩ', '×100 Ω', '×10²', '100')
    ],

    '2-2-2': [
      makeResistorOku('470', ['sarı', 'mor', 'kahverengi', 'altın'], 'Ω', '×10 Ω', '×10¹', '10'),
      makeResistorOku('220', ['kırmızı', 'kırmızı', 'kahverengi', 'altın'], 'Ω', '×10 Ω', '×10¹', '10'),
      makeResistorOku('330', ['turuncu', 'turuncu', 'kahverengi', 'altın'], 'Ω', '×10 Ω', '×10¹', '10'),
      makeResistorOku('680', ['mavi', 'gri', 'kahverengi', 'altın'], 'Ω', '×10 Ω', '×10¹', '10'),
      makeResistorOku('100', ['kahverengi', 'siyah', 'kahverengi', 'altın'], 'Ω', '×10 Ω', '×10¹', '10')
    ],

    '2-2-3': [
      makeResistorKur('4,7 kΩ', ['sarı', 'mor', 'kırmızı'], 4700),
      makeResistorKur('2,2 kΩ', ['kırmızı', 'kırmızı', 'kırmızı'], 2200),
      makeResistorKur('3,3 kΩ', ['turuncu', 'turuncu', 'kırmızı'], 3300),
      makeResistorKur('6,8 kΩ', ['mavi', 'gri', 'kırmızı'], 6800),
      makeResistorKur('1,5 kΩ', ['kahverengi', 'yeşil', 'kırmızı'], 1500)
    ],

    '2-2-4': [
      makeResistorKur('10 kΩ', ['kahverengi', 'siyah', 'turuncu'], 10000),
      makeResistorKur('22 kΩ', ['kırmızı', 'kırmızı', 'turuncu'], 22000),
      makeResistorKur('47 kΩ', ['sarı', 'mor', 'turuncu'], 47000),
      makeResistorKur('100 kΩ', ['kahverengi', 'siyah', 'sarı'], 100000),
      makeResistorKur('1 kΩ', ['kahverengi', 'siyah', 'kırmızı'], 1000)
    ],

    '2-2-5': [
      ['Altın tolerans bandı olan 1 kΩ', ['950–1050 Ω', '900–1100 Ω', '990–1010 Ω', '980–1020 Ω'], 'Altın bant ±%5 demektir.', '1000 ± 0,05 × 1000 = 950–1050 Ω'],
      ['Gümüş tolerans bandı olan 1 kΩ', ['900–1100 Ω', '950–1050 Ω', '800–1200 Ω', '990–1010 Ω'], 'Gümüş bant ±%10 demektir.', '1000 ± 0,10 × 1000 = 900–1100 Ω'],
      ['Altın tolerans bandı olan 2 kΩ', ['1900–2100 Ω', '1800–2200 Ω', '1950–2050 Ω', '1980–2020 Ω'], 'Altın bant ±%5 demektir.', '2000 ± 0,05 × 2000 = 1900–2100 Ω'],
      ['Gümüş tolerans bandı olan 4 kΩ', ['3600–4400 Ω', '3800–4200 Ω', '3900–4100 Ω', '3200–4800 Ω'], 'Gümüş bant ±%10 demektir.', '4000 ± 0,10 × 4000 = 3600–4400 Ω']
    ].map(function (x) {
      return { q: x[0] + ' direncin gerçek değeri hangi aralıktadır?', o: x[1], a: 0, e: x[2], f: x[3] };
    }),

    '2-2-6': [
      makeResistorOku('330', ['turuncu', 'turuncu', 'sarı', 'gümüş'], 'kΩ', '×10 kΩ', '×10⁴', '10 000'),
      makeResistorOku('470', ['sarı', 'mor', 'sarı', 'altın'], 'kΩ', '×10 kΩ', '×10⁴', '10 000'),
      makeResistorOku('220', ['kırmızı', 'kırmızı', 'sarı', 'gümüş'], 'kΩ', '×10 kΩ', '×10⁴', '10 000'),
      makeResistorOku('680', ['mavi', 'gri', 'sarı', 'altın'], 'kΩ', '×10 kΩ', '×10⁴', '10 000'),
      makeResistorOku('100', ['kahverengi', 'siyah', 'sarı', 'gümüş'], 'kΩ', '×10 kΩ', '×10⁴', '10 000')
    ],

    '2-3-1': [
      [100, 10, 1], [50, 10, 2], [250, 10, 0.4], [40, 12, 3.6], [200, 30, 4.5]
    ].map(function (x) {
      return {
        q: x[0] + ' Ω direncin uçlarında ' + x[1] + ' V var. Harcadığı güç kaç W?',
        a: x[2],
        f: 'P = V² / R = ' + (x[1] * x[1]) + ' / ' + x[0] + ' = ' + tr(x[2]) + ' W'
      };
    }),

    '2-3-2': [
      [9, 2, 10, 700], [12, 2, 20, 500], [5, 2, 15, 200], [9, 3, 20, 300], [15, 3, 15, 800]
    ].map(function (x) {
      return function (base, H) {
        return {
          q: x[0] + ' V kaynakla, V_F = ' + x[1] + ' V olan LED\'i ' + x[2] + ' mA ile sürmek için seri direnç kaç Ω olmalı?',
          c: H.loop(x[0] + ' V', [['R', 'R', '?'], ['LED', 'LED', x[1] + ' V']]),
          a: x[3],
          f: 'R = (' + x[0] + ' − ' + x[1] + ') / ' + tr(x[2] / 1000) + ' = ' + x[3] + ' Ω'
        };
      };
    }),

    '2-3-3': [
      [5, 220, 2, ['13,6 mA', '22,7 mA', '9,1 mA', '31,8 mA']],
      [9, 330, 2, ['21,2 mA', '27,3 mA', '15,2 mA', '33,3 mA']],
      [12, 470, 2, ['21,3 mA', '25,5 mA', '17,0 mA', '29,8 mA']],
      [5, 150, 2, ['20,0 mA', '33,3 mA', '13,3 mA', '46,7 mA']]
    ].map(function (x) {
      var ans = ((x[0] - x[2]) / x[1] * 1000);
      return {
        q: x[0] + ' V kaynak, ' + x[1] + ' Ω direnç ve V_F = ' + x[2] + ' V olan LED seri bağlı. Akım yaklaşık kaç mA?',
        o: x[3],
        a: 0,
        e: 'Dirençte kaynağın tamamı değil, V_kaynak − V_F düşer.',
        f: 'I = (' + x[0] + ' − ' + x[2] + ') / ' + x[1] + ' = ' + tr(ans, 1) + ' mA'
      };
    }),

    // Ünite 3
    '3-1-1': [
      [1, 2.2, 4.7, 7.9], [1.5, 3.3, 4.7, 9.5], [2.2, 4.7, 6.8, 13.7], [1, 3.3, 5.6, 9.9], [2.2, 2.2, 4.7, 9.1]
    ].map(function (x) {
      return {
        q: tr(x[0]) + ' kΩ, ' + tr(x[1]) + ' kΩ ve ' + tr(x[2]) + ' kΩ seri bağlı. Eşdeğer direnç kaç kΩ?',
        a: x[3],
        f: 'R = ' + tr(x[0]) + ' + ' + tr(x[1]) + ' + ' + tr(x[2]) + ' = ' + tr(x[3]) + ' kΩ'
      };
    }),

    '3-1-2': [
      [12, 1, 2, 8], [12, 1, 3, 9], [15, 1, 4, 12], [10, 2, 3, 6], [18, 1, 5, 15], [20, 1, 4, 16]
    ].map(function (x) {
      return function (base, H) {
        return {
          c: H.loop(x[0] + ' V', [['R', 'R1', x[1] + ' kΩ'], ['R', 'R2', x[2] + ' kΩ']]),
          a: x[3],
          f: 'V₂ = ' + x[0] + ' × ' + x[2] + ' / (' + x[1] + ' + ' + x[2] + ') = ' + x[3] + ' V'
        };
      };
    }),

    '3-1-6': [
      [9, 2.5, 3, 3.5], [12, 4.5, 3, 4.5], [15, 4, 5.5, 5.5], [10, 3.2, 4.8, 2], [24, 9, 8.5, 6.5]
    ].map(function (x) {
      return {
        q: x[0] + ' V kaynağa seri bağlı üç elemanın ikisinde ' + tr(x[1]) + ' V ve ' + tr(x[2]) + ' V düşüyor. Üçüncüde kaç V düşer?',
        a: x[3],
        f: 'V₃ = ' + x[0] + ' − ' + tr(x[1]) + ' − ' + tr(x[2]) + ' = ' + tr(x[3]) + ' V'
      };
    }),

    '3-2-1': [
      [6, 3, 2], [12, 4, 3], [12, 6, 4], [15, 10, 6], [10, 10, 5]
    ].map(function (x) {
      return {
        q: x[0] + ' kΩ ile ' + x[1] + ' kΩ paralel bağlı. Eşdeğer direnç kaç kΩ?',
        a: x[2],
        f: 'R = ' + x[0] + '·' + x[1] + ' / (' + x[0] + ' + ' + x[1] + ') = ' + x[2] + ' kΩ'
      };
    }),

    '3-2-3': [
      [50, 20, 12, 18], [60, 25, 15, 20], [80, 35, 15, 30], [100, 45, 20, 35], [40, 14, 10, 16]
    ].map(function (x) {
      return {
        q: 'Bir düğüme ' + x[0] + ' mA giriyor. Çıkan üç koldan ikisinde ' + x[1] + ' mA ve ' + x[2] + ' mA var. Üçüncü kol kaç mA?',
        a: x[3],
        f: 'I₃ = ' + x[0] + ' − ' + x[1] + ' − ' + x[2] + ' = ' + x[3] + ' mA'
      };
    }),

    '3-2-4': [
      [12, 4, 6, 12, 6], [12, 3, 4, 6, 9], [24, 4, 6, 12, 12], [12, 2, 4, 12, 10], [18, 3, 6, 9, 11]
    ].map(function (x) {
      return function (base, H) {
        return {
          c: H.par(x[0] + ' V', [[['R', 'R1', x[1] + ' kΩ']], [['R', 'R2', x[2] + ' kΩ']], [['R', 'R3', x[3] + ' kΩ']]]),
          a: x[4],
          e: 'Her kolda ' + x[0] + ' V var. Kol akımlarını bul ve topla.',
          f: 'I = ' + x[0] + '/' + x[1] + ' + ' + x[0] + '/' + x[2] + ' + ' + x[0] + '/' + x[3] + ' = ' + (x[0] / x[1]) + ' + ' + (x[0] / x[2]) + ' + ' + (x[0] / x[3]) + ' = ' + x[4] + ' mA'
        };
      };
    }),

    '3-2-6': [
      ['Dört', 1, 250, ['250 Ω', '4000 Ω', '500 Ω', '1000 Ω']],
      ['Beş', 1, 200, ['200 Ω', '5000 Ω', '500 Ω', '250 Ω']],
      ['Dört', 2, 500, ['500 Ω', '8000 Ω', '1000 Ω', '250 Ω']],
      ['Beş', 2, 400, ['400 Ω', '10 000 Ω', '1000 Ω', '500 Ω']]
    ].map(function (x) {
      var n = x[0] === 'Dört' ? 4 : 5;
      return {
        q: x[0] + ' adet ' + x[1] + ' kΩ direnç paralel bağlanırsa eşdeğer direnç kaç Ω olur?',
        o: x[3],
        a: 0,
        f: 'R = ' + (x[1] * 1000) + ' / ' + n + ' = ' + x[2] + ' Ω'
      };
    }),

    '3-3-1': [
      [10, 1, 2, 2], [12, 2, 4, 4], [16, 1, 4, 3], [18, 3, 6, 6], [20, 2, 6, 5]
    ].map(function (x) {
      return function (base) {
        return {
          c: patchCircuit(base.c, [['10 V', x[0] + ' V'], ['R1\n1 kΩ', 'R1\n' + x[1] + ' kΩ'], ['R2\n2 kΩ', 'R2\n' + x[2] + ' kΩ'], ['R3\n2 kΩ', 'R3\n' + x[2] + ' kΩ']]),
          a: x[3],
          f: 'R = ' + x[1] + ' + (' + x[2] + ' ∥ ' + x[2] + ') = ' + x[1] + ' + ' + (x[2] / 2) + ' = ' + x[3] + ' kΩ'
        };
      };
    }),

    '3-3-2': [
      [10, 1, 2, 2.5], [12, 2, 4, 1.5], [16, 1, 6, 2], [24, 1, 6, 3], [18, 1, 8, 1.8]
    ].map(function (x) {
      return function (base) {
        var req = x[1] + x[2] / 2, itot = x[0] / req;
        return {
          c: patchCircuit(base.c, [['10 V', x[0] + ' V'], ['R1\n1 kΩ', 'R1\n' + x[1] + ' kΩ'], ['R2\n2 kΩ', 'R2\n' + x[2] + ' kΩ'], ['R3\n2 kΩ', 'R3\n' + x[2] + ' kΩ']]),
          a: x[3],
          e: 'Toplam akım ' + tr(itot) + ' mA. R2 ve R3 eşit olduğu için akım ikiye bölünür.',
          f: 'I = ' + x[0] + ' / ' + req + ' kΩ = ' + tr(itot) + ' mA → I₂ = ' + tr(x[3]) + ' mA'
        };
      };
    }),

    '3-3-4': [
      [9, 1, 2, 6, ['6 mA', '3 mA', '4,5 mA', '9 mA']],
      [12, 1, 3, 9, ['9 mA', '3 mA', '6 mA', '4 mA']],
      [15, 2, 3, 9, ['9 mA', '6 mA', '7,5 mA', '5 mA']],
      [10, 1, 4, 8, ['8 mA', '2 mA', '5 mA', '4 mA']]
    ].map(function (x) {
      return {
        q: x[0] + ' mA, paralel ' + x[1] + ' kΩ ve ' + x[2] + ' kΩ dirençlere bölünüyor. ' + x[1] + ' kΩ\'dan kaç mA geçer?',
        o: x[4],
        a: 0,
        f: 'I₁ = ' + x[0] + ' × ' + x[2] + ' / (' + x[1] + ' + ' + x[2] + ') = ' + x[3] + ' mA'
      };
    }),

    '3-3-5': [
      [12, 6, 3, 4], [15, 6, 3, 5], [12, 4, 12, 9], [18, 12, 6, 6], [21, 12, 4, 5.25]
    ].map(function (x) {
      return function (base) {
        return {
          c: patchCircuit(base.c, [['12 V', x[0] + ' V'], ['R1\n6 kΩ', 'R1\n' + x[1] + ' kΩ'], ['R2\n3 kΩ', 'R2\n' + x[2] + ' kΩ']]),
          a: x[3],
          f: 'V_Th = ' + x[0] + ' × ' + x[2] + ' / (' + x[1] + ' + ' + x[2] + ') = ' + x[3] + ' V'
        };
      };
    }),

    '3-3-6': [
      [12, 6, 3, 2], [15, 10, 15, 6], [12, 4, 12, 3], [18, 12, 6, 4], [20, 10, 10, 5]
    ].map(function (x) {
      return function (base) {
        return {
          c: patchCircuit(base.c, [['12 V', x[0] + ' V'], ['R1\n6 kΩ', 'R1\n' + x[1] + ' kΩ'], ['R2\n3 kΩ', 'R2\n' + x[2] + ' kΩ']]),
          a: x[3],
          f: 'R_Th = ' + x[1] + ' ∥ ' + x[2] + ' = ' + x[3] + ' kΩ'
        };
      };
    }),

    // Ünite 4
    '4-1-1': [
      [100, 12, 1.2], [220, 10, 2.2], [470, 10, 4.7], [50, 12, 0.6], [100, 15, 1.5]
    ].map(function (x) {
      return {
        q: x[0] + ' µF kondansatör ' + x[1] + ' V ile dolduruluyor. Depolanan yük kaç mC?',
        a: x[2],
        f: 'Q = C·V = ' + x[0] + ' µF × ' + x[1] + ' V = ' + (x[0] * x[1]) + ' µC = ' + tr(x[2]) + ' mC'
      };
    }),

    '4-1-2': [
      [1000, 10, 50], [470, 10, 23.5], [1000, 12, 72], [2200, 10, 110], [500, 12, 36]
    ].map(function (x) {
      return {
        q: x[0] + ' µF kondansatör ' + x[1] + ' V\'a dolu. Depolanan enerji kaç mJ?',
        a: x[2],
        f: 'W = ½·C·V² = 0,5 × ' + tr(x[0] / 1e6, 6) + ' × ' + (x[1] * x[1]) + ' = ' + tr(x[2]) + ' mJ'
      };
    }),

    '4-1-4': [
      [10, 22, 32], [15, 33, 48], [22, 47, 69], [10, 47, 57], [33, 68, 101]
    ].map(function (x) {
      return {
        q: x[0] + ' µF ve ' + x[1] + ' µF paralel bağlı. Eşdeğer sığa kaç µF?',
        a: x[2],
        f: 'C = ' + x[0] + ' + ' + x[1] + ' = ' + x[2] + ' µF'
      };
    }),

    '4-1-5': [
      [6, 3, 2], [12, 4, 3], [12, 6, 4], [15, 10, 6], [10, 10, 5]
    ].map(function (x) {
      return {
        q: x[0] + ' µF ve ' + x[1] + ' µF seri bağlı. Eşdeğer sığa kaç µF?',
        a: x[2],
        f: 'C = ' + x[0] + '·' + x[1] + ' / (' + x[0] + ' + ' + x[1] + ') = ' + x[2] + ' µF'
      };
    }),

    '4-1-6': [
      ['104', ['100 nF', '10 nF', '104 pF', '1 µF'], '10 × 10⁴ pF = 100 000 pF = 100 nF'],
      ['473', ['47 nF', '4,7 nF', '473 pF', '470 nF'], '47 × 10³ pF = 47 000 pF = 47 nF'],
      ['222', ['2,2 nF', '22 nF', '222 pF', '220 nF'], '22 × 10² pF = 2200 pF = 2,2 nF'],
      ['474', ['470 nF', '47 nF', '4,7 µF', '474 pF'], '47 × 10⁴ pF = 470 000 pF = 470 nF']
    ].map(function (x) {
      return { q: 'Üzerinde "' + x[0] + '" yazan seramik kondansatörün değeri nedir?', o: x[1], a: 0, f: x[2] };
    }),

    '4-2-1': [
      [5, 10, 100, 1], [10, 20, 100, 2], [9, 30, 100, 3], [12, 25, 200, 5], [8, 10, 50, 0.5]
    ].map(function (x) {
      return function (base, H) {
        return {
          c: H.loop(x[0] + ' V', [['S', 'Anahtar'], ['R', 'R', x[1] + ' kΩ'], ['C', 'C', x[2] + ' µF']]),
          fl: [{ p: [[40, 40], [160, 40], [280, 40], [280, 180], [40, 180]], v: [x[0], x[0], 0, 0, 0], i: +(x[0] / x[1]).toFixed(3) }],
          a: x[3],
          f: 'τ = R·C = ' + x[1] + ' kΩ × ' + x[2] + ' µF = ' + tr(x[3]) + ' s'
        };
      };
    }),

    '4-2-2': [5, 8, 10, 12, 15].map(function (v) {
      var ans = v * (1 - Math.exp(-1));
      return {
        q: 'Boş kondansatör ' + v + ' V kaynaktan R üzerinden doluyor. t = τ anında gerilimi kaç V?',
        a: ans,
        f: 'v = ' + v + ' (1 − e⁻¹) = ' + tr(ans, 2) + ' V'
      };
    }),

    '4-3-1': [12, 9, 10, 15, 20].map(function (v) {
      var ans = v * Math.exp(-1);
      return {
        q: v + ' V\'a dolu kondansatör R üzerinden boşalıyor. t = τ anında gerilimi kaç V?',
        a: ans,
        f: 'v = ' + v + '·e⁻¹ = ' + tr(ans, 2) + ' V'
      };
    }),

    '4-3-2': [
      [100, 10, 1], [200, 10, 2], [50, 10, 0.5], [100, 22, 2.2], [150, 10, 1.5]
    ].map(function (x) {
      var tau = x[0] * x[1] / 1000, ans = tau * Math.LN2;
      return {
        q: 'R = ' + x[0] + ' kΩ, C = ' + x[1] + ' µF. Boşalırken gerilim kaç saniyede yarıya iner?',
        a: ans,
        f: 't = 0,693·τ = 0,693 × ' + tr(tau) + ' s = ' + tr(ans) + ' s'
      };
    }),

    '4-3-5': [
      [1, 100], [2, 100], [1, 330], [4, 100], [5, 100]
    ].map(function (x) {
      var ans = 1 / (2 * Math.PI * (x[0] * 1e3) * (x[1] * 1e-9)) / 1e3;
      return {
        q: 'R = ' + x[0] + ' kΩ, C = ' + x[1] + ' nF alçak geçiren filtrenin kesim frekansı kaç kHz?',
        a: ans,
        f: 'f_c = 1 / (2πRC) = ' + tr(ans, 2) + ' kHz'
      };
    }),

    // Ünite 5–11
    '5-1-2': [
      [5, 1, 4.3], [9, 1, 8.3], [12, 1, 11.3], [10, 2, 4.65], [12, 2, 5.65]
    ].map(function (x) {
      return function (base, H) {
        return {
          c: H.loop(x[0] + ' V', [['R', 'R', x[1] + ' kΩ'], ['D', 'D', 'Si']]),
          fl: [{ p: [[40, 40], [280, 40], [280, 180], [40, 180]], v: [x[0], 0.7, 0, 0], i: x[2] }],
          a: x[2],
          f: 'I = (' + x[0] + ' − 0,7) / ' + x[1] + ' kΩ = ' + tr(x[2]) + ' mA'
        };
      };
    }),

    '5-2-2': [
      [100, 20, 2], [100, 35, 3.5], [150, 20, 3], [200, 25, 5], [80, 50, 4]
    ].map(function (x) {
      return {
        q: 'β = ' + x[0] + ', I_B = ' + x[1] + ' µA. Aktif bölgede I_C kaç mA?',
        a: x[2],
        f: 'I_C = β·I_B = ' + x[0] + ' × ' + x[1] + ' µA = ' + tr(x[2]) + ' mA'
      };
    }),

    '5-2-3': [
      [200, 5, 25], [100, 4, 40], [150, 3, 20], [100, 6, 60], [200, 3, 15]
    ].map(function (x) {
      return {
        q: 'β = ' + x[0] + ' olan transistörde I_C = ' + x[1] + ' mA isteniyor. Aktif bölgede gereken I_B kaç µA?',
        a: x[2],
        f: 'I_B = I_C / β = ' + x[1] + ' mA / ' + x[0] + ' = ' + x[2] + ' µA'
      };
    }),

    '2-4-3': [
      [12, 3, 12], [12, 4, 9], [16, 4, 16], [24, 6, 24], [10, 5, 5]
    ].map(function (x) {
      return {
        q: 'Thévenin eşdeğeri ' + x[0] + ' V ve ' + x[1] + ' Ω olan kaynaktan yüke aktarılabilecek en büyük güç kaç W?',
        a: x[2],
        f: 'P_max = V² / (4R) = ' + (x[0] * x[0]) + ' / ' + (4 * x[1]) + ' = ' + x[2] + ' W'
      };
    }),

    '2-4-5': [
      [12, 3, 2.1, 20, 285], [15, 4, 2, 20, 350], [9, 2, 2, 25, 200], [24, 5, 2.2, 20, 650]
    ].map(function (x) {
      var vfSum = +(x[1] * x[2]).toFixed(1);
      return {
        q: x[0] + ' V ile seri bağlı ' + x[1] + ' LED (her biri V_F = ' + tr(x[2]) + ' V) ' + x[3] + ' mA ile sürülecek. Seri direnç kaç Ω?',
        a: x[4],
        f: 'R = (' + x[0] + ' − ' + x[1] + ' × ' + tr(x[2]) + ') / ' + tr(x[3] / 1000) + ' = (' + x[0] + ' − ' + tr(vfSum) + ') / ' + tr(x[3] / 1000) + ' = ' + x[4] + ' Ω'
      };
    }),

    '6-1-2': [
      [10, 100, 10], [10, 47, 4.7], [5, 60, 12], [2, 30, 15], [10, 68, 6.8]
    ].map(function (x) {
      return function (base, H) {
        return {
          c: H.opInv(['R', 'R1', x[0] + ' kΩ'], ['R', 'R_F', x[1] + ' kΩ']),
          fl: [{ p: [[40, 96], [128, 96], [128, 40], [238, 40], [238, 112], [216, 112]], v: [1, 0, 0, -x[2], -x[2], -x[2]], i: +(1 / x[0]).toFixed(3) }],
          a: x[2],
          f: '|A| = R_F / R1 = ' + x[1] + ' / ' + x[0] + ' = ' + tr(x[2])
        };
      };
    }),

    '6-2-5': [20, 10, 30, 40, 50].map(function (mv) {
      var ans = (mv / 1000) * 21;
      return {
        q: 'Enstrümantasyon yükseltecinde son katın kazancı 1 ve V_2 − V_1 = ' + mv + ' mV. V_o kaç V?',
        a: ans,
        f: 'V_o = (1 + 2R/R_G)(V_2 − V_1) = 21 × ' + mv + ' mV = ' + tr(ans, 2) + ' V'
      };
    }),

    '7-1-3': [
      [1, 9, 0.1], [2, 8, 0.2], [3, 7, 0.3], [1, 3, 0.25], [2, 3, 0.4]
    ].map(function (x) {
      return function (base, H) {
        var sum = x[0] + x[1], g = 1 / x[2];
        return {
          q: 'Evirmeyen yükselteçte R1 = ' + x[0] + ' kΩ, R_F = ' + x[1] + ' kΩ. Geri besleme oranı β kaç?',
          c: H.opNon(['R', 'R1', x[0] + ' kΩ'], ['R', 'R_F', x[1] + ' kΩ']),
          fl: [{ p: [[216, 80], [238, 80], [238, 132], [124, 132], [124, 208]], v: [g, g, g, 1, 0], i: +(1 / x[0]).toFixed(3) }],
          a: x[2],
          f: 'β = R1 / (R1 + R_F) = ' + x[0] + ' / ' + sum + ' = ' + tr(x[2])
        };
      };
    }),

    '8-1-2': [
      [10, 8, 0.8], [10, 12, 1.2], [5, 16, 0.4], [20, 5, 2], [8, 15, 0.96]
    ].map(function (x) {
      return {
        q: 'I = ' + x[0] + ' A, R_DS(on) = ' + x[1] + ' mΩ. İletim kaybı kaç W?',
        a: x[2],
        f: 'P = I² · R = ' + (x[0] * x[0]) + ' × ' + tr(x[1] / 1000) + ' = ' + tr(x[2]) + ' W'
      };
    }),

    '8-1-6': [
      [24, 35, 8.4], [12, 25, 3], [48, 30, 14.4], [36, 25, 9], [24, 65, 15.6]
    ].map(function (x) {
      return {
        q: x[0] + ' V besleme %' + x[1] + ' görev oranıyla PWM ediliyor. Yüke düşen ortalama gerilim kaç V?',
        a: x[2],
        f: 'V_ort = D · V = ' + tr(x[1] / 100) + ' × ' + x[0] + ' = ' + tr(x[2]) + ' V'
      };
    }),

    '8-3-6': [
      [5, 0.8, 0.5, 6, 40, 76.5],
      [8, 0.7, 0.3, 5, 35, 83],
      [10, 0.5, 0.5, 4, 30, 80],
      [6, 0.8, 0.2, 6, 45, 87]
    ].map(function (x) {
      var rth = +(x[1] + x[2] + x[3]).toFixed(2);
      return {
        q: 'MOSFET ' + x[0] + ' W harcıyor. R_th,jc = ' + tr(x[1]) + ', R_th,cs = ' + tr(x[2]) + ', R_th,sa = ' + x[3] + ' °C/W, ortam ' + x[4] + ' °C. Jonksiyon sıcaklığı kaç °C?',
        a: x[5],
        f: 'T_j = ' + x[4] + ' + ' + x[0] + ' × ' + tr(rth) + ' = ' + tr(x[5]) + ' °C'
      };
    }),

    '9-1-1': [
      [12, 5, 500 / 12], [24, 6, 25], [12, 6, 50], [24, 9, 37.5], [20, 4, 20]
    ].map(function (x) {
      return function (base, H) {
        return {
          q: 'İdeal buck dönüştürücü ' + x[0] + ' V\'tan ' + x[1] + ' V üretiyor. Görev oranı yüzde kaç?',
          c: H.buck({ vin: x[0] + ' V' }),
          a: x[2],
          f: 'D = V_o / V_in = ' + x[1] + ' / ' + x[0] + ' = %' + tr(x[2], 1)
        };
      };
    }),

    '9-1-4': [
      [15, 16.5], [18, 20], [22, 25], [34, 40], [18, 25]
    ].map(function (x) {
      var ans = x[0] / x[1] * 100;
      return {
        q: 'Dönüştürücü ' + tr(x[0]) + ' W veriyor ve girişten ' + tr(x[1]) + ' W çekiyor. Verim yüzde kaç?',
        a: ans,
        f: 'η = ' + tr(x[0]) + ' / ' + tr(x[1]) + ' = %' + tr(ans, 1)
      };
    }),

    '9-1-6': [
      [12, 5, 3, 1.25], [24, 12, 4, 2], [24, 6, 6, 1.5], [15, 6, 4, 1.6], [20, 5, 4, 1]
    ].map(function (x) {
      return {
        q: 'İdeal buck ' + x[0] + ' V\'tan ' + x[1] + ' V, ' + x[2] + ' A veriyor. Girişten çekilen ortalama akım kaç A?',
        a: x[3],
        f: 'I_in = P_o / V_in = (' + x[1] + ' × ' + x[2] + ') / ' + x[0] + ' = ' + tr(x[3]) + ' A'
      };
    }),

    '9-2-3': [
      [0.6, 1, 2.5], [0.5, 2, 4], [0.5, 1.5, 3], [0.75, 1.5, 6], [0.2, 1, 1.25]
    ].map(function (x) {
      return {
        q: 'Boost dönüştürücüde D = ' + tr(x[0]) + ', yük akımı ' + tr(x[1]) + ' A. Endüktörün ortalama akımı kaç A?',
        a: x[2],
        f: 'I_L = I_o / (1 − D) = ' + tr(x[1]) + ' / ' + tr(1 - x[0]) + ' = ' + tr(x[2]) + ' A'
      };
    }),

    '10-1-1': [10, 12, 13, 14, 16].map(function (s) {
      var v = +(s * 4.2).toFixed(1);
      return {
        q: s + 'S (' + s + ' seri) Li-ion (NMC) paket tam doluyken kaç V olur?',
        a: v,
        f: 'V_max = ' + s + ' × 4,2 V = ' + tr(v) + ' V'
      };
    }),

    '10-1-2': [
      [3, 10, 4, 12], [2.5, 10, 4, 10], [3, 12, 5, 15], [3.5, 10, 4, 14], [4, 14, 4, 16]
    ].map(function (x) {
      return {
        q: 'Her biri ' + tr(x[0]) + ' Ah olan hücrelerle ' + x[1] + 'S' + x[2] + 'P paket kuruluyor. Paket kapasitesi kaç Ah?',
        a: x[3],
        f: 'Kapasite = ' + x[2] + ' × ' + tr(x[0]) + ' Ah = ' + x[3] + ' Ah'
      };
    }),

    '10-1-3': [
      [36, 12, 432], [48, 10, 480], [24, 15, 360], [36, 15, 540], [48, 20, 960]
    ].map(function (x) {
      return {
        q: x[0] + ' V nominal, ' + x[1] + ' Ah paketin enerjisi kaç Wh?',
        a: x[2],
        f: 'E = V·C = ' + x[0] + ' × ' + x[1] + ' = ' + x[2] + ' Wh'
      };
    }),

    '10-1-5': [
      [12, 2, 24], [10, 3, 30], [15, 3, 45], [20, 2.5, 50], [8, 4, 32]
    ].map(function (x) {
      return {
        q: x[0] + ' Ah paket ' + tr(x[1]) + 'C ile deşarj ediliyor. Akım kaç A?',
        a: x[2],
        f: 'I = ' + tr(x[1]) + ' × ' + x[0] + ' = ' + x[2] + ' A'
      };
    }),

    '10-2-2': [
      [0.5, 100, 5], [0.6, 150, 4], [0.6, 200, 3], [0.9, 150, 6], [1.2, 150, 8]
    ].map(function (x) {
      return {
        q: 'Hücreler arasında ' + tr(x[0]) + ' Ah fark var ve balans akımı ' + x[1] + ' mA. Dengeleme kaç saat sürer?',
        a: x[2],
        f: 't = ' + tr(x[0]) + ' Ah / ' + tr(x[1] / 1000) + ' A = ' + x[2] + ' saat'
      };
    }),

    '10-2-6': [
      [50, 80, 1.5, 10, 50], [40, 90, 2, 6, 60], [60, 90, 1.5, 10, 65], [100, 75, 2, 15, 45], [40, 80, 2, 5, 55]
    ].map(function (x) {
      var used = +(x[2] * x[3]).toFixed(1), pct = Math.round(used / x[0] * 100);
      return {
        q: x[0] + ' Ah paket %' + x[1] + ' SOC\'tan başlayıp ' + tr(x[2]) + ' saat boyunca ' + x[3] + ' A veriyor. Yeni SOC yüzde kaç?',
        a: x[4],
        f: 'Harcanan = ' + tr(used) + ' Ah (%' + pct + ') → SOC = ' + x[1] + ' − ' + pct + ' = %' + x[4]
      };
    }),

    '11-1-1': [
      [0.05, 300, 15], [0.04, 400, 16], [0.06, 300, 18], [0.08, 300, 24], [0.05, 450, 22.5]
    ].map(function (x) {
      return {
        q: 'Motorun zıt EMK sabiti K_e = ' + tr(x[0]) + ' V/(rad/s). ' + x[1] + ' rad/s\'de zıt EMK kaç V?',
        a: x[2],
        f: 'E = K_e·ω = ' + tr(x[0]) + ' × ' + x[1] + ' = ' + tr(x[2]) + ' V'
      };
    }),

    '11-1-2': [
      [24, 0.5, 20, 8], [24, 0.4, 20, 10], [36, 0.5, 30, 12], [48, 0.5, 40, 16], [12, 0.5, 9, 6]
    ].map(function (x) {
      return function (base, H) {
        return {
          c: H.loop(x[0] + ' V', [['R', 'R_a', tr(x[1]) + ' Ω'], ['I', 'L_a', '2 mH'], ['M', 'E', x[2] + ' V']]),
          fl: [{ p: [[40, 40], [160, 40], [280, 40], [280, 180], [40, 180]], v: [x[0], x[2], x[2], 0, 0], i: x[3] * 1000 }],
          a: x[3],
          f: 'I_a = (' + x[0] + ' − ' + x[2] + ') / ' + tr(x[1]) + ' = ' + x[3] + ' A'
        };
      };
    }),

    '11-1-3': [
      [0.05, 8, 0.4], [0.08, 10, 0.8], [0.06, 15, 0.9], [0.12, 5, 0.6], [0.04, 12, 0.48]
    ].map(function (x) {
      return {
        q: 'K_t = ' + tr(x[0]) + ' Nm/A olan motor ' + x[1] + ' A çekiyor. Ürettiği tork kaç Nm?',
        a: x[2],
        f: 'T = K_t·I_a = ' + tr(x[0]) + ' × ' + x[1] + ' = ' + tr(x[2]) + ' Nm'
      };
    }),

    '11-2-1': [
      [4, 50, 1500], [2, 50, 3000], [6, 50, 1000], [4, 60, 1800], [6, 60, 1200]
    ].map(function (x) {
      return {
        q: x[0] + ' kutuplu asenkron motor ' + x[1] + ' Hz şebekede. Senkron hız kaç rpm?',
        a: x[2],
        f: 'n_s = 120·f / P = 120 × ' + x[1] + ' / ' + x[0] + ' = ' + x[2] + ' rpm'
      };
    }),

    '11-2-2': [
      [1440, 4], [1425, 5], [1470, 2], [1410, 6], [1350, 10]
    ].map(function (x) {
      return {
        q: '1500 rpm senkron hızlı 4 kutuplu motor yükte ' + x[0] + ' rpm dönüyor. Kayma yüzde kaç?',
        a: x[1],
        f: 's = (1500 − ' + x[0] + ') / 1500 = %' + x[1]
      };
    }),

    '11-2-3': [
      [7, 3000, 350], [7, 6000, 700], [5, 3000, 250], [4, 6000, 400], [6, 4500, 450]
    ].map(function (x) {
      return {
        q: x[0] + ' kutup çiftli BLDC motor ' + x[1] + ' rpm dönüyor. Elektriksel frekans kaç Hz?',
        a: x[2],
        f: 'f_e = ' + x[0] + ' × (' + x[1] + ' / 60) = ' + x[2] + ' Hz'
      };
    }),

    '11-3-1': [
      [48, 0.4, 120], [24, 0.3, 80], [36, 0.4, 90], [48, 0.8, 60], [24, 0.25, 96]
    ].map(function (x) {
      return {
        q: x[0] + ' V motorun sargı direnci ' + tr(x[1]) + ' Ω. Akım sınırı olmayan bir sürücüde kalkış akımı kaç A olur?',
        a: x[2],
        f: 'I_kalkış = ' + x[0] + ' / ' + tr(x[1]) + ' = ' + x[2] + ' A'
      };
    }),

    '11-3-5': [
      [2, 300, 90], [4, 200, 80], [1, 500, 125], [3, 200, 60], [2, 250, 62.5]
    ].map(function (x) {
      return {
        q: 'Eylemsizliği ' + x[0] + '×10⁻³ kg·m² olan rotor ' + x[1] + ' rad/s dönüyor. Durana kadar geri kazanılabilecek en fazla enerji kaç J?',
        a: x[2],
        f: 'E = ½·J·ω² = 0,5 × ' + x[0] + '×10⁻³ × ' + (x[1] * x[1]) + ' = ' + tr(x[2]) + ' J'
      };
    }),

    // Ünite 12: Savunma Sanayi Mülakat (sayısal şıklar + dinamik adım adım çözüm)
    '12-2-4': [
      [32, '0010 0000', '1101 1111', '1110 0000', ['0101 1001', '1101 1111', '0001 1111', '1110 0000', '1100 0011'], '2⁵', '224'],
      [24, '0001 1000', '1110 0111', '1110 1000', ['0001 1000', '1110 0111', '1001 1000', '1110 1000', '1101 1000'], '16 + 8', '232'],
      [40, '0010 1000', '1101 0111', '1101 1000', ['0010 1000', '1101 0111', '1010 1000', '1101 1000', '1110 1000'], '32 + 8', '216'],
      [48, '0011 0000', '1100 1111', '1101 0000', ['0011 0000', '1100 1111', '1011 0000', '1101 0000', '1110 0000'], '32 + 16', '208']
    ].map(function (x) {
      return {
        q: 'Soru 9: Onluk −' + x[0] + ' sayısını 8 bitlik ikiye tümleyen biçime çevir.',
        o: x[4],
        a: 3,
        f: x[0] + ' = ' + x[1] + ' → ' + x[2] + ' → +1 → ' + x[3],
        s: [
          '+' + x[0] + '\'yi 8 bit ikili yaz: ' + x[0] + ' = ' + x[5] + ' → ' + x[1] + '.',
          'Bütün bitleri ters çevir (1\'e tümleyen): ' + x[2] + '. (' + x[2] + ' değerine 1 eklenmemiş hâl tuzaktır.)',
          '1 ekle: ' + x[2] + ' + 1 = ' + x[3] + '.',
          'Kontrol: 2⁸ − ' + x[0] + ' = ' + x[6] + ' = ' + x[3] + ' ✓.',
          'Doğru cevap: ' + x[3] + '.'
        ]
      };
    }),

    '12-3-2': [
      [4, 200, 628.3, 1256.6, 6000, ['314,2', '471,2', '628,3', '1256,6', '6000,0']],
      [4, 150, 471.2, 942.5, 4500, ['235,6', '314,2', '471,2', '942,5', '4500,0']],
      [6, 150, 314.2, 942.5, 3000, ['157,1', '471,2', '314,2', '942,5', '3000,0']],
      [2, 150, 942.5, 1885.0, 9000, ['471,2', '628,3', '942,5', '1885,0', '9000,0']]
    ].map(function (x) {
      var pairs = x[0] / 2;
      return {
        q: 'Soru 12: ' + x[0] + ' kutuplu bir motor ' + x[1] + ' Hz elektriksel frekansta çalışıyor. Mekanik açısal hızı kaç rad/s?',
        o: x[5],
        a: 2,
        f: 'ω_m = 2π · ' + x[1] + ' / ' + pairs + ' = ' + tr(x[2], 1) + ' rad/s',
        s: [
          x[0] + ' kutup = ' + pairs + ' kutup çifti (P/2 = ' + pairs + ').',
          'Elektriksel açısal hız: ω_e = 2π f = 2π × ' + x[1] + ' = ' + tr(x[3], 1) + ' rad/s.',
          'Mekanik açısal hız: ω_m = ω_e / (P/2) = ' + tr(x[3], 1) + ' / ' + pairs + ' = ' + tr(x[2], 1) + ' rad/s.',
          'rpm ile kontrol: n = 120 f / P = 120 × ' + x[1] + ' / ' + x[0] + ' = ' + x[4] + ' rpm → ' + tr(x[2], 1) + ' rad/s ✓.',
          'Doğru cevap: ' + tr(x[2], 1) + '.'
        ]
      };
    }),

    '12-3-3': [
      [30, 200, 5, 100, 3.125, ['0,5 W', '1 W', '3,125 W', '3 W', '4,25 W']],
      [25, 100, 5, 100, 4, ['1,0 W', '2,0 W', '4,0 W', '3,5 W', '6,25 W']],
      [20, 150, 5, 100, 1.5, ['0,75 W', '1,0 W', '1,5 W', '2,25 W', '2,67 W']],
      [35, 200, 5, 100, 4.5, ['1,5 W', '3,0 W', '4,5 W', '5,0 W', '6,125 W']]
    ].map(function (x) {
      var vrs = x[0] - x[2], isMa = Math.round(vrs / x[1] * 1000), ilMa = Math.round(x[2] / x[3] * 1000), izMa = isMa - ilMa;
      return function (base) {
        return {
          c: patchCircuit(base.c, [['30 V', x[0] + ' V'], [/R_S/, 'R_S\n' + x[1] + ' Ω|' + vrs + ' V'], [/V_Z/, 'V_Z\n' + x[2] + ' V'], [/R_L/, 'R_L\n' + x[3] + ' Ω|' + ilMa + ' mA']]),
          fl: [
            { p: [[40, 40], [165, 40]], v: [x[0], x[2]], i: isMa },
            { p: [[165, 40], [165, 180]], v: [x[2], 0], i: izMa },
            { p: [[165, 40], [270, 40], [270, 180], [165, 180]], v: [x[2], x[2], 0, 0], i: ilMa },
            { p: [[165, 180], [40, 180]], v: [0, 0], i: isMa }
          ],
          o: x[5],
          a: 2,
          e: 'R_s uçlarında ' + x[0] + ' − ' + x[2] + ' = ' + vrs + ' V vardır.',
          f: 'P = ' + vrs + '² / ' + x[1] + ' = ' + (vrs * vrs) + ' / ' + x[1] + ' = ' + tr(x[4], 3) + ' W',
          s: [
            'Zener iletimde: yük düğümü ' + x[2] + ' V\'ta sabit.',
            'R_s uçlarındaki gerilim: ' + x[0] + ' − ' + x[2] + ' = ' + vrs + ' V.',
            'R_s akımı: I_S = ' + vrs + ' V / ' + x[1] + ' Ω = ' + isMa + ' mA.',
            'Yüke I_L = ' + ilMa + ' mA, zenere I_Z = ' + isMa + ' − ' + ilMa + ' = ' + izMa + ' mA akar (I_Z > 0, zener iletimde ✓).',
            'Güç: P = ' + vrs + '² / ' + x[1] + ' = ' + tr(x[4], 3) + ' W. Doğru cevap: ' + x[5][2] + '.'
          ]
        };
      };
    }),

    '12-3-5': [
      [24, 100, 0.4, 5, 19.2, ['15,4 µH', '17,6 µH', '19,2 µH', '21,6 µH', '23,8 µH']],
      [24, 100, 0.5, 4, 30, ['24,0 µH', '26,4 µH', '30,0 µH', '34,0 µH', '36,0 µH']],
      [12, 100, 0.4, 3, 16, ['12,8 µH', '14,4 µH', '16,0 µH', '18,2 µH', '19,2 µH']],
      [48, 100, 0.3, 6, 24, ['18,0 µH', '21,6 µH', '24,0 µH', '28,8 µH', '32,0 µH']]
    ].map(function (x) {
      var tUs = +(1000 / x[1]).toFixed(1), ton = +(x[2] * tUs).toFixed(2);
      return function (base) {
        return {
          q: 'Soru 15: DCM flyback: V_in = ' + x[0] + ' V, f_s = ' + x[1] + ' kHz, D = ' + tr(x[2]) + ', primer tepe akımı ' + x[3] + ' A. Gerekli primer endüktansı L_p nedir?',
          c: patchCircuit(base.c, [[/^V_in\n/, 'V_in\n' + x[0] + ' V']]),
          fl: [{ p: [[30, 40], [110, 40], [110, 120], [110, 190], [30, 190]], v: [x[0], x[0], 0, 0, 0], i: x[3] }],
          o: x[5],
          a: 2,
          f: 'L_p = V_in · D / (f_s · I_pk) = ' + x[0] + ' × ' + tr(x[2]) + ' / (' + x[1] + ' k × ' + x[3] + ') = ' + tr(x[4], 1) + ' µH',
          s: [
            'Periyot: T = 1 / ' + x[1] + ' kHz = ' + tr(tUs) + ' µs. Açık kalma süresi: t_on = D · T = ' + tr(x[2]) + ' × ' + tr(tUs) + ' = ' + tr(ton) + ' µs.',
            'Anahtar kapalıyken primer doğrudan V_in = ' + x[0] + ' V\'a bağlıdır; diyot ters kutupludur.',
            'DCM: akım 0\'dan başlar → V_in = L_p · I_pk / t_on.',
            'L_p = ' + x[0] + ' × ' + tr(ton) + ' µs / ' + x[3] + ' = ' + tr(x[4], 1) + ' µH.',
            'Doğru cevap: ' + x[5][2] + '.'
          ]
        };
      };
    }),

    '12-4-4': [
      [150, 420, 64.3, ['%54,3', '%64,3', '%72,5', '%35,7', '%48,8']],
      [120, 400, 70.0, ['%58,0', '%70,0', '%75,0', '%30,0', '%62,5']],
      [100, 250, 60.0, ['%52,0', '%60,0', '%68,0', '%40,0', '%50,0']],
      [200, 450, 55.6, ['%48,2', '%55,6', '%64,0', '%44,4', '%50,4']]
    ].map(function (x) {
      var oneminus = +(x[0] / x[1]).toFixed(3), d = +(1 - oneminus).toFixed(3), ratio = +(x[1] / x[0]).toFixed(2);
      return function (base) {
        return {
          q: 'Soru 19: İdeal boost DC-DC dönüştürücüde giriş ' + x[0] + ' V, çıkış ' + x[1] + ' V\'a regüle ediliyor. CCM\'de anahtarın görev oranı yaklaşık yüzde kaçtır?',
          c: patchCircuit(base.c, [[/^V_in\n/, 'V_in\n' + x[0] + ' V'], [/R_L/, 'R_L|' + x[1] + ' V']]),
          fl: [
            { p: [[30, 50], [130, 50], [130, 180], [30, 180]], v: [x[0], 0, 0, 0], i: ratio },
            { p: [[220, 50], [290, 50], [290, 180], [220, 180]], v: [x[1], x[1], 0, 0], i: 1 }
          ],
          o: x[3],
          a: 1,
          f: 'D = 1 − ' + x[0] + '/' + x[1] + ' = ' + tr(d) + ' → %' + tr(x[2], 1),
          s: [
            'CCM ideal boost: V_o = V_in / (1 − D).',
            '1 − D = V_in / V_o = ' + x[0] + ' / ' + x[1] + ' = ' + tr(oneminus) + '.',
            'D = 1 − ' + tr(oneminus) + ' = ' + tr(d) + ' → %' + tr(x[2], 1) + '.',
            'Akım oranı I_in / I_o = ' + x[1] + ' / ' + x[0] + ' = ' + tr(ratio) + '.',
            'Doğru cevap: ' + x[3][1] + '.'
          ]
        };
      };
    }),

    '12-4-5': [
      [100, 1, 2, ['1 A', '1,5 A', '1,7 A', '2 A', '2,5 A']],
      [150, 1.5, 3, ['1,5 A', '1 A', '2,25 A', '3 A', '3,75 A']],
      [200, 2, 4, ['2 A', '1 A', '3 A', '4 A', '5 A']],
      [50, 0.5, 1, ['0,5 A', '0,25 A', '0,75 A', '1 A', '1,25 A']]
    ].map(function (x) {
      var scale = x[0] / 100;
      return function (base) {
        return {
          q: 'Soru 20: Devredeki kaynak ' + x[0] + ' VDC veriyor. i akımını bul. (Tüm elemanlar ideal, devre kalıcı durumda.)',
          c: patchCircuit(base.c, [['100 V', x[0] + ' V']]),
          fl: patchFlow(base.fl, scale, scale),
          o: x[3],
          a: 0,
          f: 'R = 30 + (40 ∥ 40) = 50 Ω → I = ' + x[2] + ' A → i = ' + tr(x[1]) + ' A',
          s: [
            'DC kalıcı durum: 2 mF kondansatör açık devre (akım geçmez), 10 mH bobin kısa devre.',
            'Sol kol: 40 Ω + bobin (kısa) = 40 Ω. Sağ kol: 10 Ω + 30 Ω = 40 Ω → paralel: 40 ∥ 40 = 20 Ω.',
            'Toplam: 30 + 20 = 50 Ω → kaynak akımı I = ' + x[0] + ' / 50 = ' + x[2] + ' A.',
            'Üst düğüm gerilimi: ' + x[0] + ' − ' + x[2] + ' × 30 = ' + (40 * scale) + ' V. Kollar eşit olduğu için akım ikiye bölünür: i = ' + tr(x[1]) + ' A.',
            'Doğru cevap: ' + x[3][0] + '.'
          ]
        };
      };
    })
  };

  function templateIds() {
    return Object.keys(TEMPLATES);
  }

  function variantCount(id) {
    return TEMPLATES[id] ? TEMPLATES[id].length : 1;
  }

  function buildVariantAt(id, baseQ, idx, helpers) {
    var copy = {};
    for (var k in baseQ) copy[k] = baseQ[k];
    var list = TEMPLATES[id];
    if (!list || !list.length) return copy;
    var spec = list[idx % list.length];
    var patch = typeof spec === 'function' ? spec(copy, helpers || {}) : spec;
    for (var pk in patch) copy[pk] = patch[pk];
    return copy;
  }

  function buildQuestion(id, baseQ, helpers, randFn) {
    if (!baseQ) return baseQ;
    var list = TEMPLATES[id];
    if (!list || !list.length) return buildVariantAt(id, baseQ, 0, helpers);
    var idx = pickVariantIndex(id, list.length, randFn);
    return buildVariantAt(id, baseQ, idx, helpers);
  }

  root.PirilQGen = {
    pickPerm: pickPerm,
    shuffleLesson: shuffleLesson,
    buildQuestion: buildQuestion,
    buildVariantAt: buildVariantAt,
    templateIds: templateIds,
    variantCount: variantCount,
    resetMix: resetMix,
    patchCircuit: patchCircuit
  };
})(typeof window !== 'undefined' ? window : globalThis);
