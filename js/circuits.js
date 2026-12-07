(function (root) {
  'use strict';

  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
  var SUB = /(\p{L})_([\p{L}\d]+)/gu;
  var tx = function (s) { return esc(s).replace(SUB, '$1<sub>$2</sub>'); };
  var fmt = function (n) { return Number(n).toLocaleString('tr-TR', { maximumSignificantDigits: 4 }); };
  var line24 = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };

// Devre elemanı: [tip, x1, y1, x2, y2, etiket, kimlik]. Etikette "|" sonrası ölçü değeridir.
// Tip sonundaki "-" elemanı ters çevirir.

const put = (el, x1, y1, x2, y2) => {
  const [type, name, value = '', meas = '', side] = el;
  return [type, x1, y1, x2, y2, name + (value ? '\n' + value : '') + (meas ? '|' + meas : ''), name, side];
};

// Seri çevrim: kaynak solda, son eleman sağda, kalanlar üstte.
function loop(v, els) {
  const top = els.slice(0, -1), last = els[els.length - 1], step = 240 / (top.length || 1);
  return [
    ['V', 40, 180, 40, 40, v, 'Kaynak'],
    ...(top.length ? top.map((e, i) => put(e, 40 + i * step, 40, 40 + (i + 1) * step, 40)) : [['W', 40, 40, 280, 40]]),
    put(last, 280, 40, 280, 180),
    ['W', 280, 180, 40, 180]
  ];
}

// Paralel kollar: her kol yukarıdan aşağı 1 veya 2 eleman.
function par(v, branches) {
  const gap = branches.length > 2 ? 80 : 110, xs = branches.map((_, i) => 40 + gap * (i + 1));
  const end = xs[xs.length - 1];
  return [
    ['V', 40, 180, 40, 40, v, 'Kaynak'],
    ['W', 40, 40, end, 40], ['W', 40, 180, end, 180],
    ...branches.flatMap((b, i) => b.map((e, j) => put(e, xs[i], 40 + j * 140 / b.length, xs[i], 40 + (j + 1) * 140 / b.length))),
    ...xs.slice(0, -1).flatMap(x => [['N', x, 40], ['N', x, 180]])
  ];
}

const KARMA = [
  ['V', 40, 180, 40, 40, '10 V'], ['R', 40, 40, 160, 40, 'R1\n1 kΩ'], ['R', 160, 40, 160, 180, 'R2\n2 kΩ'],
  ['W', 160, 40, 250, 40], ['R', 250, 40, 250, 180, 'R3\n2 kΩ'], ['W', 40, 180, 250, 180], ['N', 160, 40], ['N', 160, 180]
];
const THEVENIN = [
  ['V', 40, 180, 40, 40, '12 V'], ['R', 40, 40, 190, 40, 'R1\n6 kΩ'], ['R', 190, 40, 190, 180, 'R2\n3 kΩ'],
  ['W', 190, 40, 285, 40], ['W', 40, 180, 285, 180], ['N', 190, 40], ['N', 190, 180], ['N', 285, 40], ['N', 285, 180],
  ['T', 296, 45, 0, 0, 'a'], ['T', 296, 185, 0, 0, 'b']
];
const ZENER = [
  ['V', 40, 180, 40, 40, '12 V'], ['R', 40, 40, 165, 40, 'R_S\n330 Ω'], ['Z', 165, 180, 165, 40, 'V_Z\n5,1 V'],
  ['W', 165, 40, 270, 40], ['R', 270, 40, 270, 180, 'R_L\n1 kΩ'], ['W', 40, 180, 270, 180], ['N', 165, 40], ['N', 165, 180]
];
// vbb verilirse R_B ayrı bir kaynaktan beslenir (simülasyonun modeli V_BB = 5 V).
const bjtFixed = (rb, rc, load = 'R', vbb) => [
  ...(vbb ? [['P', 60, 24, 0, 0, vbb, '', 't'], ['P', 190, 24, 0, 0, '+12 V', '', 't']] : [['W', 60, 24, 190, 24], ['T', 100, 16, 0, 0, '+12 V']]), ['R', 60, 24, 60, 120, 'R_B\n' + rb], ['W', 60, 120, 150, 120],
  [load, 190, 24, 190, 92, 'R_C\n' + rc], ['Q', 150, 120], ['W', 190, 148, 190, 196], ['G', 190, 196]
];
const bjtDiv = (m = {}) => [
  ['W', 60, 24, 190, 24], ['T', 100, 16, 0, 0, '+12 V'],
  ['R', 60, 24, 60, 120, 'R1\n30 kΩ', 'R1'], ['R', 60, 120, 60, 216, 'R2\n10 kΩ', 'R2'], ['W', 60, 120, 150, 120], ['N', 60, 120],
  ['R', 190, 24, 190, 92, 'RC\n2,2 kΩ', 'RC'], ['Q', 150, 120], ['R', 190, 148, 190, 216, 'RE\n1 kΩ', 'RE'],
  ['W', 60, 216, 190, 216], ['G', 125, 216],
  ...(m.vc ? [['T', 224, 104, 0, 0, '|V_C = ' + m.vc], ['T', 224, 146, 0, 0, '|V_E = ' + m.ve], ['T', 84, 136, 0, 0, '|V_B = ' + m.vb]] : [])
];

// Elle akışlar (mA, V): çözücünün çözemediği devreler. Bkz. flowOf'un üstündeki biçim.
// Zener iletimde: I_S = 6,9 V / 330 Ω = 20,9 mA; yüke 5,1 mA, zenere 15,8 mA (katottan anoda).
const FL_ZENER = [{ p: [[40, 40], [165, 40]], v: [12, 5.1], i: 20.9 }, { p: [[165, 40], [165, 180]], v: [5.1, 0], i: 15.8 },
  { p: [[165, 40], [270, 40], [270, 180], [165, 180]], v: [5.1, 5.1, 0, 0], i: 5.1 }, { p: [[165, 180], [40, 180]], v: [0, 0], i: 20.9 }];
// RCTH, t = τ anı: v_C = 4 (1 − e⁻¹) = 2,53 V; R1'den 1,58 mA gelir, R2'ye 0,843, C'nin + levhasına 0,736 mA.
const FL_RCTH = [{ p: [[20, 40], [130, 40]], v: [12, 2.53], i: 1.58 }, { p: [[130, 40], [130, 190]], v: [2.53, 0], i: 0.843 },
  { p: [[130, 40], [230, 40], [230, 190], [130, 190]], v: [2.53, 2.53, 0, 0], i: 0.736 }, { p: [[130, 190], [20, 190]], v: [0, 0], i: 1.58 }];
// bjtFixed: baz ve kollektör akımı transistörün içinde birleşip emetörden toprağa iner.
const flFixed = (ib, ic, vc) => [{ p: [[100, 24], [60, 24], [60, 120], [150, 120], [164, 120], [164, 128]], v: [12, 12, 0.7, 0.7, 0.7, 0], i: ib },
  { p: [[100, 24], [190, 24], [190, 92], [164, 112], [164, 128]], v: [12, 12, vc, vc, 0], i: ic }, { p: [[164, 128], [190, 148], [190, 196]], v: [0, 0, 0], i: +(ib + ic).toFixed(3) }];
// bjtDiv, I_B ihmal: bölücüden 0,3 mA; I_C = I_E = 2,3 mA, V_E = 2,3 V, V_C = 12 − 2,3 × 2,2 = 6,94 V.
const FL_DIV = [{ p: [[100, 24], [60, 24], [60, 120], [60, 216], [125, 216]], v: [12, 12, 3, 0, 0], i: 0.3 },
  { p: [[100, 24], [190, 24], [190, 92], [164, 112], [164, 128], [190, 148], [190, 216], [125, 216]], v: [12, 12, 6.94, 6.94, 2.3, 2.3, 0, 0], i: 2.3 }];
// bjtDiv, β = 100 ile tam çözüm: I_B = 21,2 µA, I_C = 2,12 mA, I_E = 2,141 mA, V_B = 2,84 V, V_E = 2,14 V. vc: kollektör gerilimi.
const flDiv = vc => [{ p: [[100, 24], [60, 24], [60, 120]], v: [12, 12, 2.84], i: 0.3053 }, { p: [[60, 120], [60, 216], [125, 216]], v: [2.84, 0, 0], i: 0.2841 },
  { p: [[60, 120], [150, 120], [164, 120], [164, 128]], v: [2.84, 2.84, 2.84, 2.14], i: 0.0212 },
  { p: [[100, 24], [190, 24], [190, 92], [164, 112], [164, 128]], v: [12, 12, vc, vc, 2.14], i: 2.12 }, { p: [[164, 128], [190, 148], [190, 216], [125, 216]], v: [2.14, 2.14, 0, 0], i: 2.141 }];


const COLORS = ['siyah', 'kahverengi', 'kırmızı', 'turuncu', 'sarı', 'yeşil', 'mavi', 'mor', 'gri', 'beyaz'];

// İleri üniteler, eski ünitelerin zor dersleri ve zorluk düzeyleri. content.js'ten sonra yüklenir.
// Zorluk: 1 kolay, 2 orta, 3 zor. Bir dersin z'si o dersin bütün sorularına geçer.

const w = (...p) => { const r = []; for (let i = 0; i + 3 < p.length; i += 2) r.push(['W', p[i], p[i + 1], p[i + 2], p[i + 3]]); return r; };
const side = (e, s) => { const c = [...e]; c[4] = s; return c; };

// --- Op-amp şablonları ---
const opInv = (z1, zf, o = {}) => [['VB', 390, 180, -30],
  ['P', 40, 96, 0, 0, o.vi || 'V_i', '', 'l'], put(z1, 40, 96, 128, 96), ...w(128, 96, 160, 96), ['N', 128, 96], ...w(128, 96, 128, 40),
  put(zf, 128, 40, 238, 40), ...w(238, 40, 238, 112), ['O', 160, 112, 0], ...w(216, 112, 268, 112), ['N', 238, 112],
  ['P', 272, 112, 0, 0, o.vo || 'V_o', '', 'r'], ...w(160, 128, 146, 128, 146, 150), ['G', 146, 150]];
const opNon = (r1, rf, o = {}) => [['VB', 390, 236, -30],
  ['P', 40, 64, 0, 0, o.vi || 'V_i', '', 'l'], ...w(40, 64, 160, 64), ['O', 160, 80, o.flip ?? 1], ...w(160, 96, 124, 96, 124, 132), ['N', 124, 132],
  put(side(rf, 'b'), 124, 132, 238, 132), ...w(238, 132, 238, 80, 216, 80), ...w(238, 80, 268, 80), ['N', 238, 80],
  ['P', 272, 80, 0, 0, o.vo || 'V_o', '', 'r'], put(side(r1, 'l'), 124, 132, 124, 208), ['G', 124, 208]];
const opDiff = (r1, r2, v1, v2) => [['VB', 390, 290, -30],
  ['P', 40, 96, 0, 0, 'V_1\n' + v1, '', 'l'], put(['R', 'R1', r1], 40, 96, 122, 96), ...w(122, 96, 160, 96), ['N', 122, 96], ...w(122, 96, 122, 40),
  put(['R', 'R2', r2], 122, 40, 238, 40), ...w(238, 40, 238, 112), ['O', 160, 112, 0], ...w(216, 112, 268, 112), ['N', 238, 112], ['P', 272, 112, 0, 0, 'V_o', '', 'r'],
  ['P', 40, 180, 0, 0, 'V_2\n' + v2, '', 'l'], put(['R', 'R3', r1], 40, 180, 140, 180), ...w(140, 180, 140, 128, 160, 128), ['N', 140, 180],
  put(['R', 'R4', r2], 140, 180, 140, 256), ['G', 140, 256]];
const OPSUM = [['VB', 390, 206, -30],
  ['P', 40, 96, 0, 0, 'V_1\n1 V', '', 'l'], put(['R', 'R1', '10 kΩ'], 40, 96, 122, 96), ...w(122, 96, 160, 96), ['N', 122, 96], ...w(122, 96, 122, 40),
  put(['R', 'R_F', '20 kΩ'], 122, 40, 238, 40), ...w(238, 40, 238, 112), ['O', 160, 112, 0], ...w(216, 112, 268, 112), ['N', 238, 112], ['P', 272, 112, 0, 0, 'V_o', '', 'r'],
  ['P', 40, 176, 0, 0, 'V_2\n2 V', '', 'l'], put(['R', 'R2', '20 kΩ'], 40, 176, 122, 176), ...w(122, 176, 122, 96), ...w(160, 128, 146, 128, 146, 150), ['G', 146, 150]];
const INA = [['VB', 410, 312, -40],
  ['P', 20, 44, 0, 0, 'V_1', '', 'l'], ...w(20, 44, 70, 44), ['O', 70, 60, 1], ...w(126, 60, 140, 60), ['N', 140, 60],
  put(['R', 'R', '10 kΩ'], 140, 60, 140, 110), ['N', 140, 110], put(['R', 'R_G', '1 kΩ'], 140, 110, 140, 170), ['N', 140, 170], put(['R', 'R', '10 kΩ'], 140, 170, 140, 220),
  ...w(70, 76, 70, 110, 140, 110), ['O', 70, 220, 0], ...w(70, 204, 70, 170, 140, 170), ...w(126, 220, 140, 220), ['N', 140, 220],
  ['P', 20, 236, 0, 0, 'V_2', '', 'l'], ...w(20, 236, 70, 236),
  put(['R', '', '10 kΩ'], 140, 60, 222, 60), ['N', 222, 60], put(['R', '', '10 kΩ'], 222, 60, 300, 60), ...w(300, 60, 300, 140), ...w(222, 60, 222, 124, 235, 124),
  ['O', 235, 140, 0], ...w(291, 140, 322, 140), ['N', 300, 140], ['P', 326, 140, 0, 0, 'V_o', '', 'r'],
  put(['R', '', '10 kΩ', '', 'b'], 140, 220, 222, 220), ['N', 222, 220], ...w(222, 220, 222, 156, 235, 156), put(['R', '', '10 kΩ'], 222, 220, 222, 290), ['G', 222, 290]];

// --- Anahtarlama ve SMPS şablonları ---
const hbridge = (o = {}) => [['VB', 330, 262],
  ...w(84, 24, 236, 24), ['T', 160, 14, 0, 0, '+24 V'],
  ['NM', 50, 80, 0, 0, 'Q1', 'Q1'], ...w(84, 24, 84, 50), ...w(84, 110, 84, 150), ['NM', 50, 180, 0, 0, 'Q2', 'Q2'], ...w(84, 210, 84, 236),
  ['NM', 270, 80, 1, 0, 'Q3', 'Q3'], ...w(236, 24, 236, 50), ...w(236, 110, 236, 150), ['NM', 270, 180, 1, 0, 'Q4', 'Q4'], ...w(236, 210, 236, 236),
  ...w(84, 236, 236, 236), ['G', 160, 236], put(['M', 'Motor', o.m || ''], 84, 130, 236, 130), ['N', 84, 130], ['N', 236, 130],
  ['T', 70, 134, 0, 0, o.ra || 'A', '', 'l'], ['T', 250, 134, 0, 0, o.rb || 'B', '', 'r']];
const LOWSIDE = [['VB', 330, 240, -40],
  ['T', 180, 14, 0, 0, '+24 V'], ...w(150, 24, 210, 24), put(['I', 'Bobin', '', '', 'l'], 150, 24, 150, 110), put(['D', 'D'], 210, 110, 210, 24), ...w(150, 110, 210, 110), ['N', 150, 110],
  ['NM', 116, 150, 0, 0, 'Q', 'Q'], ...w(150, 110, 150, 120), ...w(150, 180, 150, 200), ['G', 150, 200],
  ['P', 20, 150, 0, 0, 'PWM', '', 'l'], put(['R', 'R_G', '10 Ω'], 24, 150, 95, 150), ['N', 95, 150], ...w(95, 150, 116, 150), put(['R', 'R_PD', '10 kΩ', '', 'l'], 95, 150, 95, 214), ['G', 95, 214]];
const buck = (o = {}) => [['VB', 360, 205],
  ['V', 30, 180, 30, 50, 'V_in\n' + (o.vin || '12 V'), 'Kaynak'], put(['SO', 'S'], 30, 50, 120, 50), ['N', 120, 50], put(['D', 'D', '', '', 'l'], 120, 180, 120, 50),
  put(['I', 'L', o.l || ''], 120, 50, 220, 50), ['N', 220, 50], put(['C', 'C', o.c || '', '', 'l'], 220, 50, 220, 180), ...w(220, 50, 290, 50),
  put(['R', 'R_L', o.r || ''], 290, 50, 290, 180), ...w(30, 180, 290, 180), ...(o.t ? [['T', 128, 80, 0, 0, o.t]] : [])];
const BOOST = [['VB', 360, 205],
  ['V', 30, 180, 30, 50, 'V_in\n5 V'], put(['I', 'L'], 30, 50, 130, 50), ['N', 130, 50], put(['SO', 'S', '', '', 'l'], 130, 50, 130, 180),
  put(['D', 'D'], 130, 50, 220, 50), ['N', 220, 50], put(['C', 'C', '', '', 'l'], 220, 50, 220, 180), ...w(220, 50, 290, 50), put(['R', 'R_L', ''], 290, 50, 290, 180), ...w(30, 180, 290, 180)];
const BBINV = [['VB', 360, 205],
  ['V', 30, 180, 30, 50, 'V_in\n12 V'], put(['SO', 'S'], 30, 50, 120, 50), ['N', 120, 50], put(['I', 'L', '', '', 'l'], 120, 50, 120, 180),
  put(['D', 'D'], 220, 50, 120, 50), ['N', 220, 50], put(['C', 'C', '', '', 'l'], 220, 50, 220, 180), ...w(220, 50, 290, 50), put(['R', 'R_L', '', '−V_o'], 290, 50, 290, 180), ...w(30, 180, 290, 180)];
const FLYBACK = [['VB', 360, 222],
  ['V', 30, 190, 30, 40, 'V_in\n48 V'], ...w(30, 40, 110, 40), ['TR', 110, 40, 150, 120], put(['SO', 'S', '', '', 'l'], 110, 120, 110, 190), ...w(30, 190, 110, 190),
  put(['D', 'D'], 150, 40, 230, 40), ...w(150, 120, 150, 190), ['N', 230, 40], put(['C', 'C', '', '', 'l'], 230, 40, 230, 190), ...w(230, 40, 295, 40),
  put(['R', 'R_L', ''], 295, 40, 295, 190), ...w(150, 190, 295, 190), ['T', 130, 214, 0, 0, 'N_p : N_s = 4 : 1']];
const PRECHARGE = [['VB', 300, 232],
  ['V', 30, 200, 30, 80, 'Paket\n110 V'], put(['SO', 'K1', 'ana', '', 'b'], 30, 80, 210, 80), ...w(60, 80, 60, 30), ['N', 60, 80], ['N', 210, 80],
  put(['S', 'K2', 'kapalı'], 60, 30, 130, 30), put(['R', 'R_pre', '47 Ω', '110 V'], 130, 30, 210, 30), ...w(210, 30, 210, 80, 250, 80),
  put(['C', 'C_bus', '1 mF', '0 V', 'l'], 250, 80, 250, 200), ...w(30, 200, 250, 200)];

// --- Karmaşık direnç devreleri ---
const BRIDGE = [['VB', 300, 212],
  ['V', 20, 190, 20, 40, '10 V'], ...w(20, 40, 230, 40), ...w(20, 190, 230, 190),
  put(['R', 'R1', '1 kΩ'], 110, 40, 110, 115), put(['R', 'R2', '2 kΩ'], 110, 115, 110, 190), put(['R', 'R3', '2 kΩ'], 230, 40, 230, 115), put(['R', 'R4', '2 kΩ'], 230, 115, 230, 190),
  ['N', 110, 40], ['N', 110, 190], ...w(110, 115, 146, 115), ['P', 150, 115, 0, 0, 'a', '', 'r'], ...w(230, 115, 194, 115), ['P', 190, 115, 0, 0, 'b', '', 'l']];
const LADDER = [['VB', 345, 232],
  ['V', 20, 210, 20, 60, '16 V'], put(['R', 'R1', '1 kΩ'], 20, 60, 100, 60), put(['R', 'R2', '2 kΩ'], 100, 60, 100, 210), put(['R', 'R3', '1 kΩ'], 100, 60, 190, 60),
  put(['R', 'R4', '2 kΩ'], 190, 60, 190, 210), put(['R', 'R5', '1 kΩ'], 190, 60, 280, 60), put(['R', 'R6', '1 kΩ'], 280, 60, 280, 210), ...w(20, 210, 280, 210),
  ['N', 100, 60], ['N', 190, 60], ['N', 100, 210], ['N', 190, 210], ['T', 100, 30, 0, 0, 'A'], ['T', 190, 30, 0, 0, 'B'], ['T', 280, 30, 0, 0, 'C']];
const TWOSRC = [['VB', 320, 212],
  ['V', 20, 190, 20, 40, 'V_1\n12 V'], put(['R', 'R1', '2 kΩ'], 20, 40, 130, 40), put(['R', 'R3', '6 kΩ'], 130, 40, 130, 190), put(['R', 'R2', '3 kΩ'], 130, 40, 240, 40),
  ['V', 240, 190, 240, 40, 'V_2\n6 V'], ...w(20, 190, 240, 190), ['N', 130, 40], ['N', 130, 190]];
const RCTH = [['VB', 320, 212],
  ['V', 20, 190, 20, 40, '12 V'], put(['R', 'R1', '6 kΩ'], 20, 40, 130, 40), put(['R', 'R2', '3 kΩ'], 130, 40, 130, 190), ...w(130, 40, 230, 40),
  put(['C', 'C', '100 µF'], 230, 40, 230, 190), ...w(20, 190, 230, 190), ['N', 130, 40], ['N', 130, 190]];
const NORTON = [['V', 40, 180, 40, 40, '12 V'], put(['R', 'R1', '6 kΩ'], 40, 40, 160, 40), put(['R', 'R2', '3 kΩ'], 160, 40, 160, 180), put(['R', 'R3', '4 kΩ'], 160, 40, 285, 40),
  ...w(40, 180, 285, 180), ['N', 160, 40], ['N', 160, 180], ['N', 285, 40], ['N', 285, 180], ['T', 296, 45, 0, 0, 'a'], ['T', 296, 185, 0, 0, 'b']];
const TWOBAT = loop('12 V', [['R', 'R', '1 kΩ'], ['V-', 'V_2', '5 V']]); // V- : + ucu üstte, kaynaklar karşı karşıya
const WIRING = loop('12 V', [['F', 'Sigorta', '', '0 V'], ['R', 'Kablo', '', '3 V'], ['L', 'Lamba', '', '9 V']]);

// --- Savunma Sanayi Mülakat: elektrik motor sürücü ve güç sistemleri (20 soru) ---
// Her soruda s: çözüm adımları (cevaptan sonra her zaman görünür). fa: akış cevabı gösterdiği için yalnız cevaptan sonra.
// Akışlar elle hesaplandı (mA, V); değerler soruların çözümünden gelir.
const BK_OPINV = [['VB', 390, 230, -30],
  ['V', 40, 180, 40, 96, 'V_1\n8 V', 'Kaynak'], ['G', 40, 180], put(['R', 'R1', '2 kΩ'], 40, 96, 128, 96), ...w(128, 96, 160, 96), ['N', 128, 96], ...w(128, 96, 128, 40),
  put(['R', 'R_L', '4 kΩ'], 128, 40, 238, 40), ...w(238, 40, 238, 112), ['O', 160, 112, 0], ...w(216, 112, 268, 112), ['N', 238, 112],
  ['P', 272, 112, 0, 0, 'V_o', '', 'r'], ...w(160, 128, 146, 128), put(['R', 'R_C', '2 kΩ', '', 'l'], 146, 128, 146, 196), ['G', 146, 196]];
const BK_FL1 = [{ p: [[40, 96], [128, 96], [128, 40], [238, 40], [238, 112], [216, 112]], v: [8, 0, 0, -16, -16, -16], i: 4 }];

const BK_REG = [['VB', 330, 262],
  ['V', 30, 230, 30, 40, 'V_i\n28 V', 'Kaynak'], ...w(30, 40, 190, 40), ['N', 100, 40], put(['R', 'R', '300 Ω'], 100, 40, 100, 130),
  ['N', 100, 130], ...w(100, 130, 150, 130), put(['Z', 'V_Z', '12,7 V'], 100, 230, 100, 130), ['Q', 150, 130, 0, 0, 'β = 40'], ...w(190, 40, 190, 102),
  ...w(190, 158, 260, 158), ['N', 260, 158], put(['R', 'R_L', '1,5 kΩ'], 260, 158, 260, 230), ...w(30, 230, 260, 230), ['N', 100, 230], ['G', 180, 230],
  ['T', 300, 150, 0, 0, 'V_o']];
const BK_FL4 = [{ p: [[30, 40], [100, 40]], v: [28, 28], i: 58.8 }, { p: [[100, 40], [100, 130]], v: [28, 12.7], i: 51 },
  { p: [[100, 130], [100, 230]], v: [12.7, 0], i: 50.8 }, { p: [[100, 130], [150, 130], [164, 130], [164, 138]], v: [12.7, 12.7, 12.7, 12], i: 0.195 },
  { p: [[100, 40], [190, 40], [190, 102], [164, 122], [164, 138]], v: [28, 28, 28, 28, 12], i: 7.8 },
  { p: [[164, 138], [190, 158], [260, 158], [260, 230], [100, 230]], v: [12, 12, 12, 0, 0], i: 8 }, { p: [[100, 230], [30, 230]], v: [0, 0], i: 58.8 }];

const BK_CLIP = [['VB', 330, 212],
  ['AC', 40, 180, 40, 40, '10 sin ωt', 'Kaynak'], put(['R', 'R', '1 kΩ (örnek)'], 40, 40, 160, 40), ['N', 160, 40], ...w(160, 40, 250, 40),
  put(['D', 'D'], 160, 40, 160, 110), ['V', 160, 180, 160, 110, 'V_bat\n5 V (örnek)'], ...w(40, 180, 250, 180), ['N', 160, 180],
  ['P', 254, 40, 0, 0, '+', '', 'r'], ['P', 254, 180, 0, 0, '−', '', 'r'], ['T', 270, 112, 0, 0, 'V_o']];
const BK_FL5 = [{ p: [[40, 40], [160, 40], [160, 110], [160, 180], [40, 180]], v: [10, 5, 5, 0, 0], i: 5 }];

const BK_TWO = [['VB', 440, 290, -40],
  ['P', 40, 96, 0, 0, 'V_in\n−3,5 V', '', 'l'], put(['R', 'R1', '2 kΩ'], 40, 96, 128, 96), ...w(128, 96, 160, 96), ['N', 128, 96], ...w(128, 96, 128, 40),
  put(['R', 'R2', '2 kΩ'], 128, 40, 238, 40), ...w(238, 40, 238, 112), ['O', 160, 112, 0], ...w(216, 112, 268, 112), ['N', 238, 112],
  ['P', 30, 160, 0, 0, '+2 V', '', 'l'], put(['R', 'R3', '1 kΩ'], 30, 160, 110, 160), ['N', 110, 160], ...w(110, 160, 110, 128, 160, 128),
  put(['R', 'R4', '1 kΩ'], 110, 160, 110, 240), ['G', 110, 240],
  ['O', 268, 128, 1], ...w(324, 128, 354, 128), ['N', 340, 128], ['P', 358, 128, 0, 0, 'V_out', '', 'r'],
  ...w(340, 128, 340, 200), put(['R', 'R5', '2,2 kΩ'], 340, 200, 254, 200), ['N', 254, 200], ...w(254, 200, 254, 144, 268, 144),
  put(['R', 'R6', '2,2 kΩ', '', 'l'], 254, 200, 254, 270), ['G', 254, 270]];
const BK_FL7 = [{ p: [[216, 112], [238, 112], [238, 40], [128, 40], [128, 96], [40, 96]], v: [5.5, 5.5, 5.5, 1, 1, -3.5], i: 2.25 },
  { p: [[30, 160], [110, 160], [110, 240]], v: [2, 1, 0], i: 1 },
  { p: [[324, 128], [340, 128], [340, 200], [254, 200], [254, 270]], v: [11, 11, 11, 5.5, 0], i: 2.5 }];

const BK_PP = [['VB', 370, 240, -40],
  ['P', 30, 120, 0, 0, '+5 V', '', 'l'], put(['R', 'R_B', '10 kΩ'], 30, 120, 110, 120), ['N', 110, 120], ...w(110, 120, 110, 80, 150, 80), ...w(110, 120, 110, 160, 150, 160),
  ['Q', 150, 80, 0, 0, 'Q1'], ['QP', 150, 160, 0, 0, 'Q2'], ...w(190, 52, 190, 20), ['P', 190, 20, 0, 0, '+5 V', '', 't'],
  ...w(190, 108, 190, 132), ['N', 190, 120], ...w(190, 120, 260, 120), put(['R', 'R_L', '1 kΩ'], 260, 120, 260, 200), ['G', 260, 200],
  ...w(190, 188, 190, 216), ['P', 190, 220, 0, 0, '−5 V', '', 'r'], ['T', 225, 108, 0, 0, 'V_out']];
const BK_FL8 = [{ p: [[30, 120], [110, 120], [110, 80], [150, 80], [164, 80], [164, 88]], v: [5, 4.61, 4.61, 4.61, 4.61, 3.91], i: 0.0387 },
  { p: [[190, 20], [190, 52], [164, 72], [164, 88]], v: [5, 5, 5, 3.91], i: 3.87 },
  { p: [[164, 88], [190, 108], [190, 120], [260, 120], [260, 200]], v: [3.91, 3.91, 3.91, 3.91, 0], i: 3.91 }];

const BK_DCM = loop('v', [['R', 'R_a', '', '2 V'], ['I', 'L_a', '', '2 V'], ['M', 'e', '20 V']]).map(e => e[6] === 'Kaynak' ? ['V', 40, 180, 40, 40, 'v\n24 V (örnek)', 'Kaynak'] : e);
const BK_FL11 = [{ p: [[40, 40], [160, 40], [280, 40], [280, 180], [40, 180]], v: [24, 22, 20, 0, 0], i: 8 }];

const BK_ZEN = [['V', 40, 180, 40, 40, '30 V'], put(['R', 'R_S', '200 Ω', '25 V'], 40, 40, 165, 40), put(['Z', 'V_Z', '5 V'], 165, 180, 165, 40),
  ...w(165, 40, 270, 40), put(['R', 'R_L', '100 Ω', '50 mA'], 270, 40, 270, 180), ...w(40, 180, 270, 180), ['N', 165, 40], ['N', 165, 180]];
const BK_FL13 = [{ p: [[40, 40], [165, 40]], v: [30, 5], i: 125 }, { p: [[165, 40], [165, 180]], v: [5, 0], i: 75 },
  { p: [[165, 40], [270, 40], [270, 180], [165, 180]], v: [5, 5, 0, 0], i: 50 }, { p: [[165, 180], [40, 180]], v: [0, 0], i: 125 }];

const BK_FLY = [['VB', 360, 222],
  ['V', 30, 190, 30, 40, 'V_in\n24 V'], ...w(30, 40, 110, 40), ['TR', 110, 40, 150, 120], put(['S', 'S', 'kapalı', '', 'l'], 110, 120, 110, 190), ...w(30, 190, 110, 190),
  put(['D', 'D'], 150, 40, 230, 40), ...w(150, 120, 150, 190), ['N', 230, 40], put(['C', 'C', '', '', 'l'], 230, 40, 230, 190), ...w(230, 40, 295, 40),
  put(['R', 'R_L', ''], 295, 40, 295, 190), ...w(150, 190, 295, 190), ['T', 160, 214, 0, 0, 'L_p = ?']];
const BK_FL15 = [{ p: [[30, 40], [110, 40], [110, 120], [110, 190], [30, 190]], v: [24, 24, 0, 0, 0], i: 5 }];

const BK_CUK = [['VB', 430, 215],
  ['V', 30, 190, 30, 50, 'V_in\n24 V'], put(['I', 'L1'], 30, 50, 120, 50), ['N', 120, 50], put(['SO', 'S', '', '', 'l'], 120, 50, 120, 190),
  put(['C', 'C1'], 120, 50, 210, 50), ['N', 210, 50], put(['D', 'D'], 210, 50, 210, 190), put(['I', 'L2'], 210, 50, 300, 50), ['N', 300, 50],
  put(['C', 'C2', '', '', 'l'], 300, 50, 300, 190), ...w(300, 50, 360, 50), put(['R', 'R_L', '', '−36 V'], 360, 50, 360, 190), ...w(30, 190, 360, 190)];

const BK_BOOST = [['VB', 360, 205],
  ['V', 30, 180, 30, 50, 'V_in\n150 V'], put(['I', 'L'], 30, 50, 130, 50), ['N', 130, 50], put(['S', 'S', '', '', 'l'], 130, 50, 130, 180),
  put(['D', 'D'], 130, 50, 220, 50), ['N', 220, 50], put(['C', 'C', '', '', 'l'], 220, 50, 220, 180), ...w(220, 50, 290, 50), put(['R', 'R_L', '', '420 V'], 290, 50, 290, 180), ...w(30, 180, 290, 180), ['N', 220, 180], ['N', 130, 180]];
const BK_FL19 = [{ p: [[30, 50], [130, 50], [130, 180], [30, 180]], v: [150, 0, 0, 0], i: 2.8 },
  { p: [[220, 50], [290, 50], [290, 180], [220, 180]], v: [420, 420, 0, 0], i: 1 }];

const BK_RLC = [['V', 30, 230, 30, 40, '100 V', 'Kaynak'], put(['R', '30 Ω'], 30, 40, 130, 40), ['N', 130, 40], ...w(130, 40, 250, 40),
  put(['R', '40 Ω', '', '', 'l'], 130, 40, 130, 130), ['N', 130, 130], put(['I', 'L', '10 mH', '', 'l'], 130, 130, 130, 230), put(['C', 'C', '2 mF', '', 'b'], 130, 130, 250, 130),
  put(['R', '10 Ω'], 250, 40, 250, 130), ['N', 250, 130], put(['R', '30 Ω'], 250, 130, 250, 230), ...w(30, 230, 250, 230), ['N', 130, 230]];
const BK_FL20 = [{ p: [[30, 40], [130, 40]], v: [100, 40], i: 2 }, { p: [[130, 40], [130, 130], [130, 230]], v: [40, 0, 0], i: 1 },
  { p: [[130, 40], [250, 40], [250, 130], [250, 230], [130, 230]], v: [40, 40, 30, 0, 0], i: 1 }, { p: [[130, 230], [30, 230]], v: [0, 0], i: 2 }];

// Etiket: satırlar \n ile, ölçü değeri | ile ayrılır.
function label(txt, x, y, anchor) {
  const [a, m] = txt.split('|'), rows = [...(a ? a.split('\n').map(l => [l, '']) : []), ...(m ? [[m, 'me']] : [])];
  return rows.map(([l, c], i) => `<text x="${x}" y="${y - (rows.length - 1) * 8.5 + 5 + i * 17}" text-anchor="${anchor}" class="${c}">${esc(l).replace(SUB, '$1<tspan dy="3" font-size="11">$2</tspan><tspan dy="-3">&#8203;</tspan>')}</text>`).join('');
}
// Semboller x ekseninde çizilir (ilk uç solda), sonra yerine döndürülür.
const SYM = {
  R: '<path class="ln" d="M-22 0l4-8 7 16 7-16 7 16 7-16 7 16 5-8"/>',
  V: '<path class="ln" d="M-22 0h17M5 0h17M5-16v32M-5-8v16M14-12v-8M10-16h8"/>',
  C: '<path class="ln" d="M-22 0h17M5 0h17M-5-14v28M5-14v28"/>',
  D: '<path class="ln" d="M-22 0h12M10 0h12M10-11v22"/><path class="fl" d="M-10-11L10 0-10 11z"/>',
  LED: '<path class="ln" d="M-22 0h12M10 0h12M10-11v22M-10-11L10 0-10 11zM-2-14l7-9M6-13l7-9"/><path class="fl" d="M7-25l-5 2 3 3zM15-24l-5 2 3 3z"/>',
  Z: '<path class="ln" d="M-22 0h12M10 0h12M5-13l5 3v20l5 3"/><path class="fl" d="M-10-11L10 0-10 11z"/>',
  L: '<path class="ln" d="M-22 0h7M15 0h7M-10-10l20 20M10-10l-20 20"/><circle class="ln" r="15"/>',
  S: '<path class="ln" d="M-22 0h6M16 0h6M-16 0L16-3"/><circle class="fl" cx="-16" r="3.500"/><circle class="fl" cx="16" r="3.500"/>',
  SO: '<path class="ln" d="M-22 0h6M16 0h6M-16 0L13-15"/><circle class="fl" cx="-16" r="3.500"/><circle class="fl" cx="16" r="3.500"/>',
  I: '<path class="ln" d="M-22 0a5.500 5.500 0 0 1 11 0a5.500 5.500 0 0 1 11 0a5.500 5.500 0 0 1 11 0a5.500 5.500 0 0 1 11 0"/>',
  F: '<path class="ln" d="M-22 0h44M-16-7h32v14h-32z"/>',
  M: '<path class="ln" d="M-22 0h5M17 0h5"/><circle class="ln" r="17"/>',
  AC: '<path class="ln" d="M-22 0h5M17 0h5M0-9q-10 4.5 0 9t0 9"/><circle class="ln" r="17"/>'
};
// Bloklar: [tip, x, y, seçenek, 0, etiket, kimlik]. Q/QP: baz (x,y), kollektör/emetör (x+40, y±28).
// NM: gate (x,y), drain (x+34,y-30), source (x+34,y+30); seçenek 1 aynalar. O: girişler (x,y±16), çıkış (x+56,y); seçenek 1 → üst giriş "+".
const bjtBody = (x, y) => `<path class="ln" d="M${x} ${y}h14M${x + 14} ${y - 17}v34M${x + 14} ${y - 8}l26-20M${x + 14} ${y + 8}l26 20"/>`;
const BLOCK = {
  Q: (x, y) => [bjtBody(x, y) + `<path class="fl" d="M${x + 40} ${y + 28}l-11-2 6-8z"/>`, x + 4, y - 30, 44, 60, x + 46, y, 'start'],
  QP: (x, y) => [bjtBody(x, y) + `<path class="fl" d="M${x + 17} ${y - 10}l5-9 6 8z"/>`, x + 4, y - 30, 44, 60, x + 46, y, 'start'],
  NM: (x, y, m) => [`<g transform="translate(${x} ${y})${m ? ' scale(-1 1)' : ''}"><path class="ln" d="M0 0h12M12-14v28M18-18v10M18-5v10M18 8v10M18-13h16v-17M18 13h16v17M18 0h16v13M34-24h16v48h-16M44-5h12"/><path class="fl" d="M19 0l8-4v8zM50-5l-6 10h12z"/></g>`, m ? x - 60 : x, y - 30, 60, 60, m ? x - 4 : x + 4, y - 24, m ? 'start' : 'end'],
  O: (x, y, f) => [`<path class="ln" d="M${x} ${y - 34}V${y + 34}L${x + 56} ${y}z"/><path class="ln" d="M${x + 6} ${y - 16}h10M${x + 6} ${y + 16}h10M${x + 11} ${y + (f ? -21 : 11)}v10"/>`, x - 2, y - 36, 60, 72, x + 34, y + 36, 'start'],
  X: (x, y, w, h, t) => [`<rect class="ln" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/>` + label(t, x + w / 2, y + h / 2, 'middle')],
  TR: (x, y, x2, y2) => [`<path class="ln" d="M${x} ${y}v8a8 8 0 0 1 0 16a8 8 0 0 1 0 16a8 8 0 0 1 0 16a8 8 0 0 1 0 16v8M${x2} ${y}v8a8 8 0 0 0 0 16a8 8 0 0 0 0 16a8 8 0 0 0 0 16a8 8 0 0 0 0 16v8M${(x + x2) / 2 - 2} ${y + 8}V${y2 - 8}M${(x + x2) / 2 + 2} ${y + 8}V${y2 - 8}"/><circle class="fl" cx="${x - 9}" cy="${y + 12}" r="3"/><circle class="fl" cx="${x2 + 9}" cy="${y2 - 12}" r="3"/>`]
};

// Akım akışı: fl = [{ p: [[x, y], …], v: [her noktada volt], i: göreli akım > 0 }]. Akım p[0]'dan son noktaya akar.
// flowOf yalnız V, R, L, F, S, SO, LED ve tellerden oluşan devreyi DC çözer. Başka eleman varsa ya da eksik bir değer
// bir yönü veya gerilim sırasını değiştirebiliyorsa null döner: yanlış ok hiç ok olmamasından kötüdür.
function flowOf(els) {
  const kind = e => e[0].replace(/-$/, ''), lab = e => (e[5] || '').split('|')[0];
  if (!els.every(e => /^(W|N|G|T|P|VB|V|R|L|F|S|SO|LED)$/.test(kind(e))) || els.some(e => (e[0] === 'T' || e[0] === 'P') && /\d\s*m?V\b/.test(lab(e)))) return null;
  const val = (s, u) => { const m = new RegExp(`(\\d+(?:\\.\\d{3})*(?:,\\d+)?)[ \\u00a0]*([mkM]?)${u}`).exec(s); return m ? m[1].replace(/\./g, '').replace(',', '.') * { '': 1, m: 1e-3, k: 1e3, M: 1e6 }[m[2]] : null; }; // 1.000,5 → 1000.5
  const P = new Map(), K = (x, y) => `${Math.round(x * 100) / 100},${Math.round(y * 100) / 100}`, pt = (x, y) => (P.has(K(x, y)) || P.set(K(x, y), [x, y]), K(x, y));
  const W = [], parts = [], vt = new Set(), gs = [], wire = (a, b) => (a[0] !== b[0] || a[1] !== b[1]) && W.push([a, b]);
  for (const e of els) {
    const [t0, x1, y1, x2, y2] = e, t = kind(e), a = [x1, y1], b = [x2, y2], rev = t0.endsWith('-');
    if (t === 'T' || t === 'VB') continue;
    pt(x1, y1);
    if (t === 'G') gs.push(K(x1, y1));
    if (t === 'N' || t === 'P' || t === 'G') continue;
    pt(x2, y2);
    if (t === 'W') { wire(a, b); continue; }
    if (t === 'V') { const E = val(lab(e), 'V'), [m, p] = rev ? [b, a] : [a, b]; if (E === null) return null; vt.add(K(...m)).add(K(...p)); parts.push({ t, a: m, b: p, E, e }); continue; }
    // Gövde ±22 birim; uçlardan gövdeye kadar olan bacaklar tel sayılır (ortasına bağlanan olabilir).
    const h = Math.hypot(x2 - x1, y2 - y1) / 2, d = Math.min(22, h) / h / 2, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    const b1 = [cx - (x2 - x1) * d, cy - (y2 - y1) * d], b2 = [cx + (x2 - x1) * d, cy + (y2 - y1) * d];
    pt(...b1); pt(...b2); wire(a, b1); wire(b2, b);
    if (t === 'F' || t === 'S') wire(b1, b2);
    else if (t === 'R' || t === 'L') parts.push({ t: 'R', a: b1, b: b2, R: val(lab(e), 'Ω'), e });
    else if (t === 'LED') parts.push({ t: 'D', a: rev ? b2 : b1, b: rev ? b1 : b2, Vf: val(lab(e), 'V') || 2, e });
  }
  if (!parts.some(p => p.t === 'V')) return null;
  // Teller, üzerlerindeki her uç noktasından bölünür; tüm topraklar tek düğüm ('G').
  const pts = [...P.values()], E = gs.map(g => [g, 'G', false]);
  for (const [a, b] of W) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    const mid = pts.map(q => [((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2, q]).filter(([s, q]) => s > 1e-9 && s < 1 - 1e-9 && Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) < .01 * Math.sqrt(L2));
    [a, ...mid.sort((m, n) => m[0] - n[0]).map(m => m[1]), b].reduce((p, q) => (E.push([K(...p), K(...q), true]), q));
  }
  const up = new Map(), find = k => { while (up.has(k)) k = up.get(k); return k; }, sn = p => find(K(...p));
  E.forEach(([a, b]) => { const x = find(a), y = find(b); if (x !== y) up.set(x, y); });
  const ref = gs.length ? find('G') : sn(parts.find(p => p.t === 'V').a), GD = 10; // iletimdeki LED: V_F + 0,1 Ω
  if (parts.some(p => p.t === 'V' && sn(p.a) === sn(p.b))) return null;
  // Teller birleşik düğümdür; elemanlar düğüm gerilim yöntemiyle çözülür.
  const run = (rv, on) => {
    const live = parts.filter((p, k) => p.t !== 'D' || on[k]), seen = new Set([ref]);
    for (let ch = 1; ch;) { ch = 0; for (const p of live) if (seen.has(sn(p.a)) !== seen.has(sn(p.b))) { seen.add(sn(p.a)).add(sn(p.b)); ch = 1; } }
    const idx = new Map([...seen].filter(s => s !== ref).map((s, i) => [s, i])), n = idx.size, vs = live.filter(p => p.t === 'V' && seen.has(sn(p.a))), N = n + vs.length;
    const A = Array.from({ length: N }, () => new Array(N + 1).fill(0)), add = (r, c, v) => r !== undefined && c !== undefined && (A[r][c] += v);
    for (const p of live) {
      const i = idx.get(sn(p.a)), j = idx.get(sn(p.b)), k = parts.indexOf(p), g = p.t === 'R' ? 1 / rv[k] : GD;
      if (!seen.has(sn(p.a))) continue;
      if (p.t === 'V') { const r = n + vs.indexOf(p); add(j, r, 1); add(i, r, -1); add(r, j, 1); add(r, i, -1); A[r][N] = p.E; continue; }
      add(i, i, g); add(j, j, g); add(i, j, -g); add(j, i, -g);
      if (p.t === 'D') { add(i, N, g * p.Vf); add(j, N, -g * p.Vf); }
    }
    for (let c = 0; c < N; c++) {
      let m = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r;
      if (Math.abs(A[m][c]) < 1e-12) return null;
      [A[c], A[m]] = [A[m], A[c]];
      for (let r = 0; r < N; r++) if (r !== c && A[r][c]) { const f = A[r][c] / A[c][c]; for (let k = c; k <= N; k++) A[r][k] -= f * A[c][k]; }
    }
    const x = A.map((r, i) => r[N] / r[i]), pot = s => s === ref ? 0 : idx.has(s) ? x[idx.get(s)] : NaN;
    const I = parts.map((p, k) => (p.t === 'R' ? (pot(sn(p.a)) - pot(sn(p.b))) / rv[k] : p.t === 'D' ? on[k] && GD * (pot(sn(p.a)) - pot(sn(p.b)) - p.Vf) : vs.includes(p) && -x[n + vs.indexOf(p)]) || 0);
    return { pot, I };
  };
  // Tel akımları: elemanların düğüme getirdiği akım, tel ağacında yapraklardan içe doğru taşınır. Tel halkası varsa null.
  const adj = new Map(); E.forEach(([a, b], k) => [a, b].forEach(q => (adj.get(q) || adj.set(q, []).get(q)).push(k)));
  const peel = I => {
    const inj = new Map(), cur = E.map(() => null), deg = new Map([...adj].map(([q, l]) => [q, l.length])), get = q => inj.get(q) || 0;
    parts.forEach((p, k) => { inj.set(K(...p.a), get(K(...p.a)) - I[k]); inj.set(K(...p.b), get(K(...p.b)) + I[k]); });
    for (const q = [...deg.keys()].filter(u => deg.get(u) === 1); q.length;) {
      const u = q.pop(); if (deg.get(u) !== 1) continue;
      const k = adj.get(u).find(k => cur[k] === null), [a, b] = E[k], v = a === u ? b : a, j = get(u);
      cur[k] = a === u ? j : -j; inj.set(v, get(v) + j); deg.set(u, 0); deg.set(v, deg.get(v) - 1); if (deg.get(v) === 1) q.push(v);
    }
    return cur.includes(null) ? null : cur;
  };
  // LED'ler önce iletimde sayılır; ters akım alan söner, eşiği aşan yanar.
  const go = rv => {
    const on = parts.map(() => true);
    for (let it = 0; it < 12; it++) {
      const r = run(rv, on); if (!r) return null;
      let ch = false;
      parts.forEach((p, k) => { if (p.t === 'D' && (on[k] ? r.I[k] < -1e-12 : r.pot(sn(p.a)) - r.pot(sn(p.b)) > p.Vf + 1e-9)) { on[k] = !on[k]; ch = true; } });
      if (!ch) { const w = peel(r.I); return w && { ...r, w }; }
    }
    return null;
  };
  const r0 = go(parts.map(p => p.R || 1e3)); if (!r0) return null;
  const all = r => [...r.I, ...r.w], tol = Math.max(...all(r0).map(Math.abs)) * 1e-6;
  if (!(tol > 1e-18)) return null;
  // Değeri yazılmamış direnç/lamba varsa rastgele değerlerle de çöz; yön ve gerilim sırası hep aynı kalmalı.
  if (parts.some(p => p.t === 'R' && !p.R)) {
    const groups = [...new Set([...P.keys()].map(find))], sig = r => {
      const c = all(r), m = Math.max(...c.map(Math.abs)) * 1e-6, v = groups.map(r.pot), vm = Math.max(...v.map(x => Math.abs(x) || 0)) * 1e-6;
      return c.map(x => Math.abs(x) <= m ? 0 : Math.sign(x)).join() + v.map(a => v.map(b => a !== a || b !== b ? 'x' : Math.abs(a - b) <= vm ? 0 : Math.sign(a - b)).join()).join();
    }, s0 = sig(r0);
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let n = 0; n < 8; n++) { const r = go(parts.map(p => p.R || 1e3 * 10 ** (2 * rnd() - 1))); if (!r || sig(r) !== s0) return null; }
  }
  const segs = [];
  E.forEach(([a, b, show], k) => { const c = r0.w[k]; if (show && Math.abs(c) > tol) segs.push(c > 0 ? [a, b, c] : [b, a, -c]); });
  parts.forEach((p, k) => { const c = r0.I[k], a = K(...p.a), b = K(...p.b); if (p.t !== 'V' && Math.abs(c) > tol) segs.push(c > 0 ? [a, b, c] : [b, a, -c]); });
  // Seri parçalar tek yola birleşir; kaynak uçlarında ve kollara ayrılmalarda yol biter.
  const ins = {}, outs = {}, used = new Set(), fl = [];
  segs.forEach((s, k) => { (outs[s[0]] ||= []).push(k); (ins[s[1]] ||= []).push(k); });
  const thru = q => !vt.has(q) && ins[q]?.length === 1 && outs[q]?.length === 1;
  const chain = k0 => {
    const ks = [segs[k0][0]];
    for (let k = k0; ; k = outs[ks.at(-1)][0]) { used.add(k); ks.push(segs[k][1]); if (!thru(ks.at(-1)) || used.has(outs[ks.at(-1)][0])) break; }
    fl.push({ p: ks.map(q => P.get(q)), v: ks.map(q => +r0.pot(find(q)).toFixed(3)), i: +(segs[k0][2] * 1e3).toPrecision(3) });
  };
  segs.forEach((s, k) => used.has(k) || thru(s[0]) || chain(k));
  segs.forEach((s, k) => used.has(k) || chain(k));
  return fl;
}

