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

  function buildSelectOptions(keys, sel) {
    return keys.map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + COLOR_TABLE[k].name + '</option>'; }).join('');
  }

  function renderToolsHTML() {
    var digitKeys = ['siyah','kahverengi','kirmizi','turuncu','sari','yesil','mavi','mor','gri','beyaz'];
    var multKeys = digitKeys.concat(['altin','gumus']);
    var tolKeys = ['kahverengi','kirmizi','yesil','mavi','mor','gri','altin','gumus','yok'];
    return [
      '<div class="pt-root" data-pt-root>',
      '<div class="pt-tabs" role="tablist">',
      '<button type="button" class="pt-tab is-active" data-pt-tab="color" role="tab" aria-selected="true">Renk Kodu</button>',
      '<button type="button" class="pt-tab" data-pt-tab="smd" role="tab" aria-selected="false">SMD Kod</button>',
      '<button type="button" class="pt-tab" data-pt-tab="led" role="tab" aria-selected="false">LED Direnç</button>',
      '<button type="button" class="pt-tab" data-pt-tab="divider" role="tab" aria-selected="false">Bölücü</button>',
      '<button type="button" class="pt-tab" data-pt-tab="rc" role="tab" aria-selected="false">RC Filtre</button>',
      '</div>',
      '<section class="pt-panel is-active" data-pt-panel="color">',
      '  <div class="pt-seg"><button type="button" class="pt-seg-btn is-active" data-pt-bandmode="4">4 Bant</button><button type="button" class="pt-seg-btn" data-pt-bandmode="5">5 Bant</button></div>',
      '  <div class="pt-resistor-vis"><span class="pt-resistor-lead"></span><div class="pt-resistor-body" data-pt-resistor-vis></div><span class="pt-resistor-lead"></span></div>',
      '  <div class="pt-row">',
      '    <label class="pt-field"><span class="pt-label">1. Bant</span><select class="pt-select" data-pt-b="0">' + buildSelectOptions(digitKeys, 'sari') + '</select></label>',
      '    <label class="pt-field"><span class="pt-label">2. Bant</span><select class="pt-select" data-pt-b="1">' + buildSelectOptions(digitKeys, 'mor') + '</select></label>',
      '    <label class="pt-field pt-hidden" data-pt-b3-wrap><span class="pt-label">3. Bant</span><select class="pt-select" data-pt-b="2">' + buildSelectOptions(digitKeys, 'siyah') + '</select></label>',
      '    <label class="pt-field"><span class="pt-label">Çarpan</span><select class="pt-select" data-pt-b="mult">' + buildSelectOptions(multKeys, 'kirmizi') + '</select></label>',
      '    <label class="pt-field"><span class="pt-label">Tolerans</span><select class="pt-select" data-pt-b="tol">' + buildSelectOptions(tolKeys, 'altin') + '</select></label>',
      '  </div>',
      '  <div class="pt-out" data-pt-out="color"></div>',
      '</section>',
      '<section class="pt-panel" data-pt-panel="smd">',
      '  <label class="pt-field" style="margin-bottom:10px"><span class="pt-label">SMD Kodu (103, 4701, 4R7, 01C)</span><input class="pt-input" type="text" value="103" data-pt-smd-input></label>',
      '  <div class="pt-chips"><button type="button" class="pt-chip" data-pt-smd-preset="103">103</button><button type="button" class="pt-chip" data-pt-smd-preset="4701">4701</button><button type="button" class="pt-chip" data-pt-smd-preset="4R7">4R7</button><button type="button" class="pt-chip" data-pt-smd-preset="0R22">0R22</button><button type="button" class="pt-chip" data-pt-smd-preset="01C">01C</button></div>',
      '  <div class="pt-out" data-pt-out="smd"></div>',
      '</section>',
      '<section class="pt-panel" data-pt-panel="led">',
      '  <div class="pt-chips"><button type="button" class="pt-chip" data-pt-led-vf="2.0">Kırmızı (2V)</button><button type="button" class="pt-chip" data-pt-led-vf="2.2">Yeşil (2.2V)</button><button type="button" class="pt-chip" data-pt-led-vf="3.2">Mavi/Beyaz (3.2V)</button></div>',
      '  <div class="pt-row"><label class="pt-field"><span class="pt-label">Kaynak Vs (V)</span><input class="pt-input" type="number" step="any" value="5" data-pt-led="vs"></label><label class="pt-field"><span class="pt-label">LED Vf (V)</span><input class="pt-input" type="number" step="any" value="2.0" data-pt-led="vf"></label><label class="pt-field"><span class="pt-label">Akım If (mA)</span><input class="pt-input" type="number" step="any" value="15" data-pt-led="if"></label></div>',
      '  <div class="pt-out" data-pt-out="led"></div>',
      '</section>',
      '<section class="pt-panel" data-pt-panel="divider">',
      '  <div class="pt-seg"><button type="button" class="pt-seg-btn is-active" data-pt-divmode="forward">Vout Hesapla</button><button type="button" class="pt-seg-btn" data-pt-divmode="design">E24 Çift Öner</button></div>',
      '  <div class="pt-row"><label class="pt-field"><span class="pt-label">Vin (V)</span><input class="pt-input" type="number" step="any" value="12" data-pt-div="vin"></label><label class="pt-field pt-hidden" data-pt-div-vout-wrap><span class="pt-label">Hedef Vout (V)</span><input class="pt-input" type="number" step="any" value="3.3" data-pt-div="vout"></label><label class="pt-field" data-pt-div-r1-wrap><span class="pt-label">R1 (Ω)</span><input class="pt-input" type="number" step="any" value="10000" data-pt-div="r1"></label><label class="pt-field" data-pt-div-r2-wrap><span class="pt-label">R2 (Ω)</span><input class="pt-input" type="number" step="any" value="3300" data-pt-div="r2"></label></div>',
      '  <div class="pt-out" data-pt-out="divider"></div>',
      '</section>',
      '<section class="pt-panel" data-pt-panel="rc">',
      '  <div class="pt-row"><label class="pt-field"><span class="pt-label">Direnç R (kΩ)</span><input class="pt-input" type="number" step="any" value="10" data-pt-rc="rk"></label><label class="pt-field"><span class="pt-label">Kapasitans C (µF)</span><input class="pt-input" type="number" step="any" value="0.1" data-pt-rc="cuf"></label></div>',
      '  <div class="pt-out" data-pt-out="rc"></div>',
      '</section>',
      '</div>'
    ].join('');
  }

  function bindTools(container) {
    if (!container) return;
    var rootEl = container.querySelector('[data-pt-root]') || container;
    var bandMode = 4, divMode = 'forward';

    function qs(sel) { return rootEl.querySelector(sel); }
    function qsa(sel) { return Array.prototype.slice.call(rootEl.querySelectorAll(sel)); }

    function updateColor() {
      var b0 = qs('[data-pt-b="0"]').value, b1 = qs('[data-pt-b="1"]').value, b2 = qs('[data-pt-b="2"]').value;
      var mult = qs('[data-pt-b="mult"]').value, tol = qs('[data-pt-b="tol"]').value;
      var bands = bandMode === 5 ? [b0, b1, b2, mult, tol] : [b0, b1, mult, tol];
      var vis = qs('[data-pt-resistor-vis]');
      if (vis) vis.innerHTML = bands.map(function (k) { return '<span class="pt-band" style="background:' + COLOR_TABLE[k].hex + '"></span>'; }).join('');
      var res = decodeColorBands(bands);
      qs('[data-pt-out="color"]').innerHTML = res.ok
        ? '<div class="pt-out-main">' + res.summary + '</div><div class="pt-out-sub">Tam değer: ' + res.ohm + ' Ω · ' + res.bandsCount + ' bant</div>'
        : '<div class="pt-err">' + res.error + '</div>';
    }

    function updateSMD() {
      var val = qs('[data-pt-smd-input]').value;
      var res = decodeSMD(val);
      qs('[data-pt-out="smd"]').innerHTML = res.ok
        ? '<div class="pt-out-main">' + res.formatted + '</div><div class="pt-out-sub">Biçim: ' + res.type + ' · Tam değer: ' + res.ohm + ' Ω</div>'
        : '<div class="pt-err">' + res.error.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</div>'; // hata, yazılan kodu geri basar
    }

    function updateLed() {
      var res = calcLedResistor(qs('[data-pt-led="vs"]').value, qs('[data-pt-led="vf"]').value, qs('[data-pt-led="if"]').value);
      qs('[data-pt-out="led"]').innerHTML = res.ok
        ? '<div class="pt-out-main">Standart E24: ' + res.rE24Formatted + '</div><div class="pt-out-sub">Hesaplanan: ' + res.rExactFormatted + ' · Gerçek akım: ' + res.actualIfMa + ' mA · Direnç gücü: ' + res.powerMw + ' mW (Önerilen: ' + res.recommendedWatt + ')</div>'
        : '<div class="pt-err">' + res.error + '</div>';
    }

    function updateDiv() {
      var vin = qs('[data-pt-div="vin"]').value;
      var res = divMode === 'forward'
        ? calcVoltageDivider(vin, null, qs('[data-pt-div="r1"]').value, qs('[data-pt-div="r2"]').value)
        : calcVoltageDivider(vin, qs('[data-pt-div="vout"]').value, null, null);
      if (!res.ok) { qs('[data-pt-out="divider"]').innerHTML = '<div class="pt-err">' + res.error + '</div>'; return; }
      qs('[data-pt-out="divider"]').innerHTML = res.mode === 'forward'
        ? '<div class="pt-out-main">Vout = ' + res.vout + ' V</div><div class="pt-out-sub">Akım: ' + res.currentMa + ' mA · Rth: ' + res.rTheveninFormatted + ' · Güç: ' + res.powerMw + ' mW</div>'
        : '<div class="pt-out-main">R1: ' + res.r1Formatted + ' · R2: ' + res.r2Formatted + '</div><div class="pt-out-sub">Gerçek Vout: ' + res.actualVout + ' V (Hata: ' + res.errorPct + '%) · Rth: ' + res.rTheveninFormatted + '</div>';
    }

    function updateRC() {
      var rk = Number(qs('[data-pt-rc="rk"]').value) * 1000;
      var cf = Number(qs('[data-pt-rc="cuf"]').value) * 1e-6;
      var res = calcRC(rk, cf);
      qs('[data-pt-out="rc"]').innerHTML = res.ok
        ? '<div class="pt-out-main">fc = ' + res.fcFormatted + '</div><div class="pt-out-sub">Zaman sabiti τ: ' + res.tauFormatted + ' · Tam dolma (5τ): ' + res.tau5Formatted + '</div>'
        : '<div class="pt-err">' + res.error + '</div>';
    }

    qsa('[data-pt-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = btn.getAttribute('data-pt-tab');
        qsa('[data-pt-tab]').forEach(function (b) { var on = b === btn; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); });
        qsa('[data-pt-panel]').forEach(function (p) { p.classList.toggle('is-active', p.getAttribute('data-pt-panel') === t); });
      });
    });

    qsa('[data-pt-bandmode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        bandMode = Number(btn.getAttribute('data-pt-bandmode'));
        qsa('[data-pt-bandmode]').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        qs('[data-pt-b3-wrap]').classList.toggle('pt-hidden', bandMode !== 5);
        updateColor();
      });
    });

    qsa('[data-pt-b]').forEach(function (s) { s.addEventListener('change', updateColor); });
    qs('[data-pt-smd-input]').addEventListener('input', updateSMD);
    qsa('[data-pt-smd-preset]').forEach(function (b) { b.addEventListener('click', function () { qs('[data-pt-smd-input]').value = b.getAttribute('data-pt-smd-preset'); updateSMD(); }); });
    qsa('[data-pt-led]').forEach(function (i) { i.addEventListener('input', updateLed); });
    qsa('[data-pt-led-vf]').forEach(function (b) { b.addEventListener('click', function () { qs('[data-pt-led="vf"]').value = b.getAttribute('data-pt-led-vf'); updateLed(); }); });
    qsa('[data-pt-divmode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        divMode = btn.getAttribute('data-pt-divmode');
        qsa('[data-pt-divmode]').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        qs('[data-pt-div-vout-wrap]').classList.toggle('pt-hidden', divMode !== 'design');
        qs('[data-pt-div-r1-wrap]').classList.toggle('pt-hidden', divMode === 'design');
        qs('[data-pt-div-r2-wrap]').classList.toggle('pt-hidden', divMode === 'design');
        updateDiv();
      });
    });
    qsa('[data-pt-div]').forEach(function (i) { i.addEventListener('input', updateDiv); });
    qsa('[data-pt-rc]').forEach(function (i) { i.addEventListener('input', updateRC); });

    updateColor(); updateSMD(); updateLed(); updateDiv(); updateRC();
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
    renderToolsHTML: renderToolsHTML,
    bindTools: bindTools
  };
}));
