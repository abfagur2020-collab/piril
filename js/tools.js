/**
 * PirilTools — Çevrimdışı Mühendis Cep Araçları (Hafta 2 / P1)
 * 4/5 Bant Direnç Renk Kodu, SMD Kod Çözücü, LED Seri Direnç, Gerilim Bölücü (E24) ve RC Filtre.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilTools = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function () {
  'use strict';

  var E24 = [1.0,1.1,1.2,1.3,1.5,1.6,1.8,2.0,2.2,2.4,2.7,3.0,3.3,3.6,3.9,4.3,4.7,5.1,5.6,6.2,6.8,7.5,8.2,9.1];
  var EIA96_VALUES = [
    100,102,105,107,110,113,115,118,121,124,127,130,133,137,140,143,147,150,154,158,
    162,165,169,174,178,182,187,191,196,200,205,210,215,221,226,232,237,243,249,255,
    261,267,274,280,287,294,301,309,316,324,332,340,348,357,365,374,383,392,402,412,
    422,432,442,453,464,475,487,499,511,523,536,549,562,576,590,604,619,634,649,665,
    681,698,715,732,750,768,787,806,825,845,866,887,909,931,953,976
  ];
  var EIA96_MULT = { Z:0.001, Y:0.01, R:0.01, X:0.1, S:0.1, A:1, B:10, H:10, C:100, D:1000, E:10000, F:100000 };

  var COLOR_TABLE = {
    siyah:      { name: 'Siyah',      hex: '#1c1c1e', digit: 0, mult: 1,    tol: null },
    kahverengi: { name: 'Kahverengi', hex: '#7b4b2a', digit: 1, mult: 10,   tol: 1 },
    kirmizi:    { name: 'Kırmızı',    hex: '#d93829', digit: 2, mult: 1e2,  tol: 2 },
    turuncu:    { name: 'Turuncu',    hex: '#f28c28', digit: 3, mult: 1e3,  tol: null },
    sari:       { name: 'Sarı',       hex: '#f2d024', digit: 4, mult: 1e4,  tol: null },
    yesil:      { name: 'Yeşil',      hex: '#2e9e5b', digit: 5, mult: 1e5,  tol: 0.5 },
    mavi:       { name: 'Mavi',       hex: '#2b6cb0', digit: 6, mult: 1e6,  tol: 0.25 },
    mor:        { name: 'Mor',        hex: '#7c4dff', digit: 7, mult: 1e7,  tol: 0.1 },
    gri:        { name: 'Gri',        hex: '#8e8e93', digit: 8, mult: 1e8,  tol: 0.05 },
    beyaz:      { name: 'Beyaz',      hex: '#f5f5f7', digit: 9, mult: 1e9,  tol: null },
    altin:      { name: 'Altın',      hex: '#d4af37', digit: null, mult: 0.1,  tol: 5 },
    gumus:      { name: 'Gümüş',      hex: '#b8c0cc', digit: null, mult: 0.01, tol: 10 },
    yok:        { name: 'Yok',        hex: 'transparent', digit: null, mult: null, tol: 20 }
  };

  var COLOR_ALIASES = {
    black:'siyah', brown:'kahverengi', kahve:'kahverengi', red:'kirmizi', orange:'turuncu',
    yellow:'sari', green:'yesil', blue:'mavi', violet:'mor', purple:'mor', gray:'gri',
    grey:'gri', white:'beyaz', gold:'altin', silver:'gumus', none:'yok'
  };

  var WATT_RATINGS = [
    { label: '1/8 W', watts: 0.125 },
    { label: '1/4 W', watts: 0.25 },
    { label: '1/2 W', watts: 0.5 },
    { label: '1 W', watts: 1.0 },
    { label: '2 W', watts: 2.0 }
  ];

  var SI_PREFIXES = [
    { exp: -12, sym: 'p' }, { exp: -9, sym: 'n' }, { exp: -6, sym: 'µ' }, { exp: -3, sym: 'm' },
    { exp: 0, sym: '' }, { exp: 3, sym: 'k' }, { exp: 6, sym: 'M' }, { exp: 9, sym: 'G' }
  ];

  function cleanFloat(n) {
    if (!Number.isFinite(n)) return NaN;
    return n === 0 ? 0 : Number(n.toPrecision(6));
  }

  function normalizeColorKey(raw) {
    if (typeof raw !== 'string') return null;
    var k = raw.trim().toLowerCase()
      .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ş/g, 's')
      .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
    return COLOR_TABLE[k] ? k : (COLOR_ALIASES[k] || null);
  }

  function formatUnit(val, unit) {
    var u = unit || '';
    if (!Number.isFinite(val)) return '—';
    if (val === 0) return '0 ' + u;
    var sign = val < 0 ? '-' : '';
    var abs = Math.abs(val);
    var chosen = SI_PREFIXES[0];
    for (var i = 0; i < SI_PREFIXES.length; i++) {
      if (abs >= Math.pow(10, SI_PREFIXES[i].exp) * (1 - 1e-12)) chosen = SI_PREFIXES[i];
    }
    var scaled = abs / Math.pow(10, chosen.exp);
    var text = scaled >= 100 ? String(Number(scaled.toFixed(1))) : String(Number(scaled.toFixed(2)));
    return sign + text + ' ' + chosen.sym + u;
  }

  function nearestE24(ohm, mode) {
    var val = Number(ohm);
    if (!Number.isFinite(val) || val <= 0) return NaN;
    var m = mode || 'nearest';
    var exp = Math.floor(Math.log10(val));
    var decade = Math.pow(10, exp);
    var i, cand;
    if (m === 'ceil') {
      for (i = 0; i < E24.length; i++) { cand = E24[i] * decade; if (cand >= val * (1 - 1e-12)) return cleanFloat(cand); }
      return cleanFloat(Math.pow(10, exp + 1));
    }
    if (m === 'floor') {
      for (i = E24.length - 1; i >= 0; i--) { cand = E24[i] * decade; if (cand <= val * (1 + 1e-12)) return cleanFloat(cand); }
      return cleanFloat(9.1 * Math.pow(10, exp - 1));
    }
    var best = E24[0] * decade, bestDiff = Math.abs(best - val);
    for (i = 1; i < E24.length; i++) {
      cand = E24[i] * decade;
      var diff = Math.abs(cand - val);
      if (diff < bestDiff) { bestDiff = diff; best = cand; }
    }
    var nextFirst = Math.pow(10, exp + 1);
    if (Math.abs(nextFirst - val) < bestDiff) best = nextFirst;
    return cleanFloat(best);
  }

  function decodeColorBands(bands) {
    if (!Array.isArray(bands) || (bands.length !== 4 && bands.length !== 5)) {
      return { ok: false, error: '4 veya 5 renk bandı girilmelidir.' };
    }
    var keys = bands.map(normalizeColorKey);
    for (var i = 0; i < keys.length; i++) {
      if (!keys[i]) return { ok: false, error: 'Geçersiz renk: ' + String(bands[i]) };
    }
    var isFive = keys.length === 5;
    var d1 = COLOR_TABLE[keys[0]].digit;
    var d2 = COLOR_TABLE[keys[1]].digit;
    var d3 = isFive ? COLOR_TABLE[keys[2]].digit : null;
    var mult = COLOR_TABLE[keys[isFive ? 3 : 2]].mult;
    var tol = COLOR_TABLE[keys[isFive ? 4 : 3]].tol;
    if (d1 === null || d2 === null || (isFive && d3 === null)) return { ok: false, error: 'Rakam bantlarında altın/gümüş/yok kullanılamaz.' };
    if (mult === null) return { ok: false, error: 'Geçersiz çarpan bandı.' };
    if (tol === null) return { ok: false, error: 'Bu renk tolerans bandı olarak tanımlı değil.' };
    var base = isFive ? (d1 * 100 + d2 * 10 + d3) : (d1 * 10 + d2);
    var ohm = cleanFloat(base * mult);
    var formatted = formatUnit(ohm, 'Ω');
    var tolerance = '±' + tol + '%';
    return { ok: true, ohm: ohm, formatted: formatted, tolerance: tolerance, tolerancePct: tol, bandsCount: keys.length, summary: formatted + ' ' + tolerance };
  }

  function decodeSMD(code) {
    if (typeof code !== 'string' && typeof code !== 'number') return { ok: false, error: 'Geçerli bir SMD kodu girin.' };
    var raw = String(code).trim().toUpperCase();
    if (!raw) return { ok: false, error: 'SMD kodu boş olamaz.' };
    if (/^0+$/.test(raw) && raw.length <= 4) return { ok: true, code: raw, type: 'jumper', ohm: 0, formatted: '0 Ω' };
    var rMatch = /^(\d*)([RKM])(\d*)$/.exec(raw);
    if (rMatch && (rMatch[1] || rMatch[3])) {
      var num = Number((rMatch[1] || '0') + (rMatch[3] ? '.' + rMatch[3] : ''));
      var scale = rMatch[2] === 'K' ? 1e3 : (rMatch[2] === 'M' ? 1e6 : 1);
      var ohmR = cleanFloat(num * scale);
      return { ok: true, code: raw, type: 'R-notasyonu', ohm: ohmR, formatted: formatUnit(ohmR, 'Ω') };
    }
    if (/^\d{3}$/.test(raw)) {
      var ohm3 = cleanFloat(Number(raw.slice(0, 2)) * Math.pow(10, Number(raw.slice(2, 3))));
      return { ok: true, code: raw, type: '3-haneli', ohm: ohm3, formatted: formatUnit(ohm3, 'Ω') };
    }
    if (/^\d{4}$/.test(raw)) {
      var ohm4 = cleanFloat(Number(raw.slice(0, 3)) * Math.pow(10, Number(raw.slice(3, 4))));
      return { ok: true, code: raw, type: '4-haneli', ohm: ohm4, formatted: formatUnit(ohm4, 'Ω') };
    }
    var eiaMatch = /^(\d{2})([A-Z])$/.exec(raw);
    if (eiaMatch) {
      var idx = Number(eiaMatch[1]), multLetter = eiaMatch[2];
      if (idx >= 1 && idx <= 96 && Object.prototype.hasOwnProperty.call(EIA96_MULT, multLetter)) {
        var ohm96 = cleanFloat(EIA96_VALUES[idx - 1] * EIA96_MULT[multLetter]);
        return { ok: true, code: raw, type: 'EIA-96', ohm: ohm96, formatted: formatUnit(ohm96, 'Ω') };
      }
    }
    return { ok: false, error: 'Tanınmayan SMD kodu: ' + raw };
  }

  function calcLedResistor(vs, vf, ifMa) {
    var vSupply = Number(vs), vForward = Number(vf), iTargetMa = Number(ifMa);
    if (!Number.isFinite(vSupply) || !Number.isFinite(vForward) || !Number.isFinite(iTargetMa)) return { ok: false, error: 'Geçerli sayısal değerler girin.' };
    if (vSupply <= 0 || vForward < 0 || iTargetMa <= 0) return { ok: false, error: 'Gerilim ve akım değerleri pozitif olmalıdır.' };
    if (vSupply <= vForward) return { ok: false, error: 'Kaynak gerilimi (Vs), LED ileri geriliminden (Vf) büyük olmalıdır.' };
    var vDrop = vSupply - vForward;
    var rExact = cleanFloat(vDrop / (iTargetMa / 1000));
    var rE24 = nearestE24(rExact, 'ceil');
    var actualIfMa = cleanFloat((vDrop / rE24) * 1000);
    var powerW = cleanFloat(vDrop * (actualIfMa / 1000));
    var powerMw = cleanFloat(powerW * 1000);
    var requiredRatedW = powerW * 2;
    var recommendedWatt = '2 W üstü';
    for (var i = 0; i < WATT_RATINGS.length; i++) {
      if (WATT_RATINGS[i].watts >= requiredRatedW) { recommendedWatt = WATT_RATINGS[i].label; break; }
    }
    return { ok: true, rExact: rExact, rExactFormatted: formatUnit(rExact, 'Ω'), rE24: rE24, rE24Formatted: formatUnit(rE24, 'Ω'), actualIfMa: actualIfMa, powerW: powerW, powerMw: powerMw, recommendedWatt: recommendedWatt };
  }

  function buildE24Pool(minDec, maxDec) {
    var list = [];
    for (var d = minDec; d <= maxDec; d++) {
      var f = Math.pow(10, d);
      for (var i = 0; i < E24.length; i++) list.push(cleanFloat(E24[i] * f));
    }
    list.push(cleanFloat(Math.pow(10, maxDec + 1)));
    return list;
  }

  function calcVoltageDivider(vin, vout, r1, r2) {
    var vIn = Number(vin);
    var hasVout = vout !== null && vout !== undefined && vout !== '' && Number.isFinite(Number(vout));
    var hasR1 = r1 !== null && r1 !== undefined && r1 !== '' && Number.isFinite(Number(r1));
    var hasR2 = r2 !== null && r2 !== undefined && r2 !== '' && Number.isFinite(Number(r2));
    if (!Number.isFinite(vIn) || vIn <= 0) return { ok: false, error: 'Geçerli bir giriş gerilimi (Vin > 0) girin.' };
    if (hasR1 && hasR2) {
      var r1Val = Number(r1), r2Val = Number(r2);
      if (r1Val <= 0 || r2Val <= 0) return { ok: false, error: 'R1 ve R2 sıfırdan büyük olmalıdır.' };
      var vOutCalc = cleanFloat(vIn * (r2Val / (r1Val + r2Val)));
      var rTh = cleanFloat((r1Val * r2Val) / (r1Val + r2Val));
      return { ok: true, mode: 'forward', vin: vIn, r1: r1Val, r2: r2Val, r1Formatted: formatUnit(r1Val, 'Ω'), r2Formatted: formatUnit(r2Val, 'Ω'), vout: vOutCalc, currentMa: cleanFloat((vIn / (r1Val + r2Val)) * 1000), rThevenin: rTh, rTheveninFormatted: formatUnit(rTh, 'Ω'), powerMw: cleanFloat(((vIn * vIn) / (r1Val + r2Val)) * 1000) };
    }
    if (!hasVout) return { ok: false, error: 'R1 & R2 veya hedef Vout girin.' };
    var targetVout = Number(vout);
    if (targetVout <= 0 || targetVout >= vIn) return { ok: false, error: 'Hedef Vout 0 ile Vin arasında olmalıdır.' };
    var pool = buildE24Pool(3, 4);
    var best = null, bestErr = Infinity, bestPen = Infinity;
    for (var i = 0; i < pool.length; i++) {
      for (var j = 0; j < pool.length; j++) {
        var cR1 = pool[i], cR2 = pool[j];
        var cV = vIn * (cR2 / (cR1 + cR2));
        var err = Math.abs(cV - targetVout);
        var pen = Math.abs(Math.log10((cR1 + cR2) / 20000));
        if (err < bestErr - 1e-9 || (Math.abs(err - bestErr) <= 1e-9 && pen < bestPen)) {
          bestErr = err; bestPen = pen; best = { r1: cR1, r2: cR2, actualVout: cV };
        }
      }
    }
    var actualV = cleanFloat(best.actualVout);
    var rThBest = cleanFloat((best.r1 * best.r2) / (best.r1 + best.r2));
    return {
      ok: true, mode: 'design', vin: vIn, targetVout: targetVout,
      r1: best.r1, r2: best.r2, r1Formatted: formatUnit(best.r1, 'Ω'), r2Formatted: formatUnit(best.r2, 'Ω'),
      actualVout: actualV, errorPct: cleanFloat(((actualV - targetVout) / targetVout) * 100),
      currentMa: cleanFloat((vIn / (best.r1 + best.r2)) * 1000),
      rThevenin: rThBest, rTheveninFormatted: formatUnit(rThBest, 'Ω')
    };
  }

  function calcRC(rOhm, cFarad) {
    var r = Number(rOhm), c = Number(cFarad);
    if (!Number.isFinite(r) || !Number.isFinite(c) || r <= 0 || c <= 0) return { ok: false, error: 'R ve C sıfırdan büyük olmalıdır.' };
    var tau = cleanFloat(r * c);
    var tau5 = cleanFloat(5 * tau);
    var fc = cleanFloat(1 / (2 * Math.PI * r * c));
    return { ok: true, rOhm: r, cFarad: c, rFormatted: formatUnit(r, 'Ω'), cFormatted: formatUnit(c, 'F'), tau: tau, tauFormatted: formatUnit(tau, 's'), tau5: tau5, tau5Formatted: formatUnit(tau5, 's'), fc: fc, fcFormatted: formatUnit(fc, 'Hz') };
  }

  /* ---------- Arayüz ----------
   * Her araç: çizim, sonuç, ayar. Beş panel aynı ızgara hücresinde durur (yükseklik en uzuna göre): sekme ya da değer değişince sayfa oynamaz. */
  var DIGITS = ['siyah','kahverengi','kirmizi','turuncu','sari','yesil','mavi','mor','gri','beyaz'];
  var PALET = { d1: DIGITS, d2: DIGITS, d3: DIGITS, mult: DIGITS.concat(['altin','gumus']), tol: ['kahverengi','kirmizi','yesil','mavi','mor','gri','altin','gumus'] };
  var BANT_ADI = { d1: '1. rakam', d2: '2. rakam', d3: '3. rakam', mult: 'Çarpan', tol: 'Tolerans' };
  var KOYU_YAZI = { yesil: 1, sari: 1, beyaz: 1, altin: 1, gumus: 1, turuncu: 1, gri: 1 };
  var MULT_ADI = { siyah: '×1', kahverengi: '×10', kirmizi: '×100', turuncu: '×1k', sari: '×10k', yesil: '×100k', mavi: '×1M', mor: '×10M', gri: '×100M', beyaz: '×1G', altin: '×0,1', gumus: '×0,01' };
  var ARACLAR = [
    ['color', 'Renk', '<path d="M2 12h4M18 12h4"/><rect x="6" y="7" width="12" height="10" rx="3"/><path d="M10 7v10M14 7v10"/>'],
    ['smd', 'SMD', '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 7v10M17 7v10"/>'],
    ['led', 'LED', '<path d="M3 12h5M16 12h5M8 6v12l8-6zM16 6v12M17 4l2-2M20 6l2-2"/>'],
    ['divider', 'Bölücü', '<rect x="7" y="3" width="6" height="7" rx="1.500"/><rect x="7" y="14" width="6" height="7" rx="1.500"/><path d="M10 10v4M10 12h10"/>'],
    ['rc', 'RC', '<path d="M3 7h7c5 0 5 10 11 11"/><path d="M3 21h18"/>']
  ];

  function tr(v) { return String(v).replace('.', ','); }
  function sayi(v) { var t = String(v).trim().replace(',', '.'); return t === '' ? NaN : Number(t); }
  function kisa(v, d) { return Number.isFinite(v) ? tr(Number(v.toFixed(d == null ? 2 : d))) : '—'; }
  function mw(v) { return kisa(v, v >= 100 ? 0 : 1) + ' mW'; }
  function dolgu(r) { r.style.setProperty('--p', (r.max - r.min ? (r.value - r.min) / (r.max - r.min) : 0).toFixed(4)); }

  /* Sekme şeridi: hap seçilen sekmeye kayar. attr: data-pt-tab / data-ps-tab. Ok tuşlarıyla da gezilir. */
  function sekmele(kok, attr, git) {
    var serit = kok.querySelector('.pt-segs'), bs = Array.prototype.slice.call(serit.querySelectorAll('[' + attr + ']'));
    function sec(n, odak) {
      var once = bs.findIndex(function (b) { return b.classList.contains('is-active'); });
      serit.style.setProperty('--i', n); kok.style.setProperty('--yon', n < once ? -1 : 1);
      bs.forEach(function (b, k) { b.classList.toggle('is-active', k === n); b.setAttribute('aria-selected', k === n); b.tabIndex = k === n ? 0 : -1; });
      if (odak) bs[n].focus();
      if (n !== once) git(bs[n].getAttribute(attr));
    }
    bs.forEach(function (b, k) {
      b.addEventListener('click', function () { sec(k); });
      b.addEventListener('keydown', function (e) { var y = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (y) { e.preventDefault(); sec((k + y + bs.length) % bs.length, true); } });
    });
  }
  function goster(el, on) { el.classList.toggle('is-active', on); el.inert = !on; }
  function hucre(ks) { return '<dl class="ps-metrics">' + ks.map(function (k) { return '<div><dt>' + k[1] + '</dt><dd data-pt-c="' + k[0] + '">—</dd></div>'; }).join('') + '</dl>'; }
  function sonuc(ad, baslik, ks) {
    return '<div class="pt-out" data-pt-out="' + ad + '"><p class="pt-out-main"><small data-pt-c="ad">' + baslik + '</small><b data-pt-c="ana"></b></p>' + (ks ? hucre(ks) : '') + '<p class="pt-out-sub" data-pt-c="not"></p></div>';
  }
  /* Ayar satırı: ad, elle yazılabilen değer, kaydırıcı. e24=1: kaydırıcı standart E24 değerleri arasında gezer. */
  function satir(k, ad, birim, val, min, max, step, e24) {
    return '<div class="ps-sl" data-pt-row="' + k + '"' + (e24 ? ' data-pt-e24' : '') + '><label for="pt-' + k + '">' + ad + '</label><span class="pt-val"><input class="pt-input" id="pt-' + k + '" type="text" inputmode="decimal" autocomplete="off" value="' + tr(val) + '" data-pt-n="' + k + '"><i>' + birim + '</i></span>'
      + '<input type="range" aria-label="' + ad + '" min="' + min + '" max="' + max + '" step="' + step + '" data-pt-r="' + k + '"></div>';
  }
  function direncSVG(x, y, w, h) { return '<rect class="pt-r" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5"/>'; }

  function renderToolsHTML() {
    return '<div class="pt-root" data-pt-root><div class="pt-segs" role="tablist" aria-label="Araç seç" style="--n:5;--i:0"><i aria-hidden="true"></i>'
      + ARACLAR.map(function (a, k) { return '<button type="button" class="pt-tab' + (k ? '' : ' is-active') + '" data-pt-tab="' + a[0] + '" role="tab" aria-selected="' + !k + '" tabindex="' + (k ? -1 : 0) + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + a[2] + '</svg>' + a[1] + '</button>'; }).join('')
      + '</div><div class="pt-yigin">'

      + '<section class="pt-panel is-active" data-pt-panel="color" aria-label="Direnç renk kodu">'
      + '<svg class="pt-viz" viewBox="0 0 320 96" aria-hidden="true"><path class="pt-tel" d="M0 48h320"/><path class="pt-govde" d="M62 18c12 0 16 8 30 8h136c14 0 18-8 30-8 14 0 22 12 22 30s-8 30-22 30c-12 0-16-8-30-8H92c-14 0-18 8-30 8-14 0-22-12-22-30s8-30 22-30z"/><g data-pt-bantlar>'
      + ['d1','d2','d3','mult','tol'].map(function (k) { return '<rect class="pt-bant" data-pt-bant="' + k + '" x="-8" width="16" rx="2" y="' + (k === 'd1' ? 18 : 26) + '" height="' + (k === 'd1' ? 60 : 44) + '"/>'; }).join('') + '</g></svg>'
      + sonuc('color', 'Direnç')
      + '<div class="pt-segs pt-seg" style="--n:2;--i:0"><i aria-hidden="true"></i><button type="button" class="pt-seg-btn is-active" aria-pressed="true" data-pt-bandmode="4">4 bant</button><button type="button" class="pt-seg-btn" aria-pressed="false" data-pt-bandmode="5">5 bant</button></div>'
      + '<div class="pt-bantsec" role="group" aria-label="Bant seç">' + ['d1','d2','d3','mult','tol'].map(function (k) { return '<button type="button" class="pt-bs" data-pt-bs="' + k + '"><i></i><small>' + BANT_ADI[k] + '</small></button>'; }).join('') + '</div>'
      + '<div class="pt-palet" role="group" aria-label="Renk seç" data-pt-palet></div></section>'

      + '<section class="pt-panel" data-pt-panel="smd" aria-label="SMD direnç kodu" inert>'
      + '<svg class="pt-viz" viewBox="0 0 320 96" aria-hidden="true"><rect class="pt-pad" x="70" y="14" width="180" height="68" rx="6"/><rect class="pt-cip" x="94" y="14" width="132" height="68"/><text class="pt-kod" x="160" y="61" data-pt-kod></text></svg>'
      + sonuc('smd', 'Direnç', [['bicim', 'Kod türü'], ['hesap', 'Hesap']])
      + '<label class="pt-field"><span class="pt-label">Direncin üstündeki kod</span><input class="pt-input pt-kodgir" type="text" value="103" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" data-pt-smd-input></label>'
      + '<div class="pt-chips" role="group" aria-label="Örnek kodlar">' + ['103','4701','4R7','0R22','01C'].map(function (k) { return '<button type="button" class="pt-chip" data-pt-smd-preset="' + k + '">' + k + '</button>'; }).join('') + '</div></section>'

      + '<section class="pt-panel" data-pt-panel="led" aria-label="LED seri direnci" inert>'
      + '<svg class="pt-viz" viewBox="0 0 320 96" aria-hidden="true"><path class="pt-tel" d="M40 40V18h240v22M40 56v22h240V56"/><path class="pt-tel" d="M26 40h28M32 56h16"/>' + direncSVG(116, 7, 84, 22) + '<circle class="pt-isik" cx="280" cy="48" r="30" data-pt-isik/><path class="pt-led" d="M266 38h28l-14 20z" data-pt-ledr/><path class="pt-tel" d="M266 59h28"/><text x="62" y="53" data-pt-t="vs"></text><text x="158" y="50" text-anchor="middle" data-pt-t="r"></text><text x="240" y="70" text-anchor="end" data-pt-t="i"></text></svg>'
      + sonuc('led', 'Takman gereken direnç', [['akim', 'Gerçek akım'], ['guc', 'Direnç gücü'], ['watt', 'Kılıf']])
      + '<div class="pt-chips" role="group" aria-label="LED rengi"><button type="button" class="pt-chip" data-pt-led-vf="2">Kırmızı</button><button type="button" class="pt-chip" data-pt-led-vf="2.2">Yeşil</button><button type="button" class="pt-chip" data-pt-led-vf="3.2">Mavi, beyaz</button></div>'
      + satir('vs', 'Kaynak gerilimi', 'V', 5, 3, 24, 0.1) + satir('vf', 'LED gerilimi (Vf)', 'V', 2, 1.6, 3.6, 0.05) + satir('if', 'LED akımı', 'mA', 15, 1, 30, 0.1) + '</section>'

      + '<section class="pt-panel" data-pt-panel="divider" aria-label="Gerilim bölücü" inert>'
      + '<svg class="pt-viz" viewBox="0 0 320 120" aria-hidden="true"><path class="pt-tel" d="M80 6v108M66 114h28M80 60h70"/>' + direncSVG(69, 16, 22, 34) + direncSVG(69, 70, 22, 34) + '<circle class="pt-dug" cx="80" cy="60" r="4"/><text x="60" y="38" text-anchor="end" data-pt-t="r1"></text><text x="60" y="92" text-anchor="end" data-pt-t="r2"></text><rect class="pt-depo" x="180" y="8" width="26" height="104" rx="8"/><rect class="pt-su" x="180" y="8" width="26" height="104" rx="8" data-pt-su/><text x="216" y="20" data-pt-t="vin"></text><text class="pt-vurgu" x="216" y="64" data-pt-t="vout"></text></svg>'
      + sonuc('divider', 'Çıkış gerilimi', [['akim', 'Akım'], ['guc', 'Güç'], ['rth', 'Çıkış direnci']])
      + '<div class="pt-segs pt-seg" style="--n:2;--i:0"><i aria-hidden="true"></i><button type="button" class="pt-seg-btn is-active" aria-pressed="true" data-pt-divmode="forward">Gerilimi bul</button><button type="button" class="pt-seg-btn" aria-pressed="false" data-pt-divmode="design">Direnç öner</button></div>'
      + satir('vin', 'Giriş (Vin)', 'V', 12, 1, 48, 0.1)
      + '<div class="pt-yigin"><div class="pt-grup" data-pt-grup="forward">' + satir('r1', 'R1', 'kΩ', 10, 0, 1, 1, 1) + satir('r2', 'R2', 'kΩ', 3.3, 0, 1, 1, 1) + '</div><div class="pt-grup" data-pt-grup="design" inert>' + satir('vout', 'İstenen çıkış', 'V', 3.3, 0.5, 24, 0.05) + '</div></div></section>'

      + '<section class="pt-panel" data-pt-panel="rc" aria-label="RC alçak geçiren filtre" inert>'
      + '<svg class="pt-viz" viewBox="0 0 320 120" aria-hidden="true"><path class="pt-izgara" d="M0 14h320M0 41h320M0 68h320M0 95h320M80 6v92M160 6v92M240 6v92"/><path class="pt-egri" data-pt-egri/><path class="pt-fc" data-pt-fcc/><circle class="pt-fcn" r="5" data-pt-fcn/><text x="80" y="114" text-anchor="middle">10 Hz</text><text x="160" y="114" text-anchor="middle">1 kHz</text><text x="240" y="114" text-anchor="middle">100 kHz</text></svg>'
      + sonuc('rc', 'Kesim frekansı (fc)', [['tau', 'Zaman sabiti τ'], ['tau5', 'Tam dolma 5τ']])
      + satir('rk', 'Direnç R', 'kΩ', 10, 0, 1, 1, 1) + satir('cnf', 'Kondansatör C', 'nF', 100, 0, 1, 1, 1) + '</section>'
      + '</div></div>';
  }

  // Kaydırıcının gezdiği E24 değerleri, satırın kendi biriminde
  var HAVUZ = { r1: buildE24Pool(-1, 2), r2: buildE24Pool(-1, 2), rk: buildE24Pool(-1, 2), cnf: buildE24Pool(0, 3) };
  function yakin(p, v) { var b = 0; for (var i = 1; i < p.length; i++) if (Math.abs(Math.log(p[i] / v)) < Math.abs(Math.log(p[b] / v))) b = i; return b; }

  function bindTools(container, opts) {
    if (!container) return;
    var rootEl = container.querySelector('[data-pt-root]') || container, buzz = (opts && opts.buzz) || function () {};
    var bandMode = 4, divMode = 'forward', bant = { d1: 'sari', d2: 'mor', d3: 'siyah', mult: 'kirmizi', tol: 'altin' }, sec = 'd1', deger = {};

    function qs(sel) { return rootEl.querySelector(sel); }
    function qsa(sel) { return Array.prototype.slice.call(rootEl.querySelectorAll(sel)); }
    function yaz(el, t) { if (el && el.textContent !== t) el.textContent = t; }
    function t(ad, v) { yaz(qs('[data-pt-t="' + ad + '"]'), v); }
    /* Sonuç kutusu: yalnız metin değişir. res.ok değilse değerler "—", açıklama satırında hata. */
    function cikti(ad, ok, d) {
      var o = qs('[data-pt-out="' + ad + '"]');
      Array.prototype.forEach.call(o.querySelectorAll('[data-pt-c]'), function (e) {
        var k = e.getAttribute('data-pt-c'); if (k === 'ad') { if (d.ad) yaz(e, d.ad); return; }
        yaz(e, k === 'not' ? d.not : ok ? d[k] : '—');
      });
      o.classList.toggle('hata', !ok);
    }
    function sirali() { return bandMode === 5 ? ['d1','d2','d3','mult','tol'] : ['d1','d2','mult','tol']; }

    function updateColor() {
      var ks = sirali(), X = bandMode === 5 ? { d1: 62, d2: 106, d3: 142, mult: 178, tol: 224 } : { d1: 62, d2: 112, d3: 136, mult: 160, tol: 220 };
      ks.concat(bandMode === 5 ? [] : ['d3']).forEach(function (k) {
        var r = qs('[data-pt-bant="' + k + '"]'), var_ = ks.indexOf(k) >= 0, b = qs('[data-pt-bs="' + k + '"]');
        r.style.transform = 'translateX(' + X[k] + 'px)'; r.style.fill = COLOR_TABLE[bant[k]].hex; r.style.opacity = var_ ? 1 : 0;
        b.hidden = !var_; b.firstChild.style.background = COLOR_TABLE[bant[k]].hex; b.setAttribute('aria-pressed', k === sec); b.setAttribute('aria-label', BANT_ADI[k] + ': ' + COLOR_TABLE[bant[k]].name);
      });
      qs('.pt-bantsec').style.setProperty('--n', ks.length);
      var res = decodeColorBands(ks.map(function (k) { return bant[k]; })), p = res.tolerancePct / 100;
      cikti('color', res.ok, { ana: tr(res.formatted) + ' ±%' + tr(res.tolerancePct), not: res.ok ? (res.ohm ? 'Sağlam direnç ' + tr(formatUnit(res.ohm * (1 - p), 'Ω')) + ' ile ' + tr(formatUnit(res.ohm * (1 + p), 'Ω')) + ' arasında ölçülür.' : 'Rakamların hepsi sıfır: böyle bir direnç yoktur.') : res.error });
    }
    function palet() {
      qs('[data-pt-palet]').style.setProperty('--s', PALET[sec].length / 2); // hep iki dolu sıra
      qs('[data-pt-palet]').innerHTML = PALET[sec].map(function (k) {
        var c = COLOR_TABLE[k], y = sec === 'mult' ? MULT_ADI[k] : sec === 'tol' ? '±' + tr(c.tol) : c.digit;
        return '<button type="button" class="pt-renk" data-pt-renk="' + k + '" aria-pressed="' + (bant[sec] === k) + '" aria-label="' + c.name + ' ' + y + '" style="background:' + c.hex + ';color:' + (KOYU_YAZI[k] ? '#111' : '#fff') + '">' + y + '</button>';
      }).join('');
    }
    function bantSec(k) { sec = k; palet(); updateColor(); }

    var SMD_NOT = { jumper: ['Köprü', '0 Ω', 'Tel yerine kullanılır, akımı doğrudan geçirir.'], 'R-notasyonu': ['Harfli', '', 'Harf, virgülün yerini gösterir. R ohm, K kiloohm, M megaohm.'], '3-haneli': ['3 haneli', '', 'Son rakam, sona eklenecek sıfır sayısıdır.'], '4-haneli': ['4 haneli', '', 'İlk üç rakam değer, son rakam sıfır sayısıdır.'], 'EIA-96': ['EIA-96, %1', '', 'İlk iki rakam tablodaki sıra, harf çarpandır.'] };
    function updateSMD() {
      var res = decodeSMD(qs('[data-pt-smd-input]').value), n = SMD_NOT[res.type] || [], c = res.code || '';
      var h = res.type === '3-haneli' || res.type === '4-haneli' ? Number(c.slice(0, -1)) + ' × ' + tr(Math.pow(10, +c.slice(-1))) : res.type === 'EIA-96' ? EIA96_VALUES[+c.slice(0, 2) - 1] + ' × ' + tr(EIA96_MULT[c[2]]) : res.type === 'R-notasyonu' ? tr(res.formatted) : n[1];
      yaz(qs('[data-pt-kod]'), qs('[data-pt-smd-input]').value.trim().toUpperCase());
      cikti('smd', res.ok, { ana: tr(res.formatted), bicim: n[0], hesap: h, not: res.ok ? n[2] : res.error });
      qsa('[data-pt-smd-preset]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-pt-smd-preset') === c); });
    }

    function updateLed() {
      var res = calcLedResistor(deger.vs, deger.vf, deger['if']), renk = deger.vf < 2.1 ? '#ff4d3a' : deger.vf < 2.7 ? '#3ddc6f' : '#5aa9ff';
      var is = qs('[data-pt-isik]'), l = qs('[data-pt-ledr]'); is.style.fill = l.style.fill = renk; is.style.opacity = res.ok ? Math.min(0.55, 0.08 + res.actualIfMa / 50).toFixed(2) : 0;
      t('vs', kisa(deger.vs) + ' V'); t('r', res.ok ? tr(res.rE24Formatted) : '—'); t('i', res.ok ? kisa(res.actualIfMa, 1) + ' mA' : '');
      cikti('led', res.ok, { ana: tr(res.rE24Formatted), akim: kisa(res.actualIfMa, 1) + ' mA', guc: kisa(res.powerMw, 0) + ' mW', watt: res.recommendedWatt, not: res.ok ? 'Tam hesap ' + tr(res.rExactFormatted) + '. Satılan bir üst değer seçilir, akım hedefi aşmaz.' : res.error });
      qsa('[data-pt-led-vf]').forEach(function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-pt-led-vf') === deger.vf); });
    }

    function updateDiv() {
      var ileri = divMode === 'forward', res = ileri ? calcVoltageDivider(deger.vin, null, deger.r1 * 1000, deger.r2 * 1000) : calcVoltageDivider(deger.vin, deger.vout, null, null);
      var v = res.ok ? (ileri ? res.vout : res.actualVout) : 0, k = res.ok ? v / deger.vin : 0;
      qs('[data-pt-su]').style.transform = 'scaleY(' + k.toFixed(4) + ')';
      t('vin', 'Vin ' + kisa(deger.vin) + ' V'); t('vout', 'Vout ' + (res.ok ? kisa(v) : '—') + ' V'); t('r1', res.ok ? tr(res.r1Formatted) : 'R1'); t('r2', res.ok ? tr(res.r2Formatted) : 'R2');
      cikti('divider', res.ok, { ad: ileri ? 'Çıkış gerilimi' : 'Önerilen R1 ve R2', ana: ileri ? kisa(v) + ' V' : tr(res.r1Formatted) + ' ve ' + tr(res.r2Formatted), akim: kisa(res.currentMa) + ' mA', guc: mw(deger.vin * res.currentMa), rth: tr(res.rTheveninFormatted), not: !res.ok ? res.error : ileri ? 'Çıkışa bağlanan yük R2’ye paralel girer, gerilimi düşürür.' : 'Bu çift ' + kisa(v, 3) + ' V verir, sapma %' + kisa(Math.abs(res.errorPct)) + '.' });
    }

    function updateRC() {
      var res = calcRC(deger.rk * 1000, deger.cnf * 1e-9), fc = res.fc;
      // Yatay eksen 0,1 Hz ile 10 MHz arası sabit: eğri R ve C ile gerçekten kayar. Dikey: 0 ile -60 dB.
      if (res.ok) {
        var X = function (f) { return (Math.log10(f) + 1) * 40; }, Y = function (f) { return 14 + 10 * Math.log10(1 + (f / fc) * (f / fc)) * 1.35; }, d = '';
        for (var x = 0; x <= 320; x += 4) d += (x ? 'L' : 'M') + x + ' ' + Math.min(98, Y(Math.pow(10, x / 40 - 1))).toFixed(1);
        var xc = Math.max(0, Math.min(320, X(fc))).toFixed(1);
        qs('[data-pt-egri]').setAttribute('d', d); qs('[data-pt-fcc]').setAttribute('d', 'M' + xc + ' 6V98'); qs('[data-pt-fcn]').setAttribute('transform', 'translate(' + xc + ' ' + Y(fc).toFixed(1) + ')');
      }
      cikti('rc', res.ok, { ana: tr(res.fcFormatted), tau: tr(res.tauFormatted), tau5: tr(res.tau5Formatted), not: res.ok ? 'fc’nin altı geçer. Üstünde her 10 katta 20 dB zayıflar.' : res.error });
    }

    var GUNCEL = { vs: updateLed, vf: updateLed, 'if': updateLed, vin: updateDiv, vout: updateDiv, r1: updateDiv, r2: updateDiv, rk: updateRC, cnf: updateRC };
    qsa('[data-pt-row]').forEach(function (row) {
      var k = row.getAttribute('data-pt-row'), n = row.querySelector('[data-pt-n]'), r = row.querySelector('[data-pt-r]'), h = row.hasAttribute('data-pt-e24') && HAVUZ[k];
      if (h) r.max = h.length - 1;
      function kaydir() { if (deger[k] > 0) r.value = h ? yakin(h, deger[k]) : deger[k]; r.setAttribute('aria-valuetext', n.value + ' ' + row.querySelector('i').textContent); dolgu(r); }
      row.ayarla = function (v) { deger[k] = v; n.value = tr(v); kaydir(); };
      n.addEventListener('input', function () { deger[k] = sayi(n.value); kaydir(); GUNCEL[k](); });
      r.addEventListener('input', function () { deger[k] = h ? h[+r.value] : Number((+r.value).toFixed(2)); n.value = tr(deger[k]); r.setAttribute('aria-valuetext', n.value + ' ' + row.querySelector('i').textContent); dolgu(r); GUNCEL[k](); });
      deger[k] = sayi(n.value); kaydir();
    });

    sekmele(rootEl, 'data-pt-tab', function (ad) { buzz('select'); qsa('[data-pt-panel]').forEach(function (p) { goster(p, p.getAttribute('data-pt-panel') === ad); }); });
    function ikili(attr, fn) { // iki seçenekli hap
      qsa('[' + attr + ']').forEach(function (b, i, hep) {
        b.addEventListener('click', function () { hep.forEach(function (x) { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', x === b); }); b.parentNode.style.setProperty('--i', i); buzz('select'); fn(b.getAttribute(attr)); });
      });
    }
    ikili('data-pt-bandmode', function (v) { bandMode = +v; if (bandMode === 4 && sec === 'd3') sec = 'mult'; palet(); updateColor(); });
    ikili('data-pt-divmode', function (v) { divMode = v; qsa('[data-pt-grup]').forEach(function (g) { g.inert = g.getAttribute('data-pt-grup') !== v; }); updateDiv(); });
    qsa('[data-pt-bs]').forEach(function (b) { b.addEventListener('click', function () { bantSec(b.getAttribute('data-pt-bs')); }); });
    qsa('[data-pt-bant]').forEach(function (b) { b.addEventListener('click', function () { bantSec(b.getAttribute('data-pt-bant')); }); });
    // Renk seçilince sıradaki banda geçilir: direnci soldan sağa okur gibi girilir. Palet yerinde kalır, odak kaybolmaz.
    qs('[data-pt-palet]').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pt-renk]'); if (!b) return;
      var ks = sirali(), i = ks.indexOf(sec); bant[sec] = b.getAttribute('data-pt-renk'); buzz('select');
      if (i < ks.length - 1) { sec = ks[i + 1]; palet(); if (!e.detail) qs('[data-pt-renk][aria-pressed="true"]').focus(); } else qsa('[data-pt-renk]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      updateColor();
    });
    qs('[data-pt-smd-input]').addEventListener('input', updateSMD);
    qsa('[data-pt-smd-preset]').forEach(function (b) { b.addEventListener('click', function () { qs('[data-pt-smd-input]').value = b.getAttribute('data-pt-smd-preset'); buzz('select'); updateSMD(); }); });
    qsa('[data-pt-led-vf]').forEach(function (b) { b.addEventListener('click', function () { qs('[data-pt-row="vf"]').ayarla(+b.getAttribute('data-pt-led-vf')); buzz('select'); updateLed(); }); });

    palet(); updateColor(); updateSMD(); updateLed(); updateDiv(); updateRC();
  }

  return {
    E24: E24,
    COLOR_TABLE: COLOR_TABLE,
    formatUnit: formatUnit,
    nearestE24: nearestE24,
    decodeColorBands: decodeColorBands,
    decodeSMD: decodeSMD,
    calcLedResistor: calcLedResistor,
    calcVoltageDivider: calcVoltageDivider,
    calcRC: calcRC,
    sekmele: sekmele, goster: goster, dolgu: dolgu, // js/scope-sim.js de kullanır
    renderToolsHTML: renderToolsHTML,
    bindTools: bindTools
  };
}));