// Akış katmanı: gerilime göre renkli bant (kırmızı yüksek, mavi düşük) ve akım yönünde kayan oklar. Hareket azaltılmışsa oklar durur.
let flowN = 0;
function flowParts(els, fl) {
  const id = 'ak' + ++flowN, vs = [0, ...fl.flatMap(f => f.v)], hi = Math.max(...vs), lo = Math.min(...vs), im = Math.max(...fl.map(f => f.i)), K = p => p.join();
  const col = v => `color-mix(in oklch,var(--hot) ${hi > lo ? Math.round((v - lo) / (hi - lo) * 100) : 100}%,var(--cold))`;
  const two = els.filter(e => SYM[e[0].replace('-', '')]), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const geo = e => { const [, x1, y1, x2, y2] = e, d = Math.min(22, Math.hypot(x2 - x1, y2 - y1) / 2) / Math.hypot(x2 - x1, y2 - y1); return [(x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) * d, (y2 - y1) * d]; };
  const on = (a, b, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], s = (c[0] - a[0]) * dx + (c[1] - a[1]) * dy; return Math.abs((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) < .5 * Math.hypot(dx, dy) && s > 0 && s < dx * dx + dy * dy; };
  let defs = '', band = '', ch = '', n = 0;
  for (const f of fl) {
    const r = f.i / im, w = (5 + 6 * r).toFixed(1), d = 'M' + f.p.join('L');
    f.p.slice(1).forEach((b, k) => {
      const a = f.p[k], va = f.v[k], vb = f.v[k + 1], ends = e => [K([e[1], e[2]]), K([e[3], e[4]])].sort().join('|');
      // Elemanın iki ucunu birleştiren parçada gerilim yalnız gövdede düşer.
      const e = va !== vb && two.find(e => ends(e) === [K(a), K(b)].sort().join('|'));
      let s = [[a, b, va, vb]];
      if (e) { const [cx, cy, dx, dy] = geo(e), g = K(a) === K([e[1], e[2]]) ? 1 : -1, a2 = [cx - g * dx, cy - g * dy], b2 = [cx + g * dx, cy + g * dy]; s = [[a, a2, va, va], [a2, b2, va, vb], [b2, b, vb, vb]]; }
      for (const [p, q, u, v] of s) {
        if (K(p) === K(q)) continue;
        let st = col(u);
        if (u !== v) { st = `url(#${id}g${n})`; defs += `<linearGradient id="${id}g${n++}" gradientUnits="userSpaceOnUse" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"><stop offset="0" style="stop-color:${col(u)}"/><stop offset="1" style="stop-color:${col(v)}"/></linearGradient>`; }
        band += `<path class="bd" d="M${p}L${q}" style="stroke:${st};stroke-width:${w}"/>`;
      }
    });
    const seg = f.p.slice(1).map((q, k) => [f.p[k], q, Math.hypot(q[0] - f.p[k][0], q[1] - f.p[k][1])]), len = seg.reduce((s, x) => s + x[2], 0);
    const m = Math.max(1, Math.round(len / 34)), dur = len / (18 + 42 * r), sc = (.85 + .45 * r).toFixed(2);
    const at = o => { for (const [a, b, l] of seg) { if (o <= l) return `translate(${(a[0] + (b[0] - a[0]) * o / l).toFixed(1)} ${(a[1] + (b[1] - a[1]) * o / l).toFixed(1)}) rotate(${Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI})`; o -= l; } };
    for (let j = 0; j < m; j++) ch += still ? `<path class="ch" transform="${at((j + .5) * len / m)} scale(${sc})" d="M-3-5L2 0-3 5"/>`
      : `<path class="ch" transform="scale(${sc})" d="M-3-5L2 0-3 5"><animateMotion path="${d}" dur="${dur.toFixed(2)}s" begin="${(-(j + .5) * dur / m).toFixed(2)}s" repeatCount="indefinite" rotate="auto"/></path>`;
  }
  // Oklar elemanın gövdesine girmez; sembol okunur kalır.
  const holes = two.map(e => { const [cx, cy, dx, dy] = geo(e), hx = Math.max(Math.abs(dx), 14), hy = Math.max(Math.abs(dy), 14); return `<rect x="${cx - hx}" y="${cy - hy}" width="${2 * hx}" height="${2 * hy}"/>`; }).join('')
    + els.filter(e => BLOCK[e[0]]).map(e => { const [, x, y, bw, bh] = BLOCK[e[0]](...e.slice(1, 6)); return bh ? `<rect x="${x}" y="${y}" width="${bw}" height="${bh}"/>` : ''; }).join('')
    + els.filter(e => e[0] === 'TR').map(([, x, y, x2]) => `<rect x="${x - 12}" y="${y + 8}" width="${x2 - x + 24}" height="64"/>`).join('');
  const src = els.filter(e => e[0].replace('-', '') === 'V').map(e => e[0].endsWith('-') ? [[e[1], e[2]], [e[3], e[4]], e] : [[e[3], e[4]], [e[1], e[2]], e]);
  // Kısa devre edilmiş kaynağın (uçları aynı gerilimde) +/− işareti yanıltır, çizilmez.
  const pv = {}; fl.forEach(f => f.p.forEach((q, k) => pv[K(q)] = f.v[k]));
  const marks = src.filter(([p, m]) => !(K(p) in pv && K(m) in pv && Math.abs(pv[K(p)] - pv[K(m)]) < 1e-6)).map(([p, m, e]) => [[p, m, '+', 'hot'], [m, p, '−', 'cold']].map(([q, o, s, c]) => {
    const v = e[1] === e[3], g = Math.sign(o[v ? 1 : 0] - q[v ? 1 : 0]);
    return `<text class="sp ${c}" text-anchor="middle" x="${v ? q[0] + (e[7] === 'l' ? 14 : -14) : q[0] + g * 16}" y="${v ? q[1] + g * 16 + 6 : q[1] + 24}">${s}</text>`;
  }).join('')).join('');
  // Ekran okuyucu için: en büyük akımı izleyerek + uçtan − uca giden yol.
  const out = {}, nm = e => (e[6] || lab0(e) || { R: 'direnç', L: 'lamba', F: 'sigorta', S: 'anahtar', LED: 'LED' }[e[0].replace('-', '')] || 'eleman').replace(/_/g, ''), lab0 = e => (e[5] || '').split('|')[0].split('\n')[0];
  fl.forEach(f => f.p.slice(1).forEach((q, k) => (out[K(f.p[k])] ||= []).push([q, f.i])));
  const outI = p => (out[K(p)] || []).reduce((s, o) => s + o[1], 0), s0 = [...src].sort((a, b) => outI(b[0]) - outI(a[0]))[0];
  let desc = 'Oklar akımın yönünü gösterir.';
  if (s0 && outI(s0[0])) {
    const seen = new Set(), got = new Set(), names = []; let at = s0[0], split = false, back = false;
    const pass = e => got.has(e) || (got.add(e), names.push(nm(e)));
    while (!seen.has(K(at))) {
      seen.add(K(at));
      const o = out[K(at)];
      if (!o) { const v = src.find(v => v !== s0 && (K(v[0]) === K(at) || K(v[1]) === K(at))); if (!v) break; pass(v[2]); at = K(v[0]) === K(at) ? v[1] : v[0]; continue; }
      if (o.length > 1) split = true;
      const nx = o.reduce((a, b) => b[1] > a[1] ? b : a)[0];
      two.forEach(e => on(at, nx, [(e[1] + e[3]) / 2, (e[2] + e[4]) / 2]) && pass(e));
      at = nx;
      if (K(at) === K(s0[1])) { back = true; break; }
    }
    const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' ve ' + names.at(-1) : names[0];
    desc = `Akım ${src.length > 1 && !/^kaynak$/i.test(nm(s0[2])) ? nm(s0[2]) + ' kaynağının' : 'kaynağın'} + ucundan çıkar${list ? `, ${list} üzerinden geçer` : ''}${back ? ' ve − ucuna döner' : ''}.${split ? ' Yolda kollara ayrılır, sonra yeniden birleşir.' : ''}`;
  }
  return {
    g: `<g class="flow" aria-hidden="true"><defs>${defs}<mask id="${id}m" maskUnits="userSpaceOnUse" x="-999" y="-999" width="3000" height="3000"><rect x="-999" y="-999" width="3000" height="3000" fill="#fff"/><g fill="#000">${holes}</g></mask></defs>${band}<g mask="url(#${id}m)">${ch}</g>${marks}</g>`,
    p: `<p class="flg"><i aria-hidden="true"></i><span>Oklar akımın yönü. Renk: kırmızı yüksek gerilim, mavi düşük.<span class="vh"> ${esc(desc)}</span></span></p>`
  };
}

