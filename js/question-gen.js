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
      f: b1 + ' ' + d1 + ', ' + b2 + ' ' + d2 + ', ' + bm + ' ' + multPow + ' → ' + d1 + d2 + ' × ' + valMult + ' = ' + valStr + ' ' + unit,
      s: [
        'Soldan ilk iki bant ilk iki rakamı verir: ' + b1 + ' = ' + d1 + ', ' + b2 + ' = ' + d2 + ' → ' + d1 + '' + d2 + '.',
        'Üçüncü bant çarpan (sıfır adedi) bandıdır: ' + bm + ' = ' + dm + ' → ' + multPow + ' (' + multDesc + ').',
        'Değeri hesapla: ' + d1 + '' + d2 + ' × ' + valMult + ' = ' + raw + ' Ω' + (unit === 'kΩ' ? ' = ' + valStr + ' kΩ.' : '.'),
        'Dördüncü bant (' + bt + ') tolerans içindir. Sonuç: ' + valStr + ' ' + unit + '.'
      ]
    };
  }

  function makeResistorKur(valStr, bands, valOhm) {
    var d1 = COLORS.indexOf(bands[0]), d2 = COLORS.indexOf(bands[1]), dm = COLORS.indexOf(bands[2]);
    return {
      q: valStr + ' direncin ilk üç bandını seç.',
      a: bands.slice(),
      v: valOhm,
      e: valOhm + ' = ' + d1 + d2 + ' × 10^' + dm + '. İlk iki rakam ve kuvvet olarak ayır.',
      f: d1 + ' ' + bands[0] + ', ' + d2 + ' ' + bands[1] + ', ×10^' + dm + ' ' + bands[2],
      s: [
        'İstenen değeri ohm cinsinden yaz: ' + valStr + ' = ' + valOhm + ' Ω.',
        'İki basamaklı katsayı ve 10 kuvvetine ayır: ' + valOhm + ' = ' + d1 + '' + d2 + ' × 10^' + dm + ' Ω.',
        'İlk iki rakamın renklerini seç: ' + d1 + ' → ' + bands[0] + ', ' + d2 + ' → ' + bands[1] + '.',
        'Üçüncü bant 10 kuvvetidir (' + dm + ' sıfır): ' + bands[2] + '. Dizi: ' + bands.join(' – ') + '.'
      ]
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
      var iA = x[1] / 1000, s = x[2] * 60, pw = x[0] * iA;
      return {
        q: tr(x[0]) + ' V\'luk pilden ' + x[1] + ' mA, ' + x[2] + ' dakika boyunca çekiliyor. Harcanan enerji kaç J?',
        a: x[3],
        f: 'W = V·I·t = ' + tr(x[0]) + ' × ' + tr(iA) + ' × ' + s + ' = ' + x[3] + ' J',
        s: [
          'Akımı ve süreyi SI birimine çevir: I = ' + x[1] + ' mA = ' + tr(iA) + ' A, t = ' + x[2] + ' dk = ' + s + ' s.',
          'Anlık gücü hesapla: P = V·I = ' + tr(x[0]) + ' × ' + tr(iA) + ' = ' + tr(pw) + ' W.',
          'Enerjiyi bul: W = P·t = ' + tr(pw) + ' × ' + s + ' = ' + x[3] + ' J.',
          'Kontrol: 1 W·s = 1 J olduğundan sonuç doğrudan ' + x[3] + ' J olur.'
        ]
      };
    }),

    '1-4-1': [
      [2, 3, 9], [4, 2, 8], [2, 4, 16], [6, 2, 12], [3, 2, 6]
    ].map(function (x) {
      return {
        q: 'Bir kesitten geçen akım i(t) = ' + x[0] + 't A (t saniye). İlk ' + x[1] + ' saniyede geçen yük kaç C?',
        a: x[2],
        e: 'Akım zamana göre değiştiğinde yük, i(t) fonksiyonunun 0\'dan t\'ye integralidir.',
        f: 'Q = ∫₀^' + x[1] + ' ' + x[0] + 't dt = ' + tr(x[0] / 2) + 't² |₀^' + x[1] + ' = ' + x[2] + ' C',
        s: [
          'Akım zamana bağlı olduğu için Q = ∫ i(t) dt uygulanır (t = 0 ile t = ' + x[1] + ' s arası).',
          'Belirsiz integrali al: ∫ ' + x[0] + 't dt = ' + tr(x[0] / 2) + '·t².',
          'Sınırları yerine koy: ' + tr(x[0] / 2) + ' × ' + x[1] + '² − 0 = ' + tr(x[0] / 2) + ' × ' + (x[1] * x[1]) + ' = ' + x[2] + ' C.',
          'Geometrik kontrol: t = ' + x[1] + ' s anında tepe akım ' + (x[0] * x[1]) + ' A; üçgen alanı ½ × ' + x[1] + ' × ' + (x[0] * x[1]) + ' = ' + x[2] + ' C ✓.'
        ]
      };
    }),

    '1-4-2': [
      [12, 5, 1, 35], [12, 4, 1, 32], [15, 5, 2, 25], [18, 6, 2, 36], [10, 4, 1, 24]
    ].map(function (x) {
      var vnet = x[0] - x[1], ima = vnet / x[2];
      return function (base) {
        return {
          q: 'İki kaynak birbirine karşı bağlı. ' + x[1] + ' V kaynağın soğurduğu (şarj olarak aldığı) güç kaç mW?',
          c: patchCircuit(base.c, [['12 V', x[0] + ' V'], ['R\n1 kΩ', 'R\n' + x[2] + ' kΩ'], ['V_2\n5 V', 'V_2\n' + x[1] + ' V']]),
          a: x[3],
          e: 'Büyük kaynak akımın yönünü belirler; ters bağlı küçük kaynak şarj olarak güç alır.',
          f: 'I = (' + x[0] + ' − ' + x[1] + ') / ' + x[2] + ' kΩ = ' + tr(ima) + ' mA → P = ' + tr(x[3]) + ' mW',
          s: [
            'Karşı bağlı iki kaynağın net gerilimi: V_net = ' + x[0] + ' − ' + x[1] + ' = ' + vnet + ' V.',
            'Devre akımı (kΩ olduğundan mA): I = ' + vnet + ' V / ' + x[2] + ' kΩ = ' + tr(ima) + ' mA.',
            'Akım ' + x[1] + ' V kaynağın + ucundan girdiği için bu kaynak güç soğurur: P = ' + x[1] + ' V × ' + tr(ima) + ' mA = ' + tr(x[3]) + ' mW.',
            'Güç dengesi: ' + x[0] + ' V kaynağı ' + tr(x[0] * ima) + ' mW üretir; R ' + tr(ima * ima * x[2]) + ' mW ısıtır, ' + x[1] + ' V ' + tr(x[3]) + ' mW depolar ✓.'
          ]
        };
      };
    }),

    '1-4-4': [
      [4, 10, 20], [6, 8, 24], [5, 12, 30], [4, 6, 12], [8, 7, 28]
    ].map(function (x) {
      return {
        q: 'Üçgen biçimli bir akım darbesi 0\'dan ' + x[0] + ' A tepeye çıkıp toplam ' + x[1] + ' ms\'de sıfıra iniyor. Taşınan yük kaç mC?',
        a: x[2],
        e: 'Taşınan toplam yük, akım–zaman grafiğinin altında kalan alandır.',
        f: 'Q = ½ × ' + x[0] + ' A × ' + x[1] + ' ms = ' + x[2] + ' mC',
        s: [
          'Üçgen darbe altındaki alan Q = ½ × taban × yükseklik formülüyle bulunur.',
          'Yükseklik I_tepe = ' + x[0] + ' A, taban T = ' + x[1] + ' ms.',
          'Hesapla: Q = 0,5 × ' + x[0] + ' A × ' + x[1] + ' ms = ' + x[2] + ' mC.',
          'A·ms = mC olduğundan ek birim dönüşümü gerekmez; sonuç ' + x[2] + ' mC.'
        ]
      };
    }),

    '1-4-6': [
      [12.6, 11.4, 20, 60], [12.6, 11.8, 20, 40], [12.4, 11.4, 20, 50], [25.2, 23.8, 20, 70], [12.8, 11.0, 20, 90]
    ].map(function (x) {
      var dv = +(x[0] - x[1]).toFixed(2);
      return {
        q: 'Bir akü boşta ' + tr(x[0]) + ' V, ' + x[2] + ' A çekilirken ' + tr(x[1]) + ' V ölçülüyor. İç direnci kaç mΩ?',
        a: x[3],
        e: 'Açık devre gerilimi ile yük altındaki terminal gerilimi arasındaki fark iç dirençte düşer.',
        f: 'r = (' + tr(x[0]) + ' − ' + tr(x[1]) + ') / ' + x[2] + ' = ' + x[3] + ' mΩ',
        s: [
          'Yük altında iç dirençteki gerilim düşümü: ΔV = V_boşta − V_yük = ' + tr(x[0]) + ' − ' + tr(x[1]) + ' = ' + tr(dv) + ' V.',
          'Ohm yasasıyla iç direnci bul: r = ΔV / I = ' + tr(dv) + ' V / ' + x[2] + ' A = ' + tr(x[3] / 1000) + ' Ω.',
          'mΩ cinsine çevir (× 1000): r = ' + x[3] + ' mΩ.',
          'Kayıp güç kontrolü: akü içinde I²r = ' + (x[2] * x[2]) + ' × ' + tr(x[3] / 1000) + ' = ' + tr(x[2] * dv) + ' W ısıya dönüşür.'
        ]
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
        var rtot = x[1] + x[2], i = x[0] / rtot;
        return {
          c: patchCircuit(base.c, [['12 V', x[0] + ' V'], ['R1\n6 kΩ', 'R1\n' + x[1] + ' kΩ'], ['R2\n3 kΩ', 'R2\n' + x[2] + ' kΩ']]),
          a: x[3],
          f: 'V_Th = ' + x[0] + ' × ' + x[2] + ' / (' + x[1] + ' + ' + x[2] + ') = ' + x[3] + ' V',
          s: [
            'a–b uçları açıkken çıkıştan akım çekilmez; sağdaki seri kolda akım sıfır olduğundan düşüm olmaz.',
            'Sol çevrim akımı: I = ' + x[0] + ' / (' + x[1] + ' + ' + x[2] + ') = ' + tr(i) + ' mA.',
            'a–b açık devre gerilimi R2 üzerindedir: V_Th = ' + x[0] + ' × ' + x[2] + ' / ' + rtot + ' = ' + tr(x[3]) + ' V.',
            'Kontrol: R1 üzerindeki düşüm ' + tr(i * x[1]) + ' V ve ' + tr(i * x[1]) + ' + ' + tr(x[3]) + ' = ' + x[0] + ' V ✓.'
          ]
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
          f: 'R_Th = ' + x[1] + ' ∥ ' + x[2] + ' = ' + x[3] + ' kΩ',
          s: [
            'Bağımsız gerilim kaynağını pasifleştir: ' + x[0] + ' V kaynağı kısa devre (tel) yap.',
            'a–b uçlarından içeri bakıldığında R1\'in üst ucu toprakla (alt rayla) birleşir.',
            'Dolayısıyla R1 (' + x[1] + ' kΩ) ve R2 (' + x[2] + ' kΩ) birbirine paralel olur.',
            'Eşdeğer direnç: R_Th = (' + x[1] + ' × ' + x[2] + ') / (' + x[1] + ' + ' + x[2] + ') = ' + x[3] + ' kΩ.'
          ]
        };
      };
    }),

    '3-4-1': [
      [12, 6, 2, 3, 6, 8],
      [15, 6, 2, 3, 6, 9.5],
      [18, 9, 2, 3, 6, 12],
      [16, 4, 2, 4, 4, 9],
      [20, 5, 4, 2, 4, 7.5]
    ].map(function (x) {
      var g = 1 / x[2] + 1 / x[3] + 1 / x[4], rhs = x[0] / x[2] + x[1] / x[3];
      var i1 = (x[0] - x[5]) / x[2], i2 = (x[5] - x[1]) / x[3], i3 = x[5] / x[4];
      return function (base) {
        return {
          c: patchCircuit(base.c, [
            ['V_1\n12 V', 'V_1\n' + x[0] + ' V'],
            ['V_2\n6 V', 'V_2\n' + x[1] + ' V'],
            ['R1\n2 kΩ', 'R1\n' + x[2] + ' kΩ'],
            ['R2\n3 kΩ', 'R2\n' + x[3] + ' kΩ'],
            ['R3\n6 kΩ', 'R3\n' + x[4] + ' kΩ']
          ]),
          a: x[5],
          e: 'Üst orta düğümü V kabul edip çıkan üç kolun KCL denklemini kur.',
          f: '(V − ' + x[0] + ')/' + x[2] + ' + (V − ' + x[1] + ')/' + x[3] + ' + V/' + x[4] + ' = 0 → V = ' + tr(x[5]) + ' V',
          s: [
            'Alt düğümü referans (0 V) seç, R3 üstündeki düğüme V de.',
            'Düğümden çıkan akımlar (KCL): (V − ' + x[0] + ')/' + x[2] + ' + (V − ' + x[1] + ')/' + x[3] + ' + V/' + x[4] + ' = 0.',
            'Terimleri topla: V·(1/' + x[2] + ' + 1/' + x[3] + ' + 1/' + x[4] + ') = ' + tr(g) + '·V = ' + tr(rhs) + '.',
            'Çözüm: V = ' + tr(rhs) + ' / ' + tr(g) + ' = ' + tr(x[5]) + ' V. Kontrol: I₁=' + tr(i1) + ' mA = I₂(' + tr(Math.abs(i2)) + ') + I₃(' + tr(i3) + ') ✓.'
          ]
        };
      };
    }),

    '3-4-2': [
      [12, 6, 2], [15, 9, 3], [12, 12, 4], [18, 15, 5], [24, 18, 6]
    ].map(function (x) {
      var scale = x[1] / 6;
      return function (base) {
        return {
          c: patchCircuit(base.c, [['V_1\n12 V', 'V_1\n' + x[0] + ' V'], ['V_2\n6 V', 'V_2\n' + x[1] + ' V']]),
          fl: patchFlow(base.fl, scale, scale),
          a: x[2],
          e: 'Süperpozisyonda etkisiz gerilim kaynağı kısa devre edilir; R1 ve R3 paralel olur.',
          f: 'R1 ∥ R3 = 1,5 kΩ → V = ' + x[1] + ' × 1,5 / (3 + 1,5) = ' + x[2] + ' V',
          s: [
            'Yalnız V_2 (' + x[1] + ' V) kaynağı etkin: V_1 (' + x[0] + ' V) kısa devre yapılır.',
            'Kısa devre nedeniyle R1 (2 kΩ) ve R3 (6 kΩ) toprağa paralel bağlanır: R1 ∥ R3 = (2×6)/(2+6) = 1,5 kΩ.',
            'R2 (3 kΩ) üzerinden gerilim bölücü uygula: V_R3 = ' + x[1] + ' × 1,5 / (3 + 1,5) = ' + x[1] + ' / 3 = ' + x[2] + ' V.',
            'Akım kontrolü: V_2 kolundan ' + tr(x[1] / 4.5) + ' mA çıkar; R1 ve R3 arasında 3:1 paylaşılır ✓.'
          ]
        };
      };
    }),

    '3-4-3': [
      [16, 2], [24, 3], [32, 4], [12, 1.5], [20, 2.5]
    ].map(function (x) {
      var va = x[0] / 2, vb = va / 2, vc = vb / 2;
      return function (base) {
        return {
          c: patchCircuit(base.c, [['16 V', x[0] + ' V']]),
          a: vc,
          e: 'Merdiveni sağdan sola indirge: her basamak eşit iki koldan oluştuğu için gerilim yarıya iner.',
          f: 'R_eş = 2 kΩ → V_A = ' + tr(va) + ' V, V_B = ' + tr(vb) + ' V, V_C = ' + tr(vc) + ' V',
          s: [
            'En sağ basamak: R5 + R6 = 1 + 1 = 2 kΩ. R4 (2 kΩ) ile paralel → 2 ∥ 2 = 1 kΩ.',
            'Bir sola git: R3 (1 kΩ) + 1 kΩ = 2 kΩ; R2 (2 kΩ) ile paralel = 1 kΩ. Toplam R_eş = R1 + 1 = 2 kΩ.',
            'Düğüm A gerilim bölücüyle V_A = ' + x[0] + ' × 1 / (1 + 1) = ' + tr(va) + ' V.',
            'Her basamak 2 kΩ–2 kΩ böldüğü için V_B = ' + tr(vb) + ' V ve V_C = ' + tr(vc) + ' V olur.'
          ]
        };
      };
    }),

    '3-4-4': [
      [1, 2, 2, 2],
      [2, 2, 2, 2],
      [3, 6, 2, 2],
      [3, 6, 4, 4],
      [6, 6, 4, 4]
    ].map(function (x) {
      var left = x[0] * x[1] / (x[0] + x[1]), right = x[2] * x[3] / (x[2] + x[3]), rth = left + right;
      return function (base) {
        return {
          c: patchCircuit(base.c, [
            ['R1\n1 kΩ', 'R1\n' + x[0] + ' kΩ'],
            ['R2\n2 kΩ', 'R2\n' + x[1] + ' kΩ'],
            ['R3\n2 kΩ', 'R3\n' + x[2] + ' kΩ'],
            ['R4\n2 kΩ', 'R4\n' + x[3] + ' kΩ']
          ]),
          fl: null,
          a: rth,
          e: 'Kaynak kısa devreyken üst ve alt ray aynı düğüm olur; a ve b uçlarındaki paralelleri ayrı topla.',
          f: 'R_Th = (' + x[0] + ' ∥ ' + x[1] + ') + (' + x[2] + ' ∥ ' + x[3] + ') = ' + tr(left) + ' + ' + tr(right) + ' = ' + tr(rth, 2) + ' kΩ',
          s: [
            'Gerilim kaynağını kısa devre yap; üst ray ve alt ray aynı referans noktası olur.',
            'a ucundan görülen direnç: R1 ∥ R2 = ' + x[0] + ' ∥ ' + x[1] + ' = ' + tr(left) + ' kΩ.',
            'b ucundan görülen direnç: R3 ∥ R4 = ' + x[2] + ' ∥ ' + x[3] + ' = ' + tr(right) + ' kΩ.',
            'a ile b arasında bu iki grup ortak düğüm üzerinden seridir: R_Th = ' + tr(left) + ' + ' + tr(right) + ' = ' + tr(rth, 2) + ' kΩ.'
          ]
        };
      };
    }),

    '3-4-5': [
      [12, 6, 3, 4],
      [18, 6, 3, 4],
      [24, 6, 3, 4],
      [15, 3, 6, 2],
      [20, 6, 6, 2]
    ].map(function (x) {
      var vth = x[0] * x[2] / (x[1] + x[2]), r12 = x[1] * x[2] / (x[1] + x[2]), rth = r12 + x[3], ino = vth / rth;
      var r23 = x[2] * x[3] / (x[2] + x[3]), v1 = x[0] * r23 / (x[1] + r23), i1 = (x[0] - v1) / x[1], i2 = v1 / x[2], i3 = v1 / x[3];
      return function (base) {
        return {
          c: patchCircuit(base.c, [
            ['12 V', x[0] + ' V'],
            ['R1\n6 kΩ', 'R1\n' + x[1] + ' kΩ'],
            ['R2\n3 kΩ', 'R2\n' + x[2] + ' kΩ'],
            ['R3\n4 kΩ', 'R3\n' + x[3] + ' kΩ']
          ]),
          fl: [
            { p: [[40, 40], [160, 40]], v: [x[0], +v1.toFixed(3)], i: +i1.toFixed(3) },
            { p: [[160, 40], [160, 180]], v: [+v1.toFixed(3), 0], i: +i2.toFixed(3) },
            { p: [[160, 40], [285, 40]], v: [+v1.toFixed(3), 0], i: +i3.toFixed(3) },
            { p: [[285, 40], [285, 180], [160, 180]], v: [0, 0, 0], i: +i3.toFixed(3) },
            { p: [[160, 180], [40, 180]], v: [0, 0], i: +i1.toFixed(3) }
          ],
          a: ino,
          e: 'Önce a–b açıkken V_Th\'yi ve kaynak kısa iken R_Th\'yi bul; ardından I_N = V_Th / R_Th hesapla.',
          f: 'V_Th = ' + tr(vth) + ' V, R_Th = ' + tr(rth) + ' kΩ → I_N = ' + tr(ino) + ' mA',
          s: [
            'Açık devre gerilimi (R3 akımsız): V_Th = ' + x[0] + ' × ' + x[2] + ' / (' + x[1] + ' + ' + x[2] + ') = ' + tr(vth) + ' V.',
            'a–b\'den görülen Thévenin direnci: R_Th = (' + x[1] + ' ∥ ' + x[2] + ') + ' + x[3] + ' = ' + tr(r12) + ' + ' + x[3] + ' = ' + tr(rth) + ' kΩ.',
            'Norton akımı (a–b kısa devredeyken akan akım): I_N = V_Th / R_Th = ' + tr(vth) + ' / ' + tr(rth) + ' = ' + tr(ino) + ' mA.',
            'Doğrudan düğüm kontrolü: orta düğüm ' + tr(v1) + ' V, R3\'ten ' + tr(v1) + '/' + x[3] + ' = ' + tr(i3) + ' mA akar ✓.'
          ]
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
          f: 'τ = R·C = ' + x[1] + ' kΩ × ' + x[2] + ' µF = ' + tr(x[3]) + ' s',
          s: [
            'Birimleri dönüştür: R = ' + x[1] + ' kΩ = ' + (x[1] * 1000) + ' Ω, C = ' + x[2] + ' µF = ' + x[2] + '×10⁻⁶ F.',
            'Zaman sabitini hesapla: τ = R·C = ' + x[1] + '×10³ × ' + x[2] + '×10⁻⁶ = ' + tr(x[3]) + ' s.',
            'Bu sürede kondansatör toplam değişimin %63,2\'sine (' + tr(x[0] * 0.632, 2) + ' V) ulaşır.',
            '5τ = ' + tr(5 * x[3]) + ' s sonunda dolma pratik olarak (%99,3) tamamlanmış sayılır.'
          ]
        };
      };
    }),

    '4-2-2': [5, 8, 10, 12, 15].map(function (v) {
      var ans = v * (1 - Math.exp(-1));
      return {
        q: 'Boş kondansatör ' + v + ' V kaynaktan R üzerinden doluyor. t = τ anında gerilimi kaç V?',
        a: ans,
        f: 'v = ' + v + ' (1 − e⁻¹) = ' + tr(ans, 2) + ' V',
        s: [
          'Sıfırdan dolma denklemi: v_C(t) = V_s · (1 − e^(−t/τ)).',
          't = τ yerine koy: t / τ = 1 → e⁻¹ ≈ 0,3679.',
          'Katsayı: 1 − 0,3679 = 0,6321 (yani son değerin %63,2\'si).',
          'Çarpım: v_C(τ) = ' + v + ' × 0,6321 = ' + tr(ans, 2) + ' V.'
        ]
      };
    }),

    '4-3-1': [12, 9, 10, 15, 20].map(function (v) {
      var ans = v * Math.exp(-1);
      return {
        q: v + ' V\'a dolu kondansatör R üzerinden boşalıyor. t = τ anında gerilimi kaç V?',
        a: ans,
        f: 'v = ' + v + '·e⁻¹ = ' + tr(ans, 2) + ' V',
        s: [
          'Boşalma denklemi: v_C(t) = V_0 · e^(−t/τ).',
          't = τ anında üs −1 olur: e⁻¹ ≈ 0,3679 (%36,8 kalır).',
          'Çarpım: v_C(τ) = ' + v + ' × 0,3679 = ' + tr(ans, 2) + ' V.',
          'Kontrol: gerilimin %63,2\'si (' + tr(v - ans, 2) + ' V) bu sürede boşalmıştır.'
        ]
      };
    }),

    '4-3-2': [
      [100, 10, 1], [200, 10, 2], [50, 10, 0.5], [100, 22, 2.2], [150, 10, 1.5]
    ].map(function (x) {
      var tau = x[0] * x[1] / 1000, ans = tau * Math.LN2;
      return {
        q: 'R = ' + x[0] + ' kΩ, C = ' + x[1] + ' µF. Boşalırken gerilim kaç saniyede yarıya iner?',
        a: ans,
        f: 't = 0,693·τ = 0,693 × ' + tr(tau) + ' s = ' + tr(ans) + ' s',
        s: [
          'Zaman sabitini bul: τ = R·C = ' + x[0] + ' kΩ × ' + x[1] + ' µF = ' + tr(tau) + ' s.',
          'Yarıya inme koşulu: V_0·e^(−t/τ) = 0,5·V_0 → e^(−t/τ) = 0,5.',
          'İki tarafın doğal logaritmasını al: t = τ·ln(2) ≈ 0,693·τ.',
          'Hesapla: t = 0,693 × ' + tr(tau) + ' = ' + tr(ans) + ' s.'
        ]
      };
    }),

    '4-3-5': [
      [1, 100], [2, 100], [1, 330], [4, 100], [5, 100]
    ].map(function (x) {
      var tauMs = x[0] * x[1] / 1000, ans = 1 / (2 * Math.PI * (x[0] * 1e3) * (x[1] * 1e-9)) / 1e3;
      return {
        q: 'R = ' + x[0] + ' kΩ, C = ' + x[1] + ' nF alçak geçiren filtrenin kesim frekansı kaç kHz?',
        a: ans,
        f: 'f_c = 1 / (2πRC) = ' + tr(ans, 2) + ' kHz',
        s: [
          'RC çarpımını bul: R·C = ' + x[0] + ' kΩ × ' + x[1] + ' nF = ' + tr(tauMs, 3) + ' ms.',
          'Kesim frekansı formülü: f_c = 1 / (2π·R·C).',
          'Yerine koy: f_c = 1 / (6,283 × ' + tr(tauMs, 3) + '×10⁻³) = ' + tr(ans * 1000, 0) + ' Hz.',
          'kHz cinsine çevir: ' + tr(ans, 2) + ' kHz (bu noktada çıkış genliği −3 dB düşer).'
        ]
      };
    }),

    '4-4-1': [
      [12, 6, 3, 100], [12, 4, 12, 100], [18, 12, 6, 100], [15, 10, 15, 100], [10, 10, 10, 100]
    ].map(function (x) {
      var rth = x[1] * x[2] / (x[1] + x[2]), vth = x[0] * x[2] / (x[1] + x[2]), tau = rth * x[3] / 1000;
      var vc = +(vth * (1 - Math.exp(-1))).toFixed(2), i1 = +((x[0] - vc) / x[1]).toFixed(2), i2 = +(vc / x[2]).toFixed(2), ic = Math.max(0.05, +(i1 - i2).toFixed(2));
      return function (base) {
        return {
          c: patchCircuit(base.c, [
            ['12 V', x[0] + ' V'],
            ['R1\n6 kΩ', 'R1\n' + x[1] + ' kΩ'],
            ['R2\n3 kΩ', 'R2\n' + x[2] + ' kΩ'],
            ['C\n100 µF', 'C\n' + x[3] + ' µF']
          ]),
          fl: [
            { p: [[20, 40], [130, 40]], v: [x[0], vc], i: i1 },
            { p: [[130, 40], [130, 190]], v: [vc, 0], i: i2 },
            { p: [[130, 40], [230, 40], [230, 190], [130, 190]], v: [vc, vc, 0, 0], i: ic },
            { p: [[130, 190], [20, 190]], v: [0, 0], i: i1 }
          ],
          a: tau,
          e: 'Kondansatörün gördüğü direnç, kaynak kısa devre edilerek bulunan Thévenin direncidir.',
          f: 'R_Th = ' + x[1] + ' ∥ ' + x[2] + ' = ' + tr(rth) + ' kΩ → τ = ' + tr(tau) + ' s',
          s: [
            'Kondansatör uçlarından Thévenin eşdeğeri al: ' + x[0] + ' V kaynağı kısa devre et.',
            'R1 (' + x[1] + ' kΩ) ve R2 (' + x[2] + ' kΩ) paralel bağlanır: R_Th = ' + tr(rth) + ' kΩ.',
            'Zaman sabitini bul: τ = R_Th·C = ' + tr(rth) + ' kΩ × ' + x[3] + ' µF = ' + tr(tau) + ' s.',
            'Dikkat: kondansatör yalnızca R1 üzerinden değil, R1 ∥ R2 eşdeğeri üzerinden dolar.'
          ]
        };
      };
    }),

    '4-4-2': [
      [12, 6, 3, 100], [15, 6, 3, 100], [12, 4, 12, 100], [18, 12, 6, 100], [14, 10, 10, 100]
    ].map(function (x) {
      var rth = x[1] * x[2] / (x[1] + x[2]), vth = x[0] * x[2] / (x[1] + x[2]), tau = rth * x[3] / 1000;
      var vc = vth * (1 - Math.exp(-1)), i1 = +((x[0] - vc) / x[1]).toFixed(2), i2 = +(vc / x[2]).toFixed(2), ic = Math.max(0.05, +(i1 - i2).toFixed(2));
      return function (base) {
        return {
          q: 'Boş kondansatör t = 0\'da devreye giriyor. t = ' + tr(tau) + ' s\'de gerilimi kaç V?',
          c: patchCircuit(base.c, [
            ['12 V', x[0] + ' V'],
            ['R1\n6 kΩ', 'R1\n' + x[1] + ' kΩ'],
            ['R2\n3 kΩ', 'R2\n' + x[2] + ' kΩ'],
            ['C\n100 µF', 'C\n' + x[3] + ' µF']
          ]),
          fl: [
            { p: [[20, 40], [130, 40]], v: [x[0], +vc.toFixed(2)], i: i1 },
            { p: [[130, 40], [130, 190]], v: [+vc.toFixed(2), 0], i: i2 },
            { p: [[130, 40], [230, 40], [230, 190], [130, 190]], v: [+vc.toFixed(2), +vc.toFixed(2), 0, 0], i: ic },
            { p: [[130, 190], [20, 190]], v: [0, 0], i: i1 }
          ],
          a: vc,
          e: 'Kondansatörün ulaşacağı son gerilim Thévenin açık devre gerilimidir; geçen süre tam 1·τ\'dur.',
          f: 'V_Th = ' + tr(vth) + ' V → v = ' + tr(vth) + ' (1 − e⁻¹) = ' + tr(vc, 2) + ' V',
          s: [
            'Açık devre Thévenin gerilimi: V_Th = ' + x[0] + ' × ' + x[2] + ' / (' + x[1] + ' + ' + x[2] + ') = ' + tr(vth) + ' V.',
            'Zaman sabiti: R_Th = ' + x[1] + ' ∥ ' + x[2] + ' = ' + tr(rth) + ' kΩ → τ = ' + tr(tau) + ' s.',
            'Verilen an t = ' + tr(tau) + ' s tam 1τ olduğundan oran 1 − e⁻¹ ≈ 0,6321\'dir.',
            'Gerilim: v_C = ' + tr(vth) + ' × 0,6321 = ' + tr(vc, 2) + ' V.'
          ]
        };
      };
    }),

    '4-4-3': [
      [2, 47, 10, 10, 6],
      [1, 100, 10, 9, 5],
      [2, 60, 10, 10, 8],
      [4, 22, 10, 12, 8],
      [3, 47, 10, 11, 9]
    ].map(function (x) {
      var tau = x[1] * x[2] / 1000, span = x[3] - x[0], rem = x[3] - x[4], ratio = span / rem, t = tau * Math.log(ratio);
      return {
        q: 'Kondansatör ' + x[0] + ' V\'tan başlayıp ' + x[1] + ' kΩ üzerinden ' + x[3] + ' V\'a doluyor, C = ' + x[2] + ' µF. ' + x[4] + ' V\'a kaç saniyede ulaşır?',
        a: t,
        e: 'Başlangıç gerilimi sıfır değil; genel adım yanıtı v(t) = V_∞ − (V_∞ − V_0)e^(−t/τ) kullanılır.',
        f: 'τ = ' + tr(tau, 3) + ' s → t = τ·ln(' + span + '/' + rem + ') = ' + tr(t) + ' s',
        s: [
          'Zaman sabiti: τ = R·C = ' + x[1] + ' kΩ × ' + x[2] + ' µF = ' + tr(tau, 3) + ' s.',
          'Genel RC denklemi: v(t) = ' + x[3] + ' − (' + x[3] + ' − ' + x[0] + ')·e^(−t/τ) = ' + x[3] + ' − ' + span + '·e^(−t/τ).',
          'Hedef v(t) = ' + x[4] + ' V koy: ' + span + '·e^(−t/τ) = ' + x[3] + ' − ' + x[4] + ' = ' + rem + ' → e^(t/τ) = ' + tr(ratio, 3) + '.',
          'Logaritmayı al: t = ' + tr(tau, 3) + ' × ln(' + tr(ratio, 3) + ') = ' + tr(t) + ' s.'
        ]
      };
    }),

    '4-4-4': [
      [1, 10, 100], [2, 10, 100], [1, 22, 100], [4.7, 10, 100], [1, 10, 47]
    ].map(function (x) {
      var rtot = x[0] + 2 * x[1], f = 1 / (Math.LN2 * (rtot * 1e3) * (x[2] * 1e-9));
      return {
        q: '555 kararsız (astable) modda R_A = ' + tr(x[0]) + ' kΩ, R_B = ' + tr(x[1]) + ' kΩ, C = ' + x[2] + ' nF. Çıkış frekansı kaç Hz?',
        a: f,
        e: 'C, R_A + R_B üzerinden dolar, yalnız R_B üzerinden boşalır.',
        f: 'f = 1 / (ln2 · (' + tr(x[0]) + ' + 2·' + tr(x[1]) + ') kΩ · ' + x[2] + ' nF) = ' + tr(f, 0) + ' Hz',
        s: [
          '555 kararsız modda toplam periyot: T = ln(2)·(R_A + 2R_B)·C.',
          'Eşdeğer direnç toplamı: R_A + 2R_B = ' + tr(x[0]) + ' + ' + tr(2 * x[1]) + ' = ' + tr(rtot) + ' kΩ.',
          'Periyot hesabı: T ≈ 0,6931 × ' + tr(rtot) + '×10³ × ' + x[2] + '×10⁻⁹ = ' + tr(1000 / f, 2) + ' ms.',
          'Frekans: f = 1 / T = ' + tr(f, 1) + ' Hz.'
        ]
      };
    }),

    '4-4-5': [3, 2, 4, 5, 10].map(function (ratio) {
      var ans = 1 / Math.sqrt(1 + ratio * ratio);
      return {
        q: 'Birinci dereceden RC alçak geçiren filtrede f = ' + ratio + '·f_c iken genlik oranı |V_o / V_i| kaç?',
        a: ans,
        e: 'Alçak geçiren RC devrede transfer fonksiyonu büyüklüğü 1 / √(1 + (f/f_c)²) bağıntısıyla verilir.',
        f: '|H| = 1 / √(1 + ' + (ratio * ratio) + ') = ' + tr(ans),
        s: [
          '1. derece alçak geçiren transfer kazancı: |H(f)| = 1 / √(1 + (f / f_c)²).',
          'Frekans oranını koy: f / f_c = ' + ratio + ' → (f / f_c)² = ' + (ratio * ratio) + '.',
          'Paydayı hesapla: √(1 + ' + (ratio * ratio) + ') = √' + (1 + ratio * ratio) + ' = ' + tr(Math.sqrt(1 + ratio * ratio)) + '.',
          'Bölüm: |H| = 1 / ' + tr(Math.sqrt(1 + ratio * ratio)) + ' = ' + tr(ans) + ' (' + tr(20 * Math.log10(ans), 1) + ' dB).'
        ]
      };
    }),

    // Ünite 5–11
    '5-1-2': [
      [5, 1, 4.3], [9, 1, 8.3], [12, 1, 11.3], [10, 2, 4.65], [12, 2, 5.65]
    ].map(function (x) {
      var vr = +(x[0] - 0.7).toFixed(2);
      return function (base, H) {
        return {
          c: H.loop(x[0] + ' V', [['R', 'R', x[1] + ' kΩ'], ['D', 'D', 'Si']]),
          fl: [{ p: [[40, 40], [280, 40], [280, 180], [40, 180]], v: [x[0], 0.7, 0, 0], i: x[2] }],
          a: x[2],
          f: 'I = (' + x[0] + ' − 0,7) / ' + x[1] + ' kΩ = ' + tr(x[2]) + ' mA',
          s: [
            'Silisyum diyot iletimde sabit V_D ≈ 0,7 V gerilim düşümü gösterir.',
            'Direnç uçlarındaki gerilim: V_R = ' + x[0] + ' − 0,7 = ' + tr(vr) + ' V.',
            'Ohm yasası (kΩ → mA): I = ' + tr(vr) + ' V / ' + x[1] + ' kΩ = ' + tr(x[2]) + ' mA.',
            'Diyot gücü kontrolü: P_D = 0,7 × ' + tr(x[2]) + ' = ' + tr(0.7 * x[2], 2) + ' mW.'
          ]
        };
      };
    }),

    '5-2-2': [
      [100, 20, 2], [100, 35, 3.5], [150, 20, 3], [200, 25, 5], [80, 50, 4]
    ].map(function (x) {
      return {
        q: 'β = ' + x[0] + ', I_B = ' + x[1] + ' µA. Aktif bölgede I_C kaç mA?',
        a: x[2],
        f: 'I_C = β·I_B = ' + x[0] + ' × ' + x[1] + ' µA = ' + tr(x[2]) + ' mA',
        s: [
          'BJT aktif bölgede akım kazancı: I_C = β · I_B.',
          'Baz akımını çarp: I_C = ' + x[0] + ' × ' + x[1] + ' µA = ' + (x[0] * x[1]) + ' µA.',
          'µA değerini mA\'ya çevir (÷ 1000): I_C = ' + tr(x[2]) + ' mA.',
          'Emetör akımı notu: I_E = I_C + I_B = ' + tr(x[2] + x[1] / 1000, 3) + ' mA.'
        ]
      };
    }),

    '5-2-3': [
      [200, 5, 25], [100, 4, 40], [150, 3, 20], [100, 6, 60], [200, 3, 15]
    ].map(function (x) {
      return {
        q: 'β = ' + x[0] + ' olan transistörde I_C = ' + x[1] + ' mA isteniyor. Aktif bölgede gereken I_B kaç µA?',
        a: x[2],
        f: 'I_B = I_C / β = ' + x[1] + ' mA / ' + x[0] + ' = ' + x[2] + ' µA',
        s: [
          'Aktif bölgede baz–kollektör bağıntısı: I_B = I_C / β.',
          'I_C akımını µA yap (× 1000): ' + x[1] + ' mA = ' + (x[1] * 1000) + ' µA.',
          'β ile böl: I_B = ' + (x[1] * 1000) + ' µA / ' + x[0] + ' = ' + x[2] + ' µA.',
          'Kontrol: β·I_B = ' + x[0] + ' × ' + x[2] + ' µA = ' + x[1] + ' mA ✓.'
        ]
      };
    }),

    '5-4-1': [
      [1, 4700, 50], [1.5, 4700, 50], [2, 4700, 50], [1, 2200, 50], [1, 1000, 60]
    ].map(function (x) {
      var ans = x[0] / (2 * x[2] * (x[1] * 1e-6));
      return {
        q: 'Köprü doğrultucu ve ' + x[1] + ' µF kondansatör ' + tr(x[0]) + ' A yük besliyor, şebeke ' + x[2] + ' Hz. Tepeden tepeye dalgalanma yaklaşık kaç V?',
        a: ans,
        e: 'Tam dalga doğrultmada kondansatör her yarım periyotta bir dolar; tazeleme sıklığı şebeke frekansının iki katıdır.',
        f: 'ΔV ≈ I / (2fC) = ' + tr(x[0]) + ' / (' + (2 * x[2]) + ' × ' + tr(x[1] / 1000) + ' mF) = ' + tr(ans, 2) + ' V',
        s: [
          'Köprü doğrultucu tam dalga çalışır: dolma frekansı 2f = 2 × ' + x[2] + ' = ' + (2 * x[2]) + ' Hz (T/2 = ' + tr(1000 / (2 * x[2]), 2) + ' ms).',
          'Yaklaşık dalgalanma formülü: ΔV ≈ I / (2·f·C).',
          'Birimleri koy (C = ' + x[1] + ' µF = ' + tr(x[1] / 1000, 2) + ' mF): ΔV = ' + tr(x[0]) + ' / (' + (2 * x[2]) + ' × ' + tr(x[1] / 1e6, 6) + ') = ' + tr(ans, 2) + ' V.',
          'Bu dalgalanmayı azaltmak için C büyütülmelidir.'
        ]
      };
    }),

    '5-4-2': [
      [12, 330, 5.1], [15, 330, 5.1], [12, 220, 5.1], [12, 470, 5.1], [18, 470, 6.2]
    ].map(function (x) {
      var vr = +(x[0] - x[2]).toFixed(2), izMa = vr / x[1] * 1000, pMw = x[2] * izMa;
      return function (base) {
        return {
          c: patchCircuit(base.c, [
            ['12 V', x[0] + ' V'],
            ['R_S\n330 Ω', 'R_S\n' + x[1] + ' Ω'],
            ['V_Z\n5,1 V', 'V_Z\n' + tr(x[2]) + ' V']
          ]),
          fl: [{ p: [[40, 40], [165, 40], [165, 180], [40, 180]], v: [x[0], x[2], 0, 0], i: +izMa.toFixed(2) }],
          a: pMw,
          e: 'Yük çıkarıldığında R_S\'ten gelen akımın tamamı Zener diyottan geçer; en büyük Zener ısınması bu durumda oluşur.',
          f: 'I_Z = ' + tr(vr) + ' / ' + x[1] + ' = ' + tr(izMa, 1) + ' mA → P = ' + tr(pMw, 0) + ' mW',
          s: [
            'Yüksüz durumda R_L akımı sıfırdır; seri R_S akımının tamamı Zener üzerinden akar.',
            'R_S üzerindeki gerilim düşümü: V_RS = ' + x[0] + ' − ' + tr(x[2]) + ' = ' + tr(vr) + ' V.',
            'Zener akımı: I_Z = ' + tr(vr) + ' V / ' + x[1] + ' Ω = ' + tr(izMa, 2) + ' mA.',
            'Harcanan güç: P_Z = V_Z · I_Z = ' + tr(x[2]) + ' × ' + tr(izMa, 2) + ' mA = ' + tr(pMw, 1) + ' mW.'
          ]
        };
      };
    }),

    '5-4-3': [
      [12, 30, 10, 2.2, 1, 100],
      [12, 20, 10, 1.5, 1, 100],
      [15, 20, 10, 2, 1, 100],
      [15, 30, 10, 2.2, 1.2, 120],
      [12, 30, 10, 2, 1.5, 150],
      [18, 20, 10, 1.8, 1, 100]
    ].map(function (x) {
      var vcc = x[0], r1 = x[1], r2 = x[2], rc = x[3], re = x[4], beta = x[5];
      var vth = vcc * r2 / (r1 + r2), rth = r1 * r2 / (r1 + r2), ibMa = (vth - 0.7) / (rth + (beta + 1) * re);
      var icMa = beta * ibMa, ieMa = icMa + ibMa, ve = ieMa * re, vb = ve + 0.7, vc = vcc - icMa * rc;
      var i1 = (vcc - vb) / r1, i2 = vb / r2;
      return function (base) {
        return {
          q: 'β = ' + beta + ', V_BE = 0,7 V. Baz akımını ihmal etmeden (Thévenin ile) I_C kaç mA?',
          c: patchCircuit(base.c, [
            ['+12 V', '+' + vcc + ' V'],
            ['R1\n30 kΩ', 'R1\n' + r1 + ' kΩ'],
            ['R2\n10 kΩ', 'R2\n' + r2 + ' kΩ'],
            ['RC\n2,2 kΩ', 'RC\n' + tr(rc) + ' kΩ'],
            ['RE\n1 kΩ', 'RE\n' + tr(re) + ' kΩ']
          ]),
          fl: [
            { p: [[100, 24], [60, 24], [60, 120]], v: [vcc, vcc, +vb.toFixed(2)], i: +i1.toFixed(4) },
            { p: [[60, 120], [60, 216], [125, 216]], v: [+vb.toFixed(2), 0, 0], i: +i2.toFixed(4) },
            { p: [[60, 120], [150, 120], [164, 120], [164, 128]], v: [+vb.toFixed(2), +vb.toFixed(2), +vb.toFixed(2), +ve.toFixed(2)], i: +ibMa.toFixed(4) },
            { p: [[100, 24], [190, 24], [190, 92], [164, 112], [164, 128]], v: [vcc, vcc, +vc.toFixed(2), +vc.toFixed(2), +ve.toFixed(2)], i: +icMa.toFixed(3) },
            { p: [[164, 128], [190, 148], [190, 216], [125, 216]], v: [+ve.toFixed(2), +ve.toFixed(2), 0, 0], i: +ieMa.toFixed(3) }
          ],
          a: icMa,
          e: 'Baz gerilim bölücüsünü Thévenin eşdeğerine çevir; R_E direnci baz tarafına (β + 1) katı olarak yansır.',
          f: 'V_Th = ' + tr(vth, 2) + ' V, R_Th = ' + tr(rth, 2) + ' kΩ → I_B = ' + tr(ibMa * 1000, 1) + ' µA → I_C = ' + tr(icMa, 2) + ' mA',
          s: [
            'Baz bölücüsünün Thévenin eşdeğeri: V_Th = ' + vcc + ' × ' + r2 + '/(' + r1 + '+' + r2 + ') = ' + tr(vth, 2) + ' V, R_Th = ' + r1 + '∥' + r2 + ' = ' + tr(rth, 2) + ' kΩ.',
            'Baz-emetör çevre denklemi: V_Th − I_B·R_Th − 0,7 − (β + 1)·I_B·R_E = 0.',
            'I_B\'yi çöz: I_B = (' + tr(vth, 2) + ' − 0,7) / (' + tr(rth, 2) + ' + ' + (beta + 1) + '×' + tr(re) + ') kΩ = ' + tr(ibMa * 1000, 2) + ' µA.',
            'I_C = β·I_B = ' + beta + ' × ' + tr(ibMa * 1000, 2) + ' µA = ' + tr(icMa, 2) + ' mA (V_E = ' + tr(ve, 2) + ' V, V_C = ' + tr(vc, 2) + ' V > V_E → aktif bölge ✓).'
          ]
        };
      };
    }),

    '5-4-4': [
      [2, 2.2, 2.2], [2, 3, 6], [1, 4, 4], [2.5, 2, 2], [3, 2, 3]
    ].map(function (x) {
      var gm = x[0] * 40, rpar = x[1] * x[2] / (x[1] + x[2]), av = gm * rpar;
      return {
        q: 'Ortak emetörlü katta R_E kondansatörle tam köprülenmiş. I_C = ' + tr(x[0]) + ' mA, V_T = 25 mV, R_C = ' + tr(x[1]) + ' kΩ, R_L = ' + tr(x[2]) + ' kΩ. Gerilim kazancının büyüklüğü kaç?',
        a: av,
        e: 'Küçük sinyal kazancı g_m = I_C/V_T ile AC yük olan R_C ∥ R_L çarpımına eşittir.',
        f: 'g_m = ' + tr(gm, 1) + ' mS → |A_v| = ' + tr(gm, 1) + ' mS × (' + tr(x[1]) + ' ∥ ' + tr(x[2]) + ') kΩ = ' + tr(av, 1),
        s: [
          'Geçiş iletkenliği (transconductance): g_m = I_C / V_T = ' + tr(x[0]) + ' mA / 25 mV = ' + tr(gm, 1) + ' mS.',
          'R_E AC sinyalde kondansatörle kısa devre edildiği için çıkış yükü R_C ∥ R_L olur.',
          'Paralel direnç: ' + tr(x[1]) + ' ∥ ' + tr(x[2]) + ' = ' + tr(rpar, 2) + ' kΩ.',
          'Kazanç: |A_v| = g_m · (R_C ∥ R_L) = ' + tr(gm, 1) + ' × ' + tr(rpar, 2) + ' = ' + tr(av, 1) + '.'
        ]
      };
    }),

    '5-4-5': [
      [12, 120, 3.3, 10], [12, 100, 3.3, 10], [24, 120, 5.0, 10], [12, 240, 3.3, 10], [24, 240, 5.0, 10]
    ].map(function (x) {
      var icMa = (x[0] - 0.2) / x[1] * 1000, ibMa = icMa / x[3], vr = +(x[2] - 0.7).toFixed(2), rb = vr / (ibMa / 1000);
      return {
        q: 'npn transistör ' + x[0] + ' V\'tan ' + x[1] + ' Ω\'luk röle bobinini sürecek. ' + tr(x[2]) + ' V çıkışlı MCU, zorlanmış β = ' + x[3] + ', V_BE = 0,7 V, V_CE(doy) = 0,2 V. R_B kaç Ω olmalı?',
        a: rb,
        e: 'Kesin doyum için I_B, kolektör akımının zorlanmış β\'ya bölümü kadar seçilir.',
        f: 'I_C = ' + tr(icMa, 1) + ' mA → I_B = ' + tr(ibMa, 2) + ' mA → R_B = ' + tr(rb, 0) + ' Ω',
        s: [
          'Doyumda kolektör–emetör arası 0,2 V düşer: I_C = (' + x[0] + ' − 0,2) / ' + x[1] + ' = ' + tr(icMa, 2) + ' mA.',
          'Zorlanmış β = ' + x[3] + ' ile gereken baz akımı: I_B = I_C / ' + x[3] + ' = ' + tr(ibMa, 2) + ' mA.',
          'Baz direnci üzerindeki gerilim: V_RB = ' + tr(x[2]) + ' − 0,7 = ' + tr(vr) + ' V.',
          'Hesapla: R_B = ' + tr(vr) + ' V / ' + tr(ibMa, 2) + ' mA = ' + tr(rb, 1) + ' Ω.'
        ]
      };
    }),

    '2-4-1': [
      [10, 1, 2, 2, 2], [12, 1, 2, 1, 1], [12, 1, 3, 2, 2], [15, 1, 4, 2, 2], [10, 1, 3, 1, 1]
    ].map(function (x) {
      var va = x[0] * x[2] / (x[1] + x[2]), vb = x[0] * x[4] / (x[3] + x[4]), vab = va - vb;
      return function (base) {
        return {
          c: patchCircuit(base.c, [
            ['10 V', x[0] + ' V'],
            ['R1\n1 kΩ', 'R1\n' + x[1] + ' kΩ'],
            ['R2\n2 kΩ', 'R2\n' + x[2] + ' kΩ'],
            ['R3\n2 kΩ', 'R3\n' + x[3] + ' kΩ'],
            ['R4\n2 kΩ', 'R4\n' + x[4] + ' kΩ']
          ]),
          a: vab,
          e: 'Köprünün sol ve sağ kolu birer bağımsız gerilim bölücüdür; iki düğüm gerilimini ayrı bulup farkını al.',
          f: 'V_a = ' + tr(va, 2) + ' V, V_b = ' + tr(vb, 2) + ' V → V_ab = ' + tr(vab, 2) + ' V',
          s: [
            'Sol kolda gerilim bölücü: V_a = ' + x[0] + ' × ' + x[2] + ' / (' + x[1] + ' + ' + x[2] + ') = ' + tr(va, 2) + ' V.',
            'Sağ kolda gerilim bölücü: V_b = ' + x[0] + ' × ' + x[4] + ' / (' + x[3] + ' + ' + x[4] + ') = ' + tr(vb, 2) + ' V.',
            'Köprü çıkışı V_ab = V_a − V_b = ' + tr(va, 2) + ' − ' + tr(vb, 2) + ' = ' + tr(vab, 2) + ' V.',
            'Köprü dengesi kontrolü: R1/R2 ≠ R3/R4 olduğu için V_ab ≠ 0 V olur.'
          ]
        };
      };
    }),

    '2-4-2': [
      [10, 100], [10, 120], [20, 100], [15, 80], [25, 100]
    ].map(function (x) {
      var dt = x[1] - 20, fac = +(1 + 0.00393 * dt).toFixed(5), ans = x[0] * fac;
      return {
        q: 'Bakır sargı 20 °C\'de ' + x[0] + ' Ω. α = 0,00393 1/°C ise ' + x[1] + ' °C\'de direnci kaç Ω?',
        a: ans,
        e: 'Sıcaklık katsayısıyla direnç artışı ΔT = T − 20 üzerinden doğrusal hesaplanır.',
        f: 'R = ' + x[0] + ' × (1 + 0,00393 × ' + dt + ') = ' + tr(ans, 1) + ' Ω',
        s: [
          'Sıcaklık farkını bul: ΔT = ' + x[1] + ' − 20 = ' + dt + ' °C.',
          'Bağıl direnç artışını hesapla: α·ΔT = 0,00393 × ' + dt + ' = ' + tr(0.00393 * dt, 4) + '.',
          'Yeni direnci çarp: R(' + x[1] + ') = ' + x[0] + ' × (1 + ' + tr(0.00393 * dt, 4) + ') = ' + tr(ans, 2) + ' Ω.',
          'Fiziksel yorum: ' + dt + ' °C ısınmada bakır direnci %' + tr(0.393 * dt, 1) + ' arttığı için sargı kaybı büyür.'
        ]
      };
    }),

    '2-4-3': [
      [12, 3, 12], [12, 4, 9], [16, 4, 16], [24, 6, 24], [10, 5, 5]
    ].map(function (x) {
      var rl = x[1], il = x[0] / (2 * rl), vl = x[0] / 2;
      return {
        q: 'Thévenin eşdeğeri ' + x[0] + ' V ve ' + x[1] + ' Ω olan kaynaktan yüke aktarılabilecek en büyük güç kaç W?',
        a: x[2],
        f: 'P_max = V² / (4R) = ' + (x[0] * x[0]) + ' / ' + (4 * x[1]) + ' = ' + x[2] + ' W',
        s: [
          'Maksimum güç aktarım teoremi: R_L = R_Th = ' + rl + ' Ω seçilmelidir.',
          'Yük üzerinde düşen gerilim kaynağın yarısıdır: V_L = ' + x[0] + ' / 2 = ' + tr(vl) + ' V (akım I = ' + tr(il) + ' A).',
          'Yük gücü: P_max = V_Th² / (4·R_Th) = ' + (x[0] * x[0]) + ' / ' + (4 * rl) + ' = ' + x[2] + ' W.',
          'Verim notu: toplam gücün yarısı R_Th içinde ısıya gider, verim tam %50\'dir.'
        ]
      };
    }),

    '2-4-5': [
      [12, 3, 2.1, 20, 285], [15, 4, 2, 20, 350], [9, 2, 2, 25, 200], [24, 5, 2.2, 20, 650]
    ].map(function (x) {
      var vfSum = +(x[1] * x[2]).toFixed(1), vr = +(x[0] - vfSum).toFixed(1);
      return {
        q: x[0] + ' V ile seri bağlı ' + x[1] + ' LED (her biri V_F = ' + tr(x[2]) + ' V) ' + x[3] + ' mA ile sürülecek. Seri direnç kaç Ω?',
        a: x[4],
        f: 'R = (' + x[0] + ' − ' + x[1] + ' × ' + tr(x[2]) + ') / ' + tr(x[3] / 1000) + ' = (' + x[0] + ' − ' + tr(vfSum) + ') / ' + tr(x[3] / 1000) + ' = ' + x[4] + ' Ω',
        s: [
          'Seri bağlı ' + x[1] + ' LED üzerindeki toplam gerilim düşümü: V_LED = ' + x[1] + ' × ' + tr(x[2]) + ' = ' + tr(vfSum) + ' V.',
          'Dirençte düşecek gerilim: V_R = ' + x[0] + ' − ' + tr(vfSum) + ' = ' + tr(vr) + ' V.',
          'İstenen akım ' + x[3] + ' mA = ' + tr(x[3] / 1000) + ' A → R = ' + tr(vr) + ' / ' + tr(x[3] / 1000) + ' = ' + x[4] + ' Ω.',
          'Direnç gücü: P = ' + tr(vr) + ' × ' + tr(x[3] / 1000) + ' = ' + tr(vr * x[3], 0) + ' mW.'
        ]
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
          f: '|A| = R_F / R1 = ' + x[1] + ' / ' + x[0] + ' = ' + tr(x[2]),
          s: [
            'Eviren yükselteçte (+) giriş topraklıdır; sanal toprak nedeniyle (−) düğüm de ≈ 0 V\'tur.',
            'Giriş akımı I_1 = V_i / R1 doğrudan geri besleme direnci R_F üzerinden geçer.',
            'Kazanç formülü: A_v = −R_F / R1 = −' + x[1] + ' kΩ / ' + x[0] + ' kΩ = −' + tr(x[2]) + '.',
            'Büyüklüğü istendiği için |A| = ' + tr(x[2]) + '.'
          ]
        };
      };
    }),

    '6-2-5': [20, 10, 30, 40, 50].map(function (mv) {
      var ans = (mv / 1000) * 21;
      return {
        q: 'Enstrümantasyon yükseltecinde son katın kazancı 1 ve V_2 − V_1 = ' + mv + ' mV. V_o kaç V?',
        a: ans,
        f: 'V_o = (1 + 2R/R_G)(V_2 − V_1) = 21 × ' + mv + ' mV = ' + tr(ans, 2) + ' V',
        s: [
          'Enstrümantasyon yükseltecinde ilk kat kazancı A_1 = 1 + 2R / R_G = 21\'dir.',
          'Fark katı kazancı 1 verildiğinden toplam fark kazancı yine 21 olur.',
          'Çıkış gerilimi: V_o = 21 × (V_2 − V_1) = 21 × ' + mv + ' mV = ' + (21 * mv) + ' mV.',
          'Volt birimine çevir: ' + tr(ans, 2) + ' V.'
        ]
      };
    }),

    '6-3-1': [
      [2.5, 10, 100], [5, 10, 100], [3, 20, 100], [4, 10, 200], [6, 10, 100]
    ].map(function (x) {
      var rcMs = x[1] * x[2] / 1000, slope = x[0] / rcMs, ima = x[0] / x[1];
      return function (base) {
        return {
          q: 'Girişe sabit ' + tr(x[0]) + ' V uygulanıyor. Çıkış eğiminin büyüklüğü kaç V/ms?',
          c: patchCircuit(base.c, [['R\n10 kΩ', 'R\n' + x[1] + ' kΩ'], ['C\n100 nF', 'C\n' + x[2] + ' nF']]),
          fl: [{ p: [[40, 96], [128, 96], [128, 40], [238, 40], [238, 112], [216, 112]], v: [x[0], 0, 0, -x[0], -x[0], -x[0]], i: +ima.toFixed(3) }],
          a: slope,
          e: 'Sanal toprak düğümünden giriş akımı sabit kalır ve doğrudan C kondansatörünü doldurur.',
          f: '|dV_o/dt| = V_i / (RC) = ' + tr(x[0]) + ' / ' + tr(rcMs) + ' ms = ' + tr(slope, 2) + ' V/ms',
          s: [
            'Eviren düğüm sanal toprak (0 V) olduğundan giriş akımı I = V_i / R = ' + tr(x[0]) + ' / ' + x[1] + ' kΩ = ' + tr(ima, 3) + ' mA sabittir.',
            'RC zaman sabiti: τ = R·C = ' + x[1] + ' kΩ × ' + x[2] + ' nF = ' + tr(rcMs, 3) + ' ms.',
            'İntegral alıcı çıkış eğimi: |dV_o/dt| = I / C = V_i / (RC).',
            'Yerine koy: ' + tr(x[0]) + ' V / ' + tr(rcMs, 3) + ' ms = ' + tr(slope, 2) + ' V/ms.'
          ]
        };
      };
    }),

    '6-3-2': [
      [4.7, 100, 2, 1], [10, 100, 5, 1], [4.7, 100, 4, 1], [10, 100, 4, 0.5], [2.2, 100, 2, 1]
    ].map(function (x) {
      var rcMs = x[0] * x[1] / 1000, tHalfMs = 1000 / (2 * x[3]), dv = (x[2] / rcMs) * tHalfMs;
      return {
        q: 'İntegral alıcıda R = ' + tr(x[0]) + ' kΩ, C = ' + x[1] + ' nF. Girişe ±' + x[2] + ' V, ' + tr(x[3]) + ' kHz kare dalga uygulanıyor. Çıkış üçgeninin tepeden tepeye değeri kaç V?',
        a: dv,
        e: 'Kare dalganın her yarım periyodunda giriş sabittir ve çıkış sabit eğimle bir yöne rampa çizer.',
        f: 'ΔV = (' + x[2] + ' / ' + tr(rcMs, 2) + ' ms) × ' + tr(tHalfMs, 2) + ' ms = ' + tr(dv, 2) + ' V',
        s: [
          'Zaman sabitini bul: RC = ' + tr(x[0]) + ' kΩ × ' + x[1] + ' nF = ' + tr(rcMs, 3) + ' ms.',
          'Yarım periyot süresi: T/2 = 1 / (2·f) = 1 / (2 × ' + tr(x[3]) + ' kHz) = ' + tr(tHalfMs, 2) + ' ms.',
          'Rampanın eğimi: |dV_o/dt| = V_i / RC = ' + x[2] + ' / ' + tr(rcMs, 3) + ' = ' + tr(x[2] / rcMs, 2) + ' V/ms.',
          'Tepeden tepeye genlik: ΔV = eğim × (T/2) = ' + tr(dv, 2) + ' V.'
        ]
      };
    }),

    '6-3-3': [
      [4, 100, 10], [5, 100, 10], [6, 100, 20], [3, 200, 10], [8, 100, 10]
    ].map(function (x) {
      var rcMs = x[1] * x[2] / 1000, vo = rcMs * x[0], ima = +(vo / x[1]).toFixed(3);
      return function (base) {
        return {
          q: 'Girişe eğimi ' + x[0] + ' V/ms olan rampa uygulanıyor. Çıkış geriliminin büyüklüğü kaç V?',
          c: patchCircuit(base.c, [['C\n10 nF', 'C\n' + x[2] + ' nF'], ['R_F\n100 kΩ', 'R_F\n' + x[1] + ' kΩ']]),
          fl: [{ p: [[40, 96], [128, 96], [128, 40], [238, 40], [238, 112], [216, 112]], v: [2, 0, 0, -vo, -vo, -vo], i: ima }],
          a: vo,
          e: 'Türev alıcıda kondansatör akımı girişin türevine eşittir ve R_F üzerinden geçerek çıkışı sabitler.',
          f: '|V_o| = R_F·C·dV_i/dt = ' + tr(rcMs) + ' ms × ' + x[0] + ' V/ms = ' + tr(vo, 2) + ' V',
          s: [
            'Sanal toprak nedeniyle kondansatörden geçen akım: I_C = C · (dV_i/dt).',
            'Zaman sabitini bul: R_F·C = ' + x[1] + ' kΩ × ' + x[2] + ' nF = ' + tr(rcMs, 3) + ' ms.',
            'Çıkış gerilimi: |V_o| = R_F · I_C = R_F·C·(dV_i/dt).',
            'Hesapla: ' + tr(rcMs, 3) + ' ms × ' + x[0] + ' V/ms = ' + tr(vo, 2) + ' V.'
          ]
        };
      };
    }),

    '6-3-5': [
      [1, 10], [1, 22], [0.47, 10], [2, 10], [1, 47]
    ].map(function (x) {
      var f = 1 / (2 * Math.PI * (x[0] * 1e6) * (x[1] * 1e-9));
      return {
        q: 'C = ' + x[1] + ' nF\'a paralel R_F = ' + tr(x[0]) + ' MΩ konmuş. Devre hangi frekansın üstünde integral alıcı gibi davranır (köşe frekansı, Hz)?',
        a: f,
        e: 'Köşe frekansının altında R_F baskındır ve devre normal eviren yükselteç olur; üstünde C baskındır.',
        f: 'f = 1 / (2π R_F C) = ' + tr(f, 1) + ' Hz',
        s: [
          'Pratik integral alıcıda alt kesim (köşe) frekansı R_F ve C tarafından belirlenir.',
          'R_F·C çarpımı: ' + tr(x[0]) + ' MΩ × ' + x[1] + ' nF = ' + tr(x[0] * x[1], 2) + ' ms.',
          'Formül: f_k = 1 / (2π · R_F · C).',
          'Yerine koy: f_k = 1 / (6,283 × ' + tr(x[0] * x[1] / 1000, 4) + ') = ' + tr(f, 1) + ' Hz.'
        ]
      };
    }),

    '6-3-6': [
      [2, 100, 100, 10], [5, 100, 100, 10], [4, 100, 100, 10], [2, 68, 100, 10], [2, 100, 200, 10]
    ].map(function (x) {
      var rcMs = x[1] * x[2] / 1000, slopeVs = x[0] / rcMs, tSat = x[3] / slopeVs;
      return {
        q: 'Girişi topraklanmış integral alıcıda op-amp ofseti ' + x[0] + ' mV, R = ' + x[1] + ' kΩ, C = ' + x[2] + ' nF, doyum ' + x[3] + ' V. Çıkış yaklaşık kaç saniyede doyar?',
        a: tSat,
        e: 'Giriş ofset gerilimi sanki girişe sabit küçük bir DC sinyal verilmiş gibi sürekli integre edilir.',
        f: 'Eğim = ' + x[0] + ' mV / ' + tr(rcMs) + ' ms = ' + tr(slopeVs, 2) + ' V/s → t = ' + tr(tSat, 1) + ' s',
        s: [
          'RC zaman sabiti: τ = ' + x[1] + ' kΩ × ' + x[2] + ' nF = ' + tr(rcMs) + ' ms.',
          'Ofset nedeniyle oluşan çıkış sürüklenme hızı: dV_o/dt = V_os / RC = ' + x[0] + ' mV / ' + tr(rcMs) + ' ms = ' + tr(slopeVs, 2) + ' V/s.',
          'Doyum gerilimine (' + x[3] + ' V) ulaşma süresi: t = V_doyum / eğim.',
          'Hesapla: t = ' + x[3] + ' V / ' + tr(slopeVs, 2) + ' V/s = ' + tr(tSat, 1) + ' s.'
        ]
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
          f: 'β = R1 / (R1 + R_F) = ' + x[0] + ' / ' + sum + ' = ' + tr(x[2]),
          s: [
            'Geri besleme ağı R_F ve R1 gerilim bölücüsünden oluşur.',
            'Çıkış geriliminin eviren (−) girişe geri dönen kesri β\'dır.',
            'Bölücü oranı: β = R1 / (R1 + R_F) = ' + x[0] + ' / (' + x[0] + ' + ' + x[1] + ') = ' + tr(x[2]) + '.',
            'İdeal kapalı çevrim kazancı bunun tersidir: A_CL = 1 / β = ' + tr(g, 2) + '.'
          ]
        };
      };
    }),

    '7-3-1': [
      [10, 10, 90], [10, 10, 40], [12, 10, 70], [12, 10, 30], [15, 10, 50]
    ].map(function (x) {
      var vth = x[0] * x[1] / (x[1] + x[2]), hyst = 2 * vth, ima = +(x[0] / (x[1] + x[2])).toFixed(3);
      return function (base) {
        return {
          q: 'Eviren Schmitt tetikleyicide çıkış ±' + x[0] + ' V. Histerezis genişliği kaç V?',
          c: patchCircuit(base.c, [['R2\n90 kΩ', 'R2\n' + x[2] + ' kΩ'], ['R1\n10 kΩ', 'R1\n' + x[1] + ' kΩ']]),
          fl: [{ p: [[216, 80], [238, 80], [238, 132], [124, 132], [124, 208]], v: [x[0], x[0], x[0], vth, 0], i: ima }],
          a: hyst,
          e: 'Pozitif geri besleme (+) girişe çıkış geriliminin R1 / (R1 + R2) kesrini verir.',
          f: 'V_eşik = ±' + x[0] + ' × ' + x[1] + ' / (' + x[1] + ' + ' + x[2] + ') = ±' + tr(vth, 2) + ' V → genişlik ' + tr(hyst, 2) + ' V',
          s: [
            'Pozitif geri besleme ağı çıkış gerilimini R1 ve R2 ile böler.',
            'Üst ve alt eşik gerilimleri: V_eşik = ±V_sat · R1 / (R1 + R2) = ±' + x[0] + ' × ' + x[1] + ' / ' + (x[1] + x[2]) + ' = ±' + tr(vth, 2) + ' V.',
            'Histerezis genişliği iki eşik arasındaki tam mesafedir: ΔV = V_üst − V_alt.',
            'Hesapla: ΔV = ' + tr(vth, 2) + ' − (−' + tr(vth, 2) + ') = ' + tr(hyst, 2) + ' V.'
          ]
        };
      };
    }),

    '7-3-2': [125, 135, 115, 140, 110].map(function (deg) {
      var pm = 180 - deg;
      return {
        q: 'Çevrim kazancının 1 (0 dB) olduğu frekansta faz −' + deg + '°. Faz payı kaç derece?',
        a: pm,
        e: 'Faz payı, 0 dB kesim noktasında döngü fazının kararsızlık sınırı olan −180°\'ye olan mesafesidir.',
        f: 'PM = 180° − ' + deg + '° = ' + pm + '°',
        s: [
          'Kararlılık sınırı çevrim kazancı |Aβ| = 1 (0 dB) ve faz = −180° noktasıdır.',
          'Faz payı (PM) tanımı: PM = 180° + ∠Aβ(f_c).',
          'Verilen fazı yerine koy: PM = 180° + (−' + deg + '°) = ' + pm + '°.',
          (pm >= 45 ? 'PM ≥ 45° olduğundan basamak tepkisi iyi sönümlü ve kararlıdır.' : 'PM < 45° olduğu için belirgin aşma ve çınlama görülür.')
        ]
      };
    }),

    '7-3-3': [3, 2, 4, 5, 10].map(function (k) {
      var p2Deg = Math.atan(1 / k) * 180 / Math.PI, pm = 90 - p2Deg;
      return {
        q: 'Çevrim kazancının bir kutbu çok düşük frekansta, ikincisi kesim frekansının ' + k + ' katında. Faz payı yaklaşık kaç derece?',
        a: pm,
        e: 'İlk kutup kesim frekansında tam −90° faz kaydırır; ikinci kutbun katkısı −arctan(f_c / f_p2)\'dir.',
        f: 'PM = 180 − 90 − arctan(1/' + k + ') = ' + tr(pm, 1) + '°',
        s: [
          'Çok düşük frekanstaki baskın ilk kutup f_c\'de −90° faz verir.',
          'İkinci kutup f_p2 = ' + k + '·f_c konumunda olduğundan f_c / f_p2 = 1/' + k + '.',
          'İkinci kutbun faz gecikmesi: −arctan(1/' + k + ') = −' + tr(p2Deg, 1) + '°.',
          'Faz payı: PM = 180° − 90° − ' + tr(p2Deg, 1) + '° = ' + tr(pm, 1) + '°.'
        ]
      };
    }),

    '7-3-5': [
      [10, 16], [10, 10], [15, 10], [20, 10], [10, 22]
    ].map(function (x) {
      var f = 1 / (2 * Math.PI * (x[0] * 1e3) * (x[1] * 1e-9));
      return {
        q: 'Wien köprülü osilatörde R = ' + x[0] + ' kΩ, C = ' + x[1] + ' nF. Salınım frekansı kaç Hz?',
        a: f,
        e: 'Köprünün faz kaymasının tam sıfır olduğu frekansta Barkhausen ölçütü sağlanır.',
        f: 'f = 1 / (2πRC) = ' + tr(f, 0) + ' Hz',
        s: [
          'Wien köprüsünde seri RC ve paralel RC kolları eşit seçilirse salınım frekansı f = 1 / (2πRC) olur.',
          'RC çarpımı: ' + x[0] + ' kΩ × ' + x[1] + ' nF = ' + tr(x[0] * x[1] / 1000, 3) + ' ms.',
          'Hesapla: f = 1 / (2π × ' + tr(x[0] * x[1] * 1e-6, 7) + ') = ' + tr(f, 1) + ' Hz.',
          'Bu frekansta köprünün iletim oranı 1/3 olduğundan osilasyon için op-amp kazancı en az 3 olmalıdır.'
        ]
      };
    }),

    '8-1-2': [
      [10, 8, 0.8], [10, 12, 1.2], [5, 16, 0.4], [20, 5, 2], [8, 15, 0.96]
    ].map(function (x) {
      return {
        q: 'I = ' + x[0] + ' A, R_DS(on) = ' + x[1] + ' mΩ. İletim kaybı kaç W?',
        a: x[2],
        f: 'P = I² · R = ' + (x[0] * x[0]) + ' × ' + tr(x[1] / 1000) + ' = ' + tr(x[2]) + ' W',
        s: [
          'İletim direncini Ω birimine çevir: R_DS(on) = ' + x[1] + ' mΩ = ' + tr(x[1] / 1000) + ' Ω.',
          'İletim kaybı formülü: P = I² · R_DS(on).',
          'Kareyi çarp: I² = ' + x[0] + '² = ' + (x[0] * x[0]) + ' → P = ' + (x[0] * x[0]) + ' × ' + tr(x[1] / 1000) + ' = ' + tr(x[2]) + ' W.',
          'Akım iki katına çıksaydı kayıp P 4 kat büyürdü.'
        ]
      };
    }),

    '8-1-6': [
      [24, 35, 8.4], [12, 25, 3], [48, 30, 14.4], [36, 25, 9], [24, 65, 15.6]
    ].map(function (x) {
      return {
        q: x[0] + ' V besleme %' + x[1] + ' görev oranıyla PWM ediliyor. Yüke düşen ortalama gerilim kaç V?',
        a: x[2],
        f: 'V_ort = D · V = ' + tr(x[1] / 100) + ' × ' + x[0] + ' = ' + tr(x[2]) + ' V',
        s: [
          'Görev oranını ondalık yaz: D = %' + x[1] + ' = ' + tr(x[1] / 100) + '.',
          'PWM ortalama gerilim bağıntısı: V_ort = D · V_besleme.',
          'Çarp: V_ort = ' + tr(x[1] / 100) + ' × ' + x[0] + ' V = ' + tr(x[2]) + ' V.',
          'Yüzde 100 görevde çıkış ' + x[0] + ' V, yüzde 0\'da 0 V olur.'
        ]
      };
    }),

    '8-3-2': [
      [8, 1.6, 10], [10, 1.5, 10], [8, 1.5, 12], [6, 1.6, 15], [12, 1.5, 8]
    ].map(function (x) {
      var rhot = +(x[0] * x[1]).toFixed(2), p = x[2] * x[2] * (rhot / 1000);
      return {
        q: 'R_DS(on) 25 °C\'de ' + x[0] + ' mΩ ve 110 °C\'de ' + tr(x[1]) + ' katına çıkıyor. ' + x[2] + ' A\'de sıcak durumdaki iletim kaybı kaç W?',
        a: p,
        e: 'Yüksek jonksiyon sıcaklığında MOSFET kanal direnci artar; ısıl tasarımda sıcak R_DS(on) alınır.',
        f: 'P = ' + x[2] + '² × ' + x[0] + ' mΩ × ' + tr(x[1]) + ' = ' + tr(p, 2) + ' W',
        s: [
          'Sıcak durumdaki direnç: R_sıcak = ' + x[0] + ' mΩ × ' + tr(x[1]) + ' = ' + tr(rhot) + ' mΩ = ' + tr(rhot / 1000, 4) + ' Ω.',
          '25 °C hesabıyla karşılaştırma: soğuk kayıp ' + tr(x[2] * x[2] * x[0] / 1000, 2) + ' W olurdu.',
          'Gerçek sıcak iletim kaybı: P = I² · R_sıcak = ' + (x[2] * x[2]) + ' × ' + tr(rhot / 1000, 4) + ' = ' + tr(p, 2) + ' W.',
          'Pozitif sıcaklık katsayısı paralel bağlı MOSFET\'lerde akım paylaşımına yardımcı olur.'
        ]
      };
    }),

    '8-3-3': [
      [48, 10, 60, 100], [48, 10, 40, 100], [24, 15, 50, 100], [48, 12, 50, 200], [60, 10, 80, 100]
    ].map(function (x) {
      var p = 0.5 * x[0] * x[1] * (x[2] * 1e-9) * (x[3] * 1e3);
      return {
        q: x[0] + ' V, ' + x[1] + ' A anahtarlanıyor; t_r + t_f = ' + x[2] + ' ns, f_sw = ' + x[3] + ' kHz. Yaklaşık anahtarlama kaybı kaç W?',
        a: p,
        e: 'Açma–kapama geçişleri sırasında MOSFET hem yüksek gerilim hem yüksek akımı aynı anda taşır.',
        f: 'P ≈ ½ · ' + x[0] + ' · ' + x[1] + ' · ' + x[2] + ' ns · ' + x[3] + ' kHz = ' + tr(p, 2) + ' W',
        s: [
          'Her geçişte kayıp enerjisi üçgen yaklaşımıyla E_sw ≈ ½ · V · I · (t_r + t_f) olur.',
          'Bir periyottaki geçiş enerjisi: 0,5 × ' + x[0] + ' × ' + x[1] + ' × ' + x[2] + ' ns = ' + tr(0.5 * x[0] * x[1] * x[2] / 1000, 2) + ' µJ.',
          'Anahtarlama frekansıyla çarp (f_sw = ' + x[3] + ' kHz): P_sw = E_sw · f_sw.',
          'Güç: P ≈ ' + tr(p, 2) + ' W (gate sürücü akımı artırılıp t_r+t_f düşürülürse azalır).'
        ]
      };
    }),

    '8-3-4': [
      [100, 0.5, 200], [100, 0.4, 250], [150, 0.5, 300], [80, 0.5, 160], [140, 0.4, 350]
    ].map(function (x) {
      return {
        q: 'High-side MOSFET\'in Q_g\'si ' + x[0] + ' nC. Bootstrap kondansatöründe her açılışta en fazla ' + tr(x[1]) + ' V düşüm isteniyor. Minimum C_boot kaç nF?',
        a: x[2],
        e: 'Üst anahtarın gate kapasitansını dolduran yük doğrudan bootstrap kondansatöründen çekilir.',
        f: 'C ≥ Q_g / ΔV = ' + x[0] + ' nC / ' + tr(x[1]) + ' V = ' + x[2] + ' nF',
        s: [
          'Yük–gerilim bağıntısı: Q_g = C_boot · ΔV.',
          'En küçük kapasitans sınırı: C_min = Q_g / ΔV.',
          'Yerine koy: C_min = ' + x[0] + ' nC / ' + tr(x[1]) + ' V = ' + x[2] + ' nF.',
          'Güvenli tasarım notu: sızıntı akımları için pratikte bunun en az 5–10 katı (örneğin ≥ ' + tr(x[2] * 5 / 1000, 1) + ' µF) seçilir.'
        ]
      };
    }),

    '8-3-5': [
      [48, 500, 20], [48, 300, 25], [24, 500, 20], [60, 500, 20], [48, 400, 20]
    ].map(function (x) {
      var dv = x[0] * (x[1] * 1e-9) * (x[2] * 1e3);
      return {
        q: 'V_dc = ' + x[0] + ' V, ölü zaman ' + x[1] + ' ns, f_sw = ' + x[2] + ' kHz. Ölü zamanın yarattığı ortalama gerilim hatası kaç V?',
        a: dv,
        e: 'Her PWM periyodunda iki anahtarın da kapalı olduğu ölü zaman oranı t_d · f_sw kadardır.',
        f: 'ΔV ≈ V_dc · t_d · f_sw = ' + x[0] + ' × ' + x[1] + ' ns × ' + x[2] + ' kHz = ' + tr(dv, 2) + ' V',
        s: [
          'Ölü zamanın bir periyottaki payı: t_d · f_sw = ' + x[1] + ' ns × ' + x[2] + ' kHz = ' + tr(x[1] * x[2] / 1e4, 2) + '%.',
          'Ortalama gerilim hatası bağıntısı: ΔV ≈ V_dc · t_d · f_sw.',
          'Çarp: ΔV = ' + x[0] + ' V × ' + tr(x[1] * 1e-9 * x[2] * 1e3, 4) + ' = ' + tr(dv, 2) + ' V.',
          'Etki: düşük hızlarda motor akımında sıfır geçiş bozulması (tork dalgalanması) yaratır.'
        ]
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
        f: 'T_j = ' + x[4] + ' + ' + x[0] + ' × ' + tr(rth) + ' = ' + tr(x[5]) + ' °C',
        s: [
          'Isıl yol üzerindeki tüm ısıl dirençler seri toplanır: R_th,ja = R_th,jc + R_th,cs + R_th,sa.',
          'Toplam ısıl direnç: ' + tr(x[1]) + ' + ' + tr(x[2]) + ' + ' + x[3] + ' = ' + tr(rth) + ' °C/W.',
          'Sıcaklık artışı: ΔT = P · R_th,ja = ' + x[0] + ' W × ' + tr(rth) + ' °C/W = ' + tr(x[0] * rth) + ' °C.',
          'Jonksiyon sıcaklığı: T_j = T_ortam + ΔT = ' + x[4] + ' + ' + tr(x[0] * rth) + ' = ' + tr(x[5]) + ' °C.'
        ]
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
          f: 'D = V_o / V_in = ' + x[1] + ' / ' + x[0] + ' = %' + tr(x[2], 1),
          s: [
            'Sürekli iletim modunda (CCM) ideal buck dönüştürücü bağıntısı: V_o = D · V_in.',
            'Görev oranını çek: D = V_o / V_in = ' + x[1] + ' V / ' + x[0] + ' V = ' + tr(x[1] / x[0], 3) + '.',
            'Yüzdeye çevir (× 100): D = %' + tr(x[2], 1) + '.',
            'Volt-saniye kontrolü: anahtar açıkken (' + x[0] + ' − ' + x[1] + ')·D = kapalıyken ' + x[1] + '·(1 − D) ✓.'
          ]
        };
      };
    }),

    '9-1-4': [
      [15, 16.5], [18, 20], [22, 25], [34, 40], [18, 25]
    ].map(function (x) {
      var ans = x[0] / x[1] * 100, ploss = +(x[1] - x[0]).toFixed(2);
      return {
        q: 'Dönüştürücü ' + tr(x[0]) + ' W veriyor ve girişten ' + tr(x[1]) + ' W çekiyor. Verim yüzde kaç?',
        a: ans,
        f: 'η = ' + tr(x[0]) + ' / ' + tr(x[1]) + ' = %' + tr(ans, 1),
        s: [
          'Verim tanımı: η = P_çıkış / P_giriş.',
          'Oranı hesapla: η = ' + tr(x[0]) + ' W / ' + tr(x[1]) + ' W = ' + tr(x[0] / x[1], 4) + '.',
          'Yüzdeye çevir: %' + tr(ans, 1) + '.',
          'Isıya dönüşen kayıp güç: P_kayıp = ' + tr(x[1]) + ' − ' + tr(x[0]) + ' = ' + tr(ploss) + ' W.'
        ]
      };
    }),

    '9-1-6': [
      [12, 5, 3, 1.25], [24, 12, 4, 2], [24, 6, 6, 1.5], [15, 6, 4, 1.6], [20, 5, 4, 1]
    ].map(function (x) {
      var po = x[1] * x[2], d = x[1] / x[0];
      return {
        q: 'İdeal buck ' + x[0] + ' V\'tan ' + x[1] + ' V, ' + x[2] + ' A veriyor. Girişten çekilen ortalama akım kaç A?',
        a: x[3],
        f: 'I_in = P_o / V_in = (' + x[1] + ' × ' + x[2] + ') / ' + x[0] + ' = ' + tr(x[3]) + ' A',
        s: [
          'İdeal dönüştürücüde güç korunur: P_in = P_o.',
          'Çıkış gücü: P_o = V_o · I_o = ' + x[1] + ' × ' + x[2] + ' = ' + tr(po) + ' W.',
          'Giriş ortalama akımı: I_in = P_o / V_in = ' + tr(po) + ' / ' + x[0] + ' = ' + tr(x[3]) + ' A.',
          'Aynı sonuç görev oranıyla da bulunur: D = ' + tr(d, 2) + ' → I_in = D · I_o = ' + tr(x[3]) + ' A ✓.'
        ]
      };
    }),

    '9-2-3': [
      [0.6, 1, 2.5], [0.5, 2, 4], [0.5, 1.5, 3], [0.75, 1.5, 6], [0.2, 1, 1.25]
    ].map(function (x) {
      return {
        q: 'Boost dönüştürücüde D = ' + tr(x[0]) + ', yük akımı ' + tr(x[1]) + ' A. Endüktörün ortalama akımı kaç A?',
        a: x[2],
        f: 'I_L = I_o / (1 − D) = ' + tr(x[1]) + ' / ' + tr(1 - x[0]) + ' = ' + tr(x[2]) + ' A',
        s: [
          'Boost dönüştürücüde endüktör doğrudan giriş kaynağına bağlı olduğundan I_L = I_in\'dir.',
          'Çıkış diyotu yalnızca (1 − D) = ' + tr(1 - x[0]) + ' süresince akım taşır: I_o = I_L · (1 − D).',
          'Buradan endüktör akımı: I_L = I_o / (1 − D) = ' + tr(x[1]) + ' / ' + tr(1 - x[0]) + ' = ' + tr(x[2]) + ' A.',
          'Boost gerilimi yükseltirken akımı düşürür; dolayısıyla giriş/endüktör akımı yük akımından her zaman büyüktür.'
        ]
      };
    }),

    '9-3-1': [
      [48, 0.4, 4, 8],
      [48, 0.5, 4, 12],
      [36, 0.5, 4, 9],
      [48, 0.4, 2, 16],
      [60, 0.5, 4, 15]
    ].map(function (x) {
      var vo = x[0] * (x[1] / (1 - x[1])) / x[2];
      return function (base) {
        return {
          q: 'Flyback CCM\'de D = ' + tr(x[1]) + '. Çıkış gerilimi kaç V? (Diyot düşümünü ihmal et.)',
          c: patchCircuit(base.c, [['V_in\n48 V', 'V_in\n' + x[0] + ' V'], ['N_p : N_s = 4 : 1', 'N_p : N_s = ' + x[2] + ' : 1']]),
          fl: null,
          a: vo,
          e: 'Flyback, transformatör sarım oranıyla yalıtılmış bir buck-boost dönüştürücüdür.',
          f: 'V_o = V_in · D / (1 − D) · N_s/N_p = ' + x[0] + ' × ' + tr(x[1] / (1 - x[1]), 3) + ' / ' + x[2] + ' = ' + tr(vo, 1) + ' V',
          s: [
            'CCM flyback transfer bağıntısı: V_o = V_in · [D / (1 − D)] · (N_s / N_p).',
            'Görev çarpanı: D / (1 − D) = ' + tr(x[1]) + ' / ' + tr(1 - x[1]) + ' = ' + tr(x[1] / (1 - x[1]), 3) + '.',
            'Sarım oranı: N_s / N_p = 1 / ' + x[2] + '.',
            'Çıkış: V_o = ' + x[0] + ' × ' + tr(x[1] / (1 - x[1]), 3) + ' / ' + x[2] + ' = ' + tr(vo, 1) + ' V.'
          ]
        };
      };
    }),

    '9-3-2': [
      [48, 8, 4], [48, 12, 4], [36, 12, 3], [60, 10, 4], [24, 12, 2]
    ].map(function (x) {
      var nvo = x[2] * x[1], vds = x[0] + nvo;
      return function (base) {
        return {
          q: 'Flyback dönüştürücüde V_in = ' + x[0] + ' V, V_o = ' + x[1] + ' V ve N_p : N_s = ' + x[2] + ' : 1. Anahtar kesimdeyken üzerindeki gerilim kaç V olur? (Kaçak endüktans sıçramasını ihmal et.)',
          c: patchCircuit(base.c, [['V_in\n48 V', 'V_in\n' + x[0] + ' V'], ['N_p : N_s = 4 : 1', 'N_p : N_s = ' + x[2] + ' : 1']]),
          fl: [
            { p: [[230, 190], [150, 190], [150, 120], [150, 40], [230, 40]], v: [0, 0, 0, x[1], x[1]], i: 1667 },
            { p: [[230, 40], [230, 190]], v: [x[1], 0], i: 667 },
            { p: [[230, 40], [295, 40], [295, 190], [230, 190]], v: [x[1], x[1], 0, 0], i: 1000 }
          ],
          a: vds,
          e: 'Anahtar kesimdeyken çıkış gerilimi transformatör üzerinden primere n = N_p/N_s oranında yansır.',
          f: 'V_DS = V_in + n·V_o = ' + x[0] + ' + ' + x[2] + ' × ' + x[1] + ' = ' + vds + ' V',
          s: [
            'Anahtar açıldığında sekonder diyodu iletime geçer ve sekonder sargısında V_o = ' + x[1] + ' V görünür.',
            'Yansıtılmış gerilim (reflected voltage): V_r = (N_p / N_s)·V_o = ' + x[2] + ' × ' + x[1] + ' = ' + nvo + ' V.',
            'Drain ucunda giriş ve yansıyan gerilim toplanır: V_DS = V_in + V_r = ' + x[0] + ' + ' + nvo + ' = ' + vds + ' V.',
            'Tasarım notu: gerçekte primer kaçak endüktans sıçraması için V_DS\'nin üstüne RCD bastırıcı payı eklenir.'
          ]
        };
      };
    }),

    '9-3-3': [
      [0.6, 500, 22], [0.8, 400, 22], [1.0, 500, 10], [0.4, 250, 10], [1.2, 500, 20]
    ].map(function (x) {
      var dvMv = x[0] / (8 * (x[1] * 1e3) * (x[2] * 1e-6)) * 1000;
      return {
        q: 'Buck çıkışında ΔI_L = ' + tr(x[0]) + ' A, f_sw = ' + x[1] + ' kHz, C = ' + x[2] + ' µF (ESR ihmal). Çıkış gerilim dalgalanması kaç mV?',
        a: dvMv,
        e: 'Endüktör akımının üçgen dalgalanma kısmı çıkış kondansatöründen akar; yarım periyottaki yük ΔQ = ΔI/(8f) olur.',
        f: 'ΔV = ΔI / (8 f C) = ' + tr(x[0]) + ' / (8 × ' + x[1] + ' kHz × ' + x[2] + ' µF) = ' + tr(dvMv, 1) + ' mV',
        s: [
          'Kondansatörden akan üçgen akımın pozitif alan yükü: ΔQ = ½ · (T/2) · (ΔI_L / 2) = ΔI_L / (8·f_sw).',
          'Payda çarpımı: 8·f_sw·C = 8 × ' + x[1] + ' kHz × ' + x[2] + ' µF = ' + tr(8 * x[1] * x[2] / 1000, 2) + ' mF/s.',
          'Dalgalanma: ΔV = ' + tr(x[0]) + ' / ' + tr(8 * x[1] * x[2] / 1000, 2) + ' = ' + tr(dvMv, 2) + ' mV.',
          'Pratik not: gerçek devrede kondansatör ESR direncinin (ΔI_L · ESR) katkısı genellikle daha büyüktür.'
        ]
      };
    }),

    '9-3-4': [
      [12, 5, 500, 0.2], [24, 5, 400, 0.5], [12, 3.3, 300, 0.2], [24, 12, 300, 0.5], [15, 5, 500, 0.2]
    ].map(function (x) {
      var d = x[1] / x[0], lUh = ((x[0] - x[1]) * d) / (2 * x[3] * (x[2] * 1e3)) * 1e6;
      return {
        q: 'Buck: ' + x[0] + ' V → ' + tr(x[1]) + ' V, ' + x[2] + ' kHz. ' + tr(x[3]) + ' A yükte bile CCM\'de kalmak için en küçük L kaç µH?',
        a: lUh,
        e: 'CCM–DCM sınırında ortalama yük akımı I_o, pikten pike endüktör dalgalanmasının yarısına eşit olur.',
        f: 'L_min = (' + x[0] + ' − ' + tr(x[1]) + ')·' + tr(d, 3) + ' / (2 × ' + tr(x[3]) + ' × ' + x[2] + ' kHz) = ' + tr(lUh, 1) + ' µH',
        s: [
          'Görev oranı: D = V_o / V_in = ' + tr(x[1]) + ' / ' + x[0] + ' = ' + tr(d, 3) + '.',
          'CCM sınır koşulu: izin verilen en büyük akım dalgalanması ΔI_L,max = 2·I_o = ' + tr(2 * x[3]) + ' A.',
          'Anahtar açıkken bobin gerilimi V_L = V_in − V_o = ' + tr(x[0] - x[1]) + ' V ve t_on = D / f_sw.',
          'Endüktans: L_min = (V_in − V_o)·D / (2·I_o·f_sw) = ' + tr(lUh, 1) + ' µH.'
        ]
      };
    }),

    '10-1-1': [10, 12, 13, 14, 16].map(function (s) {
      var v = +(s * 4.2).toFixed(1);
      return {
        q: s + 'S (' + s + ' seri) Li-ion (NMC) paket tam doluyken kaç V olur?',
        a: v,
        f: 'V_max = ' + s + ' × 4,2 V = ' + tr(v) + ' V',
        s: [
          'Bir standart Li-ion NMC hücresinin tam dolu (şarj kesme) gerilimi 4,2 V\'tur.',
          'Seri (S) bağlı hücrelerde gerilimler doğrudan toplanır.',
          'Toplam paket gerilimi: V_max = ' + s + ' × 4,2 V = ' + tr(v) + ' V.',
          'Nominal gerilim karşılaştırması: 3,6 V × ' + s + ' = ' + tr(s * 3.6) + ' V.'
        ]
      };
    }),

    '10-1-2': [
      [3, 10, 4, 12], [2.5, 10, 4, 10], [3, 12, 5, 15], [3.5, 10, 4, 14], [4, 14, 4, 16]
    ].map(function (x) {
      return {
        q: 'Her biri ' + tr(x[0]) + ' Ah olan hücrelerle ' + x[1] + 'S' + x[2] + 'P paket kuruluyor. Paket kapasitesi kaç Ah?',
        a: x[3],
        f: 'Kapasite = ' + x[2] + ' × ' + tr(x[0]) + ' Ah = ' + x[3] + ' Ah',
        s: [
          'Paketteki ' + x[1] + 'S gerilimi, ' + x[2] + 'P ise paralel kol sayısını belirler.',
          'Paralel bağlı hücrelerin kapasiteleri (Ah) toplanır.',
          'Hesapla: C_paket = ' + x[2] + ' × ' + tr(x[0]) + ' Ah = ' + x[3] + ' Ah.',
          'Toplam hücre sayısı ' + x[1] + ' × ' + x[2] + ' = ' + (x[1] * x[2]) + ' adettir.'
        ]
      };
    }),

    '10-1-3': [
      [36, 12, 432], [48, 10, 480], [24, 15, 360], [36, 15, 540], [48, 20, 960]
    ].map(function (x) {
      return {
        q: x[0] + ' V nominal, ' + x[1] + ' Ah paketin enerjisi kaç Wh?',
        a: x[2],
        f: 'E = V·C = ' + x[0] + ' × ' + x[1] + ' = ' + x[2] + ' Wh',
        s: [
          'Enerji (Wh), nominal paket gerilimi ile kapasitenin çarpımına eşittir.',
          'E = V_nom · C = ' + x[0] + ' V × ' + x[1] + ' Ah.',
          'Sonuç: ' + x[2] + ' Wh (' + tr(x[2] / 1000, 2) + ' kWh).',
          'Bu paket ' + x[2] + ' W çeken bir yükü yaklaşık 1 saat çalıştırabilir.'
        ]
      };
    }),

    '10-1-5': [
      [12, 2, 24], [10, 3, 30], [15, 3, 45], [20, 2.5, 50], [8, 4, 32]
    ].map(function (x) {
      return {
        q: x[0] + ' Ah paket ' + tr(x[1]) + 'C ile deşarj ediliyor. Akım kaç A?',
        a: x[2],
        f: 'I = ' + tr(x[1]) + ' × ' + x[0] + ' = ' + x[2] + ' A',
        s: [
          '1C oranı, paketi tam 1 saatte boşaltan akıma eşittir: I_1C = ' + x[0] + ' A.',
          'Verilen deşarj katsayısı ' + tr(x[1]) + 'C olduğundan akım I_1C ile çarpılır.',
          'Hesapla: I = ' + tr(x[1]) + ' × ' + x[0] + ' = ' + x[2] + ' A.',
          'Bu akımda teorik boşalma süresi 60 / ' + tr(x[1]) + ' = ' + tr(60 / x[1], 1) + ' dakikadır.'
        ]
      };
    }),

    '10-2-2': [
      [0.5, 100, 5], [0.6, 150, 4], [0.6, 200, 3], [0.9, 150, 6], [1.2, 150, 8]
    ].map(function (x) {
      return {
        q: 'Hücreler arasında ' + tr(x[0]) + ' Ah fark var ve balans akımı ' + x[1] + ' mA. Dengeleme kaç saat sürer?',
        a: x[2],
        f: 't = ' + tr(x[0]) + ' Ah / ' + tr(x[1] / 1000) + ' A = ' + x[2] + ' saat',
        s: [
          'Balans akımını amper yap: I_bal = ' + x[1] + ' mA = ' + tr(x[1] / 1000) + ' A.',
          'Atılacak fazla yük farkı ΔQ = ' + tr(x[0]) + ' Ah.',
          'Süre: t = ΔQ / I_bal = ' + tr(x[0]) + ' / ' + tr(x[1] / 1000) + ' = ' + x[2] + ' saat.',
          'Pasif balans genellikle yüksek kapasiteli paketlerde bu yüzden yavaş kalır.'
        ]
      };
    }),

    '10-2-6': [
      [50, 80, 1.5, 10, 50], [40, 90, 2, 6, 60], [60, 90, 1.5, 10, 65], [100, 75, 2, 15, 45], [40, 80, 2, 5, 55]
    ].map(function (x) {
      var used = +(x[2] * x[3]).toFixed(1), pct = Math.round(used / x[0] * 100);
      return {
        q: x[0] + ' Ah paket %' + x[1] + ' SOC\'tan başlayıp ' + tr(x[2]) + ' saat boyunca ' + x[3] + ' A veriyor. Yeni SOC yüzde kaç?',
        a: x[4],
        f: 'Harcanan = ' + tr(used) + ' Ah (%' + pct + ') → SOC = ' + x[1] + ' − ' + pct + ' = %' + x[4],
        s: [
          'Çekilen toplam yük (Coulomb sayımı): ΔQ = I·t = ' + x[3] + ' A × ' + tr(x[2]) + ' h = ' + tr(used) + ' Ah.',
          'Toplam kapasite içindeki pay: ΔSOC = ' + tr(used) + ' / ' + x[0] + ' = %' + pct + '.',
          'Yeni doluluk: SOC = %' + x[1] + ' − %' + pct + ' = %' + x[4] + '.',
          'Kalan enerji: ' + tr(x[0] * x[4] / 100, 1) + ' Ah kalmıştır.'
        ]
      };
    }),

    '10-3-1': [
      [110, 47], [110, 22], [96, 48], [120, 40], [160, 40]
    ].map(function (x) {
      var ipk = x[0] / x[1];
      return function (base) {
        return {
          c: patchCircuit(base.c, [
            ['Paket\n110 V', 'Paket\n' + x[0] + ' V'],
            ['R_pre\n47 Ω|110 V', 'R_pre\n' + x[1] + ' Ω|' + x[0] + ' V']
          ]),
          fl: [{ p: [[30, 80], [60, 80], [60, 30], [130, 30], [210, 30], [210, 80], [250, 80], [250, 200], [30, 200]], v: [x[0], x[0], x[0], x[0], 0, 0, 0, 0, 0], i: Math.round(ipk * 1000) }],
          a: ipk,
          e: 't = 0 anında boş bus kondansatörü kısa devre (0 V) davranışı gösterir; tüm gerilim ön şarj direncine biner.',
          f: 'I_pk = ' + x[0] + ' / ' + x[1] + ' = ' + tr(ipk, 2) + ' A',
          s: [
            'K2 kapandığı anda C_bus henüz boştur (V_C(0⁺) = 0 V).',
            'K1 ana kontaktörü açık olduğundan bütün akım K2 ve R_pre üzerinden akar.',
            'Ön şarj direnci üzerindeki gerilim tam batarya gerilimidir: ' + x[0] + ' V.',
            'Tepe başlangıç akımı: I_pk = ' + x[0] + ' V / ' + x[1] + ' Ω = ' + tr(ipk, 2) + ' A.'
          ]
        };
      };
    }),

    '10-3-2': [
      [100, 1], [75, 2], [47, 1], [100, 2], [150, 2]
    ].map(function (x) {
      var tau = x[0] * (x[1] * 1e-3), t = tau * Math.log(20);
      return {
        q: 'Ön şarj direnci ' + x[0] + ' Ω, C_bus = ' + x[1] + ' mF. Bus geriliminin %95\'e ulaşması kaç saniye sürer?',
        a: t,
        e: 'Ana kontaktör büyük akım darbesi yememek için kondansatör yaklaşık %95 (3τ) dolunca kapatılır.',
        f: 't = τ · ln 20 = ' + tr(tau) + ' s × 2,996 = ' + tr(t, 2) + ' s',
        s: [
          'RC zaman sabiti: τ = R_pre · C_bus = ' + x[0] + ' Ω × ' + x[1] + ' mF = ' + tr(tau) + ' s.',
          'Dolma denklemi: 1 − e^(−t/τ) = 0,95 → e^(−t/τ) = 0,05 = 1/20.',
          'Süreyi çöz: t = τ · ln(20) ≈ 2,996 · τ.',
          'Hesapla: t = ' + tr(tau) + ' × 2,996 = ' + tr(t, 2) + ' s (K1 kontaktörü bu andan sonra güvenle kapatılır).'
        ]
      };
    }),

    '10-3-3': [
      [110, 1], [100, 2], [120, 1], [100, 1], [80, 2]
    ].map(function (x) {
      var e = 0.5 * (x[1] * 1e-3) * x[0] * x[0];
      return {
        q: x[0] + ' V\'luk paket ' + x[1] + ' mF\'lık bus\'ı ön şarj ediyor. Ön şarj direncinde harcanan toplam enerji kaç J?',
        a: e,
        e: 'Sabit DC kaynaktan bir RC devresinde kondansatörü doldururken dirençte yanan toplam enerji dirençten bağımsızdır.',
        f: 'E = ½ C V² = 0,5 × ' + x[1] + ' mF × ' + x[0] + '² = ' + tr(e, 2) + ' J',
        s: [
          'RC şarjında kaynaktan çekilen toplam enerji C·V²\'dir; bunun tam yarısı C\'de depolanır, diğer yarısı R\'de ısı olur.',
          'Dirençte harcanan darbe enerjisi R değerine bağlı değildir: E_R = ½ · C_bus · V².',
          'Sayıları koy: E_R = 0,5 × ' + x[1] + '×10⁻³ F × ' + x[0] + '² = ' + tr(e, 2) + ' J.',
          'Ön şarj direncinin darbe gücü (pulse rating) ' + tr(e, 2) + ' J enerjiyi ısıl hasarsız sönümlemelidir.'
        ]
      };
    }),

    '10-3-4': [
      [2000, 1, 110], [2200, 1, 110], [3000, 2, 100], [2700, 1, 90], [2500, 1, 100]
    ].map(function (x) {
      var dvdt = x[0] / (x[1] * x[2]);
      return {
        q: 'Batarya bağlantısı koptu, motor ' + tr(x[0] / 1000) + ' kW geri besleme veriyor. ' + x[1] + ' mF\'lık bus ' + x[2] + ' V\'tayken gerilim kaç V/ms yükselir?',
        a: dvdt,
        e: 'Gücün gidecek başka yolu kalmadığında kondansatörün anlık gücü P = C·V·(dV/dt) olur.',
        f: 'dV/dt = P / (C·V) = ' + x[0] + ' / (' + x[1] + ' mF × ' + x[2] + ' V) = ' + tr(dvdt, 1) + ' V/ms',
        s: [
          'Kondansatör akımı I_C = P / V = ' + x[0] + ' W / ' + x[2] + ' V = ' + tr(x[0] / x[2], 2) + ' A.',
          'Gerilim artış hızı bağıntısı: dV/dt = I_C / C = P / (C·V).',
          'C = ' + x[1] + ' mF olarak V/ms cinsinden hesapla: dV/dt = ' + x[0] + ' / (' + x[1] + ' × ' + x[2] + ') = ' + tr(dvdt, 1) + ' V/ms.',
          'Yorum: yalnızca 5 ms içinde bara gerilimi ~' + tr(dvdt * 5, 0) + ' V fırlayabileceği için donanımsal fren kıyıcısı şarttır.'
        ]
      };
    }),

    '11-1-1': [
      [0.05, 300, 15], [0.04, 400, 16], [0.06, 300, 18], [0.08, 300, 24], [0.05, 450, 22.5]
    ].map(function (x) {
      return {
        q: 'Motorun zıt EMK sabiti K_e = ' + tr(x[0]) + ' V/(rad/s). ' + x[1] + ' rad/s\'de zıt EMK kaç V?',
        a: x[2],
        f: 'E = K_e·ω = ' + tr(x[0]) + ' × ' + x[1] + ' = ' + tr(x[2]) + ' V',
        s: [
          'DC motorda üretilen zıt EMK açısal hızla doğru orantılıdır: E = K_e · ω.',
          'K_e = ' + tr(x[0]) + ' V/(rad/s), ω = ' + x[1] + ' rad/s.',
          'Çarpım: E = ' + tr(x[0]) + ' × ' + x[1] + ' = ' + tr(x[2]) + ' V.',
          'Motor yüksüz bu hıza yaklaşırken uygulanan besleme E\'nin biraz üstündedir.'
        ]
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
          f: 'I_a = (' + x[0] + ' − ' + x[2] + ') / ' + tr(x[1]) + ' = ' + x[3] + ' A',
          s: [
            'DC kalıcı durumda endüktans L_a kısa devre gibi davranır (üzerinde düşüm 0 V).',
            'Armatür direnci R_a uçlarındaki net gerilim: V_Ra = V − E = ' + x[0] + ' − ' + x[2] + ' = ' + (x[0] - x[2]) + ' V.',
            'Armatür akımı: I_a = ' + (x[0] - x[2]) + ' / ' + tr(x[1]) + ' = ' + x[3] + ' A.',
            'Kontrol: mekanik güç E·I_a = ' + (x[2] * x[3]) + ' W, bakır kaybı I_a²·R_a = ' + ((x[0] - x[2]) * x[3]) + ' W ✓.'
          ]
        };
      };
    }),

    '11-1-3': [
      [0.05, 8, 0.4], [0.08, 10, 0.8], [0.06, 15, 0.9], [0.12, 5, 0.6], [0.04, 12, 0.48]
    ].map(function (x) {
      return {
        q: 'K_t = ' + tr(x[0]) + ' Nm/A olan motor ' + x[1] + ' A çekiyor. Ürettiği tork kaç Nm?',
        a: x[2],
        f: 'T = K_t·I_a = ' + tr(x[0]) + ' × ' + x[1] + ' = ' + tr(x[2]) + ' Nm',
        s: [
          'Elektromanyetik tork armatür akımıyla doğru orantılıdır: T = K_t · I_a.',
          'Sabitler: K_t = ' + tr(x[0]) + ' Nm/A, I_a = ' + x[1] + ' A.',
          'Hesapla: T = ' + tr(x[0]) + ' × ' + x[1] + ' = ' + tr(x[2]) + ' Nm.',
          'SI birim sisteminde K_t = K_e olduğundan tork ve hız sabitleri aynı büyüklüktedir.'
        ]
      };
    }),

    '11-2-1': [
      [4, 50, 1500], [2, 50, 3000], [6, 50, 1000], [4, 60, 1800], [6, 60, 1200]
    ].map(function (x) {
      return {
        q: x[0] + ' kutuplu asenkron motor ' + x[1] + ' Hz şebekede. Senkron hız kaç rpm?',
        a: x[2],
        f: 'n_s = 120·f / P = 120 × ' + x[1] + ' / ' + x[0] + ' = ' + x[2] + ' rpm',
        s: [
          'Senkron dönen manyetik alan hızı formülü: n_s = 120 · f / P (f: Hz, P: kutup sayısı).',
          'Yerine koy: 120 × ' + x[1] + ' Hz / ' + x[0] + '.',
          'Hesapla: ' + (120 * x[1]) + ' / ' + x[0] + ' = ' + x[2] + ' rpm.',
          'Asenkron rotor yük altında her zaman n_s = ' + x[2] + ' rpm\'in biraz altında döner (kayma > 0).'
        ]
      };
    }),

    '11-2-2': [
      [1440, 4], [1425, 5], [1470, 2], [1410, 6], [1350, 10]
    ].map(function (x) {
      return {
        q: '1500 rpm senkron hızlı 4 kutuplu motor yükte ' + x[0] + ' rpm dönüyor. Kayma yüzde kaç?',
        a: x[1],
        f: 's = (1500 − ' + x[0] + ') / 1500 = %' + x[1],
        s: [
          'Senkron hız n_s = 1500 rpm, rotor hızı n_r = ' + x[0] + ' rpm.',
          'Devir farkı (kayma devri): n_s − n_r = 1500 − ' + x[0] + ' = ' + (1500 - x[0]) + ' rpm.',
          'Bağıl kayma: s = (' + (1500 - x[0]) + ') / 1500 = ' + tr(x[1] / 100) + '.',
          'Yüzde cinsinden: %' + x[1] + '.'
        ]
      };
    }),

    '11-2-3': [
      [7, 3000, 350], [7, 6000, 700], [5, 3000, 250], [4, 6000, 400], [6, 4500, 450]
    ].map(function (x) {
      return {
        q: x[0] + ' kutup çiftli BLDC motor ' + x[1] + ' rpm dönüyor. Elektriksel frekans kaç Hz?',
        a: x[2],
        f: 'f_e = ' + x[0] + ' × (' + x[1] + ' / 60) = ' + x[2] + ' Hz',
        s: [
          'Önce mekanik dönme frekansını (devir/saniye) bul: f_m = ' + x[1] + ' / 60 = ' + (x[1] / 60) + ' Hz.',
          'Her tam mekanik turda p = ' + x[0] + ' elektriksel döngü tamamlanır.',
          'Elektriksel frekans: f_e = p · f_m = ' + x[0] + ' × ' + (x[1] / 60) + ' = ' + x[2] + ' Hz.',
          'Kontrol: sürücü komütasyon veya FOC döngüsü f_e hızından çok daha yüksek frekansta çalışmalıdır.'
        ]
      };
    }),

    '11-3-1': [
      [48, 0.4, 120], [24, 0.3, 80], [36, 0.4, 90], [48, 0.8, 60], [24, 0.25, 96]
    ].map(function (x) {
      return {
        q: x[0] + ' V motorun sargı direnci ' + tr(x[1]) + ' Ω. Akım sınırı olmayan bir sürücüde kalkış akımı kaç A olur?',
        a: x[2],
        f: 'I_kalkış = ' + x[0] + ' / ' + tr(x[1]) + ' = ' + x[2] + ' A',
        s: [
          'Kalkış anında (ω = 0) henüz hareket olmadığı için zıt EMK E = 0 V\'tur.',
          'Bütün besleme gerilimi yalnızca sargı direnci R_a üzerinde düşer.',
          'Kalkış (kilitli rotor) akımı: I_kalkış = ' + x[0] + ' / ' + tr(x[1]) + ' = ' + x[2] + ' A.',
          'Bu yüksek akım MOSFET\'leri zorladığından donanımsal akım sınırlaması uygulanır.'
        ]
      };
    }),

    '11-3-2': [
      [24, 8, 0.5], [25, 10, 0.5], [48, 12, 0.5], [36, 6, 0.5], [12, 5, 0.6]
    ].map(function (x) {
      var pin = x[0] * x[1], pcu = x[1] * x[1] * x[2], pout = pin - pcu, eta = pout / pin * 100;
      return {
        q: 'DC motor ' + x[0] + ' V\'ta ' + x[1] + ' A çekiyor, R_a = ' + tr(x[2]) + ' Ω. Yalnız bakır kaybı hesaba katılırsa verim yüzde kaç?',
        a: eta,
        e: 'Elektriksel giriş gücünden I²R_a bakır kaybını çıkarınca mekanik eksen gücü kalır.',
        f: 'P_in = ' + pin + ' W, P_cu = ' + tr(pcu) + ' W → η = ' + tr(pout) + ' / ' + pin + ' = %' + tr(eta, 1),
        s: [
          'Giriş gücü: P_in = V · I = ' + x[0] + ' × ' + x[1] + ' = ' + pin + ' W.',
          'Sargı bakır kaybı: P_cu = I² · R_a = ' + (x[1] * x[1]) + ' × ' + tr(x[2]) + ' = ' + tr(pcu) + ' W.',
          'İdeal çıkış gücü: P_o = P_in − P_cu = ' + pin + ' − ' + tr(pcu) + ' = ' + tr(pout) + ' W.',
          'Verim üst sınırı: η = ' + tr(pout) + ' / ' + pin + ' = %' + tr(eta, 1) + ' (sürtünme ve demir kaybı hariç).'
        ]
      };
    }),

    '11-3-3': [100, 200, 150, 250, 300].map(function (kv) {
      var kt = 60 / (2 * Math.PI * kv) * 1000;
      return {
        q: 'Kv = ' + kv + ' rpm/V olan motorun tork sabiti (DC bara akımı tanımıyla) kaç mNm/A?',
        a: kt,
        e: 'Kv hız sabitini SI birimi olan rad/(s·V)\'a çevirince tersi doğrudan K_e = K_t tork sabitini verir.',
        f: 'K_t = 60 / (2π · ' + kv + ') = ' + tr(kt / 1000, 4) + ' Nm/A = ' + tr(kt, 1) + ' mNm/A',
        s: [
          'Hız sabitini SI birimine çevir: K_e = 1 / (Kv · 2π / 60) = 60 / (2π · Kv).',
          'İdeal eşdeğerlik: SI birimlerinde K_t (Nm/A) = K_e (V/(rad/s)).',
          'Yerine koy: K_t = 60 / (6,2832 × ' + kv + ') = ' + tr(kt / 1000, 4) + ' Nm/A.',
          'mNm/A cinsine çevir (× 1000): ' + tr(kt, 1) + ' mNm/A.'
        ]
      };
    }),

    '11-3-5': [
      [2, 300, 90], [4, 200, 80], [1, 500, 125], [3, 200, 60], [2, 250, 62.5]
    ].map(function (x) {
      return {
        q: 'Eylemsizliği ' + x[0] + '×10⁻³ kg·m² olan rotor ' + x[1] + ' rad/s dönüyor. Durana kadar geri kazanılabilecek en fazla enerji kaç J?',
        a: x[2],
        f: 'E = ½·J·ω² = 0,5 × ' + x[0] + '×10⁻³ × ' + (x[1] * x[1]) + ' = ' + tr(x[2]) + ' J',
        s: [
          'Dönen kütlenin kinetik enerjisi: E = ½ · J · ω².',
          'Birimler SI\'da hazır: J = ' + x[0] + '×10⁻³ kg·m², ω = ' + x[1] + ' rad/s.',
          'Karesi: ω² = ' + (x[1] * x[1]) + ' (rad/s)².',
          'Hesapla: E = 0,5 × ' + x[0] + '×10⁻³ × ' + (x[1] * x[1]) + ' = ' + tr(x[2]) + ' J.'
        ]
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