// pick: kimlikli elemanlar seçilebilir. glow: LED/lamba parlaklığı (0–1). flow: akış (fl dizisi ya da true: flowOf ile çöz).
// Etiket yönü e[7]: l, r, t, b. ['VB', genişlik, yükseklik, x0] görünüm kutusunu elle verir.
function circuit(els, { pick = false, glow = null, flow = null } = {}) {
  let wires = '', parts = '';
  const fl = flow === true ? flowOf(els) : flow, f = fl && fl.length ? flowParts(els, fl) : null;
  const two = els.filter(e => SYM[e[0].replace('-', '')]), vb = els.find(e => e[0] === 'VB');
  const xs = els.flatMap(e => e[0] === 'W' || two.includes(e) ? [e[1], e[3]] : e[0] === 'T' || e[0] === 'VB' ? [] : [e[1]]);
  const ys = els.flatMap(e => e[0] === 'W' || two.includes(e) ? [e[2], e[4]] : e[0] === 'G' ? [e[2] + 12] : e[0] === 'N' ? [e[2]] : []);
  const verts = two.filter(e => e[1] === e[3]).map(e => e[1]), maxX = Math.max(...xs), right = Math.max(...verts), hasQ = els.some(e => e[0] === 'Q');
  // En sağdaki dikey elemanın solunda yer varsa etiketi içeri yazılır.
  const inward = !vb && verts.length === 2 && !hasQ && right > 200;
  const wrap = (id, name, x, y, w, h, body) => pick && id ? `<g class="part" role="radio" aria-checked="false" tabindex="0" data-id="${esc(id)}" aria-label="${esc(name)}"><rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>${body}</g>` : body;
  const node = (txt, g) => /\d/.test(txt.split('|')[1] || '') ? `<g class="node">${g}</g>` : g;
  for (const [t0, x1, y1, x2, y2, txt = '', id, side] of els) {
    const name = txt.replace(/\n/g, ' ').replace('|', ', ölçülen ');
    if (t0 === 'VB') continue;
    if (t0 === 'W') { wires += `<path class="ln" d="M${x1} ${y1}L${x2} ${y2}"/>`; continue; }
    if (t0 === 'N') { wires += `<circle class="fl" cx="${x1}" cy="${y1}" r="4"/>`; continue; }
    if (t0 === 'G') { wires += `<path class="ln" d="M${x1} ${y1}v6m-12 0h24m-19 5h14m-9 5h4"/>`; continue; }
    if (t0 === 'P') { wires += `<circle class="ln" cx="${x1}" cy="${y1}" r="4"/>` + node(txt, side === 't' ? label(txt, x1, y1 - 16, 'middle') : label(txt, x1 + (side === 'l' ? -9 : 9), y1, side === 'l' ? 'end' : 'start')); continue; }
    if (t0 === 'T') { wires += node(txt, label(txt, x1, y1, side === 'l' ? 'end' : side === 'r' || (txt[0] === '|' && !side) ? 'start' : 'middle')); continue; }
    if (BLOCK[t0]) {
      const [g, hx, hy, hw, hh, lx, ly, an] = BLOCK[t0](x1, y1, x2, y2, txt);
      parts += wrap(id, name, hx, hy, hw, hh, g + (lx !== undefined && txt ? label(txt, lx, ly, an) : ''));
      continue;
    }
    const rev = t0.endsWith('-'), t = rev ? t0.slice(0, -1) : t0, horiz = y1 === y2, h = Math.hypot(x2 - x1, y2 - y1) / 2;
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, ang = Math.round(Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI) + (rev ? 180 : 0), left = !horiz && (side === 'l' || (inward && x1 === right && !side));
    let lab;
    if (horiz) {
      const [a, m] = txt.split('|'), below = side === 'b';
      lab = label(a.replace('\n', ' '), cx, cy + (below ? 24 : t === 'LED' ? -36 : t === 'M' ? -28 : -22), 'middle') + (m ? label('|' + m, cx, cy + (below ? 41 : t === 'M' ? 30 : 24), 'middle') : '');
    } else lab = label(txt, left ? cx - (rev ? 38 : 26) : cx + (t === 'LED' && !rev ? 30 : t === 'M' ? 24 : 22), cy, left ? 'end' : 'start');
    const lit = glow !== null && (t === 'LED' || t === 'L') ? `<circle cx="${cx}" cy="${cy}" r="${16 + 14 * glow}" fill="var(--led)" opacity="${.85 * glow}"/>` : '';
    const body = `${lit}<g transform="translate(${cx} ${cy}) rotate(${ang})"><path class="ln" d="M${-h} 0H-22M22 0H${h}"/>${SYM[t]}</g>${t === 'M' ? `<text x="${cx}" y="${cy + 5}" text-anchor="middle">M</text>` : ''}${lab}`;
    const hw = Math.min(h - 3, 52), hh = horiz ? 36 : Math.min(h - 3, 42);
    parts += wrap(id, name + (rev ? ', ters yönde' : ''), horiz ? cx - hw : left ? cx - 82 : cx - 22, cy - hh, horiz ? hw * 2 : left ? 104 : hasQ ? 96 : 78, hh * 2, body);
  }
  const box = vb ? `${vb[3] || 0} 0 ${vb[1]} ${vb[2]}` : `0 0 ${Math.max(300, maxX + (right === maxX && !inward ? 70 : 34))} ${Math.max(...ys) + 20}`;
  return `<svg class="ckt" viewBox="${box}" ${pick ? 'role="radiogroup" aria-label="Devre elemanları"' : 'role="img" aria-label="Devre şeması"'}>${f ? f.g : ''}${wires}${parts}</svg>${f ? f.p : ''}`;
}

const HEX = { siyah: '#1c1c1c', kahverengi: '#7a4520', 'kırmızı': '#cf2a27', turuncu: '#f0821e', 'sarı': '#f4d11f', 'yeşil': '#2e9a44', mavi: '#2a5fc4', mor: '#8339b0', gri: '#8b8f92', beyaz: '#f7f7f7', 'altın': '#c9a227', 'gümüş': '#c3c7ca' };
const resistor = b => `<svg class="ckt" viewBox="0 0 300 96" role="img" aria-label="Direnç bantları: ${b.map(x => x || 'boş').join(', ')}"><path class="ln" d="M4 48h46M250 48h46" stroke-width="5"/><path d="M62 24q-12 0-12 24t12 24q14 0 20-7h136q6 7 20 7 12 0 12-24t-12-24q-14 0-20 7H82q-6-7-20-7z" fill="#e6cfa0" stroke="#8a6f3c" stroke-width="2"/>${[92, 122, 152, 198].map((x, i) => b[i] ? `<rect x="${x}" y="31" width="16" height="34" fill="${HEX[b[i]]}" stroke="#4a3a1a" stroke-width=".8"/>` : `<rect x="${x}" y="31" width="16" height="34" fill="none" stroke="#8a6f3c" stroke-dasharray="3 3"/>`).join('')}</svg>`;

// 0–2 s arası dolma eğrisi; T saniye.
function rcCurve(T) {
  const X = t => 46 + t * 115, Y = p => 160 - p * 130;
  const pts = Array.from({ length: 81 }, (_, i) => `${X(i / 40).toFixed(1)} ${Y(1 - Math.exp(-i / 40 / T)).toFixed(1)}`).join('L');
  const tau = T <= 2 ? `<path class="ln" d="M${X(T)} 160V${Y(.632)}H46" stroke-dasharray="4 4" style="stroke-width:1.500"/><circle cx="${X(T)}" cy="${Y(.632)}" r="5" fill="var(--bad)"/>` : '';
  return `<svg class="ckt" viewBox="0 0 310 190" role="img" aria-label="Kondansatör gerilim eğrisi"><path class="ln" d="M46 22V160H290"/><path class="ln" d="M46 30H280" style="stroke-width:1" stroke-dasharray="2 5"/>${tau}<path d="M${pts}" fill="none" stroke="var(--copper)" stroke-width="3.500"/>${[0, .5, 1, 1.5, 2].map(t => `<text x="${X(t)}" y="178" text-anchor="middle" font-size="12">${fmt(t)}</text>`).join('')}<text x="40" y="34" text-anchor="end" font-size="12">%100</text><text x="40" y="${Y(.632) + 4}" text-anchor="end" font-size="12">%63</text><text x="290" y="152" font-size="12" text-anchor="end">t (s)</text></svg>`;
}

const SIMVIEW = {
  ohm: (v, r, glow) => circuit(loop(`${fmt(v.V)} V`, [['L', 'Lamba', `${fmt(v.R)} Ω`]]), { glow, flow: true }),
  led: (v, r, glow) => circuit(loop(`${fmt(v.V)} V`, [['R', 'R', `${fmt(v.R)} Ω`], ['LED', 'LED', '2 V']]), { glow, flow: true }),
  bolucu: v => circuit([...loop('12 V', [['R', 'R1', `${fmt(v.R1)} kΩ`], ['R', 'R2', `${fmt(v.R2)} kΩ`]]), ['N', 280, 40], ['N', 280, 180]], { flow: true }),
  rc: (v, r) => rcCurve(r.T),
  bjt: (v, r, glow) => circuit(bjtFixed(`${fmt(v.RB)} kΩ`, `${fmt(v.RC)} kΩ`, 'L', '+5 V'), { glow }),
  opamp: v => circuit(opNon(['R', 'R1', `${fmt(v.R1)} kΩ`], ['R', 'R_F', `${fmt(v.RF)} kΩ`], { vi: 'V_i\n0,5 V' })),
  buck: v => circuit(buck({ vin: `${fmt(v.V)} V`, t: `|D = %${fmt(v.D)}` })),
  hb: v => circuit(hbridge({ m: `D = %${fmt(v.D)}` }))
};

  var EXPORTS = {
    esc: esc, SUB: SUB, tx: tx, fmt: fmt, line24: line24,
    put: put, loop: loop, par: par, KARMA: KARMA, THEVENIN: THEVENIN, ZENER: ZENER,
    bjtFixed: bjtFixed, bjtDiv: bjtDiv, FL_ZENER: FL_ZENER, FL_RCTH: FL_RCTH,
    flFixed: flFixed, FL_DIV: FL_DIV, flDiv: flDiv, COLORS: COLORS, w: w, side: side,
    opInv: opInv, opNon: opNon, opDiff: opDiff, OPSUM: OPSUM, INA: INA,
    hbridge: hbridge, LOWSIDE: LOWSIDE, buck: buck, BOOST: BOOST, BBINV: BBINV,
    FLYBACK: FLYBACK, PRECHARGE: PRECHARGE, BRIDGE: BRIDGE, LADDER: LADDER, TWOSRC: TWOSRC,
    RCTH: RCTH, NORTON: NORTON, TWOBAT: TWOBAT, WIRING: WIRING,
    BK_OPINV: BK_OPINV, BK_FL1: BK_FL1, BK_REG: BK_REG, BK_FL4: BK_FL4,
    BK_CLIP: BK_CLIP, BK_FL5: BK_FL5, BK_TWO: BK_TWO, BK_FL7: BK_FL7,
    BK_PP: BK_PP, BK_FL8: BK_FL8, BK_DCM: BK_DCM, BK_FL11: BK_FL11,
    BK_ZEN: BK_ZEN, BK_FL13: BK_FL13, BK_FLY: BK_FLY, BK_FL15: BK_FL15,
    BK_CUK: BK_CUK, BK_BOOST: BK_BOOST, BK_FL19: BK_FL19, BK_RLC: BK_RLC, BK_FL20: BK_FL20,
    SYM: SYM, BLOCK: BLOCK, flowOf: flowOf, flowParts: flowParts, circuit: circuit,
    HEX: HEX, resistor: resistor, rcCurve: rcCurve, SIMVIEW: SIMVIEW
  };
  Object.assign(root, EXPORTS);
  root.PirilCircuits = EXPORTS;
})(typeof window !== 'undefined' ? window : globalThis);
