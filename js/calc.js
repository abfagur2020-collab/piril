(function (root) {
  'use strict';
  var esc = function (s) { return root.esc ? root.esc(s) : String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
  var line24 = function (d) { return root.line24 ? root.line24(d) : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var iconX = line24('<path d="M5 5l14 14M19 5L5 19"/>');
  var _getC = function () { return root.C || null; };
  var _buzz = function (v, ev) { if (typeof root.buzz === 'function') root.buzz(v, ev); };
  var _snd = null;
  var sndCall = function (n, a) { if (typeof root.snd === 'function') root.snd(n, a); else if (_snd) _snd(n, a); };

/* ---------- Hesap makinesi: yalnız "Hesapla" (num) sorularında, alttan açılan panel. XP'den düşmez. ---------- */
// calc: küçük, güvenli ifade çözücü (özyinelemeli iniş; eval yok). Türkçe virgül, SI önekleri (4,7k), paralel ∥ (a∥b = ab/(a+b); ×/÷ önceliğinde, soldan),
// ×10^n, √, ², π, Ans, örtük çarpma (2π). Sözdizimi hatasında NaN, tanımsız işlemde (sıfıra bölme, negatif kök) ±Infinity döner; hiç fırlatmaz.
const SIP = { G: 1e9, M: 1e6, k: 1e3, m: 1e-3, µ: 1e-6, n: 1e-9, p: 1e-12 };
function calc(s, ans = 0) {
  const A = { '-': '−', '*': '×', x: '×', '·': '×', '/': '÷', ':': '÷', '|': '∥', μ: 'µ', u: 'µ', K: 'k' };
  const T = (String(s).match(/\d+(?:[.,]\d*)?|[.,]\d+|Ans|\S/g) || []).map(t => A[t] || t); let i = 0;
  const eat = t => T[i] === t && ++i, no = () => { throw 0; };
  const expr = () => { let v = term(); for (;;) if (eat('+')) v += term(); else if (eat('−')) v -= term(); else return v; };
  const term = () => { let v = unary(), b; for (;;) {
    if (eat('×')) v *= unary(); else if (eat('÷')) { b = unary(); v = b ? v / b : Infinity; }
    else if (eat('∥')) { b = unary(); v = v + b ? v * b / (v + b) : v || b ? Infinity : 0; }
    else if (/^([(π√]|Ans$)/.test(T[i] ?? '') || T[i - 1] === ')' && /^[\d.,]/.test(T[i] ?? '')) v *= unary(); else return v; } }; // örtük çarpma: 2π, 3(1+2), 2√2, (1+2)3, 10^(3)2; sayı ardına sayı hata
  const unary = () => eat('−') ? -unary() : eat('+') ? unary() : power();
  const power = () => { const b = post(); return eat('^') ? b ** unary() : b; };
  const post = () => { let v = prim(); for (;;) if (eat('²')) v *= v; else if (Object.hasOwn(SIP, T[i] ?? '')) v *= SIP[T[i++]]; else return v; };
  const prim = () => { const t = T[i++] ?? '';
    if (t === '(') { const v = expr(); if (!eat(')') && i < T.length) no(); return v; } // sondaki eksik ) kendiliğinden kapanır
    if (t === '√') { const v = unary(); return v < 0 ? Infinity : Math.sqrt(v); }
    return t === 'π' ? Math.PI : t === 'Ans' ? ans : /^[\d.,]/.test(t) ? +t.replace(',', '.') : no(); };
  if (!T.length) return NaN;
  try { const v = expr(); return i < T.length ? NaN : Number.isNaN(v) ? Infinity : v; } catch { return NaN; }
}
// Biçim: düz Türkçe (6 anlamlı basamak), en uygun SI önekiyle (0,0047 → 4,7 m), çok küçük/büyükte 1,6×10⁻¹⁹.
const hsN = (v, d = 6, g = false) => (v || 0).toLocaleString('tr-TR', { maximumSignificantDigits: d, useGrouping: g }).replace('-', '−');
const hsSci = v => { const [m, e] = v.toExponential(5).split('e'); return `${hsN(+m)}×10${String(+e).replace(/\d|-/g, c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c])}`; };
const hsPlain = v => !v || Math.abs(v) >= 1e-4 && Math.abs(v) < 1e9 ? hsN(v, 6, true) : hsSci(v);
function hsSI(v) {
  const a = Math.abs(v); if (!a || a < 1e-12 || a >= 1e12) return hsPlain(v);
  let e = Math.max(-12, Math.min(9, Math.floor(Math.log10(a) / 3) * 3)), m = +(v / 10 ** e).toPrecision(6);
  if (Math.abs(m) >= 1000 && e < 9) { e += 3; m /= 1000; }
  return `${hsN(m, 6, true)} ${'pnµm kMG'[e / 3 + 4]}`.trim();
}
// Sonuçtan devam ederken ifadeye giren tek parça (12 basamak; negatif ya da ×10 ise parantezli).
const hsTok = v => { const a = Math.abs(v), [m, e] = v.toExponential(11).split('e'), s = a && (a < 1e-6 || a >= 1e12) ? `${hsN(Math.abs(+m), 12)}×10^(${+e < 0 ? '−' : ''}${Math.abs(e)})` : hsN(a, 12); return v < 0 || s.includes('^') ? `(${v < 0 ? '−' : ''}${s})` : s; };
function hsPretty(s) {
  s = String(s);
  let out = '', i = 0;
  while (i < s.length) {
    const j = s.indexOf('^(', i);
    if (j < 0) { out += esc(s.slice(i)); break; }
    out += esc(s.slice(i, j));
    let d = 1, k = j + 2;
    while (k < s.length && d > 0) { if (s[k] === '(') d++; else if (s[k] === ')') d--; k++; }
    if (d === 0) {
      const inner = s.slice(j + 2, k - 1);
      out += `<sup>${inner ? hsPretty(inner) : '<i class="ph">n</i>'}</sup>`;
      i = k;
    } else {
      out += esc('^(');
      i = j + 2;
    }
  }
  return out;
}
// İfade parça parça çizilir; imleç (.cr) c konumunda. Üs '×10^(' veya '^(' … ')' arası <sup> olur, kapatan ) görünmez.
function hsRender(t, c, caret) {
  let o = ''; const st = [];
  for (let i = 0; i <= t.length; i++) {
    if (i === c && caret) o += '<span class="cr" aria-hidden="true"></span>';
    if (i === t.length) break;
    const y = t[i];
    if (y === '×10^(' || y === '^(') { st.push(1); o += `${y === '×10^(' ? `<span data-i="${i}">×10</span>` : `<span data-i="${i}"></span>`}<sup>`; }
    else if (y === ')' && st.pop() === 1) o += `${t[i - 1].endsWith('^(') ? '<i class="ph">n</i>' : ''}</sup>`;
    else { if (y.endsWith('(')) st.push(0); o += `<span data-i="${i}">${hsPretty(y)}</span>`; }
  }
  return o + '</sup>'.repeat(st.filter(Boolean).length);
}
// İmleç bir üssün içindeyse açan '^(' / kapatan ')' parçasının yeri, değilse -1.
function hsExpOpen(t, c) {
  const st = []; for (let i = 0; i < c; i++) { if (t[i].endsWith('(')) st.push(t[i].endsWith('^(') ? i : -1); else if (t[i] === ')') st.pop(); }
  return st.at(-1) >= 0 ? st.at(-1) : -1;
}
function hsExp(t, c) {
  if (hsExpOpen(t, c) < 0) return -1;
  for (let i = c, d = 0; i < t.length; i++) { if (t[i].endsWith('(')) d++; else if (t[i] === ')' && !d--) return i; }
  return -1;
}
const HSB = `<button type="button" class="hsb" id="hsb" aria-expanded="false" aria-controls="hs" aria-label="Hesap makinesi">${line24('<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path fill="var(--led)" d="M8 6h8v3.5H8z"/><path d="M8.5 13.5h0M12 13.5h0M15.5 13.5h0M8.5 17.5h0M12 17.5h0M15.5 17.5h0" stroke-width="2.6"/>')}<span aria-hidden="true">Hesap</span></button>`;
// [tuş, ekran okuyucu adı, sınıf, yazı]
const HSKEYS = [['C', 'temizle', 'c'], ['(', 'parantez aç', 'op'], [')', 'parantez kapa', 'op'], ['∥', 'paralel', 'op'], ['÷', 'bölü', 'op'], ['⌫', 'sil', 'c', line24('<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>')],
  ['7'], ['8'], ['9'], ['×', 'çarpı', 'op'], ['√', 'karekök', 'fn'], ['²', 'kare', 'fn', 'x²'],
  ['4'], ['5'], ['6'], ['−', 'eksi', 'op'], ['π', 'pi', 'fn'], ['inv', 'bir bölü x', 'fn', '1/x'],
  ['1'], ['2'], ['3'], ['+', 'artı', 'op'], ['e', 'çarpı on üzeri', 'fn', '×10ⁿ'], ['^', 'üssü', 'fn', 'x<sup>y</sup>'],
  ['0'], [',', 'virgül'], ['lt', 'imleci sola al', 'op', line24('<path d="M15 5l-7 7 7 7"/>')], ['rt', 'imleci sağa al', 'op', line24('<path d="M9 5l7 7-7 7"/>')], ['=', 'eşittir', 'eq w2']];
const hsKeyHtml = ([k, l, c = '', x = k]) => `<button type="button" class="hk ${c}" data-k="${k}"${l ? ` aria-label="${l}"` : ''}>${x}</button>`;

  var HS = null;
  var hs = null;
  var HSOP = /^[+−×÷∥]$/;
  var HS_BASE = ['Ω', 'V', 'A', 'F', 'H', 'W', 's', 'Hz', 'Wh', 'Ah', 'C', 'VA'];
  var HS_PF = { p: 1e-12, n: 1e-9, 'µ': 1e-6, m: 1e-3, k: 1e3, M: 1e6, G: 1e9 };
  var HSKB = { ArrowLeft: 'lt', ArrowRight: 'rt', Enter: '=', '=': '=', Backspace: '⌫', Delete: 'C', '.': ',', '-': '−', '*': '×', x: '×', X: '×', '/': '÷', ':': '÷', '|': '∥', E: 'e', K: 'k', u: 'µ', 'μ': 'µ' };
  var hsUnit = function () { var c = _getC(); var u = c && c.q && c.q.u || '', f = HS_PF[u[0]]; return f && HS_BASE.includes(u.slice(1)) ? [f, u] : null; };
  var hsOut = function (v) { if (v === undefined) v = HS.v; var u = hsUnit(); return u && /[pnµmkMG]/.test(HS.t.join('')) ? [v / u[0], u[1]] : [v, '']; };
  function hsFlash(b) { b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); clearTimeout(b._t); b._t = setTimeout(function () { b.classList.remove('on'); }, 140); }

  function hsOpen() {
    var c = _getC();
    var id = c && c.queue ? c.queue[0] : null, b = $('#hsb', document);
    if (!HS || HS.id !== id) HS = { id: id, t: [], c: 0, hist: [], v: NaN, done: false };
    hs.hidden = false; hs.style.transform = ''; hsTab = false;
    if (b) b.setAttribute('aria-expanded', 'true');
    hsDraw();
    document.documentElement.classList.add('hson');
    document.documentElement.style.setProperty('--hsh', hs.offsetHeight + 'px');
    hs.focus({ preventScroll: true });
    var numEl = $('.num', document);
    if (numEl) numEl.scrollIntoView({ block: 'nearest' });
  }

  function hsClose(back) {
    if (back === undefined) back = true;
    if (!hs || hs.hidden) return;
    hs.hidden = true; document.documentElement.classList.remove('hson');
    var b = $('#hsb', document); if (b) { b.setAttribute('aria-expanded', 'false'); if (back) b.focus({ preventScroll: true }); }
  }

  function hsDraw() {
    var h = HS, e = h.t.join(''), v = h.done ? h.v : calc(e), ok = Number.isFinite(v), x = $('#hse', hs), r = $('#hsr', hs), hh = $('#hsh', hs);
    x.innerHTML = e ? hsRender(h.t, h.c, !h.done) : '<span class="ph">0</span>';
    var cr = $('.cr', x);
    if (!cr) x.scrollLeft = 1e6; else { var a = x.getBoundingClientRect(), b = cr.getBoundingClientRect(); if (b.right > a.right - 8) x.scrollLeft += b.right - a.right + 8; else if (b.left < a.left + 8) x.scrollLeft -= a.left + 8 - b.left; }
    $('#hsp', hs).textContent = !h.done && ok ? '= ' + hsPlain(v) : '';
    r.textContent = h.done ? ok ? '= ' + hsPlain(v) : Number.isNaN(v) ? 'Hata' : 'Tanımsız' : ''; r.classList.toggle('err', h.done && !ok);
    var si = ok ? hsSI(v) : ''; $('#hss', hs).textContent = si !== hsPlain(v) ? si : '';
    $('#hsw', hs).disabled = !ok;
    var outPair = ok ? hsOut(v) : [0, ''], w = outPair[0], wu = outPair[1];
    $('#hsw', hs).textContent = wu ? ('Cevaba yaz: ' + hsN(w) + ' ' + wu) : 'Cevaba yaz';
    var hl = h.hist.map(function (y, i) { return '<button type="button" class="hhi" data-h="' + i + '" aria-label="' + esc(y.e) + ' eşittir ' + hsPlain(y.v) + ', sonucu kullan">' + hsPretty(y.e) + ' = <b>' + hsPlain(y.v) + '</b></button>'; }).join('') || '<p class="note">Son 3 hesabın burada durur.</p>';
    if (hh._h !== hl) hh.innerHTML = hh._h = hl;
  }

  function hsEq() {
    var h = HS, e = h.t.join(''); if (!e) return;
    h.v = calc(e); h.done = true;
    if (Number.isFinite(h.v) && (!h.hist[0] || h.hist[0].e !== e)) h.hist = [{ e: e, v: h.v }].concat(h.hist).slice(0, 3);
  }

  function hsKey(k) {
    var h = HS, t = h.t;
    sndCall(k === '=' ? 'esit' : 'tus'); _buzz(5);
    if (k === 'lt' || k === 'rt') {
      if (h.done) { h.done = false; h.c = t.length; }
      h.c = Math.max(0, Math.min(t.length, h.c + (k === 'lt' ? -1 : 1))); return hsDraw();
    }
    if (h.done && k !== '=') {
      h.done = false;
      if (k !== '⌫') { t.length = 0; if (!/^[\d,(π√C]$/.test(k) && Number.isFinite(h.v)) t.push(hsTok(h.v)); }
      h.c = t.length;
    }
    h.c = Math.max(0, Math.min(t.length, h.c == null ? t.length : h.c));
    var xo = hsExpOpen(t, h.c), xe = xo >= 0 ? hsExp(t, h.c) : -1, inPow = xo >= 0 && t[xo] === '^('; 
    var prevTk = t[h.c - 1] || '';
    if (xe >= 0 && !/^[\d,⌫C=]$|^inv$|^e$|^\^$/.test(k) && !(k === '−' && prevTk.endsWith('^(')) && !(inPow && /^[(π√]$/.test(k))) h.c = xe + 1;
    var ins = function () { var args = [h.c, 0].concat([].slice.call(arguments)); t.splice.apply(t, args); h.c += arguments.length; };
    var L = t[h.c - 1] || '', open = /^$|[(√^]$/.test(L) || HSOP.test(L);
    if (/^\d$/.test(k)) ins(k);
    else if (k === ',') { var a = h.c, b = h.c; while (a && /^[\d,]+$/.test(t[a - 1])) a--; while (b < t.length && /^[\d,]+$/.test(t[b])) b++; var run = t.slice(a, b).join(''); if (!run.includes(',')) { if (h.c > a) ins(','); else ins('0', ','); } }
    else if (HSOP.test(k)) { if (k === '−' ? !/[−+]$/.test(L) : !open) ins(k); else if (HSOP.test(L) && !(k === '−' && /[×÷∥]/.test(L))) t[h.c - 1] = k; }
    else if (k === '(' || k === 'π' || k === '√') ins(k);
    else if (k === ')') { if (!open && t.filter(function (y) { return y.endsWith('('); }).length > t.filter(function (y) { return y === ')'; }).length) ins(k); }
    else if (k === '²' || Object.prototype.hasOwnProperty.call(SIP, k)) { if (!open) { if (Object.hasOwn(SIP, L) && k !== '²') t[h.c - 1] = k; else ins(k); } }
    else if (k === 'e') { if (xe < 0) { if (open) ins('1'); ins('×10^(', ')'); h.c--; } }
    else if (k === '^') { if (xe < 0 && !open) { ins('^(', ')'); h.c--; } }
    else if (k === 'inv') { if (t.length) { t.splice.apply(t, [0, t.length, '1', '÷', '('].concat(t, [')'])); h.c = t.length; } }
    else if (k === '⌫') { if (h.c) {
      var y = t[h.c - 1];
      if (y === ')' && hsExp(t, h.c - 1) === h.c - 1) h.c--;
      else if (y === '×10^(' || y === '^(') { var z = hsExp(t, h.c); t.splice(z, 1); t.splice(--h.c, 1); }
      else t.splice(--h.c, 1);
    } }
    else if (k === 'C') { t.length = 0; h.c = 0; h.v = NaN; }
    else if (k === '=') hsEq();
    hsDraw();
  }

  function hsWrite() {
    if (!HS.done) hsEq();
    var v = hsOut()[0], n = $('#n', document); hsDraw(); if (!Number.isFinite(v) || !n) return;
    n.value = hsN(v); n.dispatchEvent(new Event('input')); _buzz(8);
    hsClose(false); n.focus();
  }

  var hsY = null, hsTab = false, bound = false;
  function init(opts) {
    opts = opts || {};
    if (opts.getC) _getC = opts.getC;
    if (opts.buzz) _buzz = opts.buzz;
    if (opts.snd) _snd = opts.snd;
    if (!hs && typeof document !== 'undefined' && document.body) {
      document.body.insertAdjacentHTML('beforeend', '<section id="hs" class="hs" role="dialog" aria-labelledby="hst" tabindex="-1" hidden><div class="hsg" aria-hidden="true"><i></i></div>' +
        '<header><h2 id="hst">Hesap makinesi</h2><button type="button" class="btn" id="hsw">Cevaba yaz</button><button type="button" class="hsc" id="hsx" aria-label="Kapat">' + iconX + '</button></header>' +
        '<div class="hsd"><div class="hse" id="hse" role="textbox" aria-readonly="true" aria-label="İşlem"></div><div class="hsv"><span id="hsp" aria-hidden="true"></span><output id="hsr" aria-live="polite"></output><span id="hss"></span></div></div>' +
        '<div class="hsh" id="hsh" role="group" aria-label="Son hesaplar"></div>' +
        '<div class="hsk si" role="group" aria-label="SI önekleri">' + [['G', 'giga'], ['M', 'mega'], ['k', 'kilo'], ['m', 'mili'], ['µ', 'mikro'], ['n', 'nano'], ['p', 'piko']].map(function (x) { return hsKeyHtml([x[0], x[1], 'pf']); }).join('') + '</div>' +
        '<div class="hsk" role="group" aria-label="Tuşlar">' + HSKEYS.map(hsKeyHtml).join('') + '</div></section>');
      hs = document.getElementById('hs');
      root.hs = hs;
    }
    if (!bound && hs) {
      bound = true;
      hs.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.k) { if (!e.detail) hsFlash(b); hsKey(b.dataset.k); }
        else if (b.dataset.h) { var v = HS.hist[+b.dataset.h].v, t = HS.t; HS.c = Math.min(HS.c == null ? t.length : HS.c, t.length); var L = t[HS.c - 1] || ''; sndCall('tus'); _buzz(5);
          if (HS.done || !(/[(√^]$/.test(L) || HSOP.test(L))) { t.length = 0; HS.c = 0; } t.splice(HS.c, 0, hsTok(v)); HS.c++; HS.done = false; hsDraw(); }
        else if (b.id === 'hsx') hsClose();
        else if (b.id === 'hsw') hsWrite();
      };
      $('#hse', hs).onclick = function (e) {
        var h = HS, t = h.t; if (!t.length) return;
        var sp = e.target.closest && e.target.closest('[data-i]'), x = $('#hse', hs);
        if (sp) { var r = sp.getBoundingClientRect(); h.c = +sp.dataset.i + (e.clientX > r.left + r.width / 2 ? 1 : 0); }
        else { var f = x.querySelector('[data-i]'); h.c = f && e.clientX < f.getBoundingClientRect().left ? 0 : t.length; }
        h.done = false; _buzz(5); hsDraw();
      };
      hs.onpointerdown = function (e) {
        hsTab = false;
        var k = e.target.closest('.hk'); if (k) return hsFlash(k);
        if (e.target.closest('button') || !e.target.closest('.hsg,header')) return;
        hsY = e.clientY; hs.setPointerCapture(e.pointerId);
      };
      hs.onpointermove = function (e) { if (hsY !== null) hs.style.transform = 'translateY(' + Math.max(0, e.clientY - hsY) + 'px)'; };
      hs.onpointerup = hs.onpointercancel = function (e) { if (hsY === null) return; var d = e.clientY - hsY; hsY = null; hs.style.transform = ''; if (d > 70 && e.type === 'pointerup') hsClose(); };
      root.addEventListener('keydown', function (e) {
        if (!hs || hs.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Tab') hsTab = true;
        if (e.key === 'Escape') { e.preventDefault(); return hsClose(); }
        if ((e.target.closest && e.target.closest('input,textarea,select')) || ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('button,a') && (!hs.contains(e.target) || hsTab))) return;
        var k = Object.prototype.hasOwnProperty.call(HSKB, e.key) ? HSKB[e.key] : e.key;
        var b = hs.querySelector('.hk[data-k="' + CSS.escape(k) + '"]');
        if (!b) return;
        e.preventDefault(); hsFlash(b); hsKey(k);
      });
    }
  }

  Object.defineProperty(root, 'HS', { configurable: true, get: function () { return HS; }, set: function (v) { HS = v; } });
  Object.assign(root, {
    calc: calc, hsN: hsN, hsSci: hsSci, hsPlain: hsPlain, hsSI: hsSI, hsTok: hsTok,
    hsPretty: hsPretty, hsRender: hsRender, hsExpOpen: hsExpOpen, hsExp: hsExp,
    HSB: HSB, HSKEYS: HSKEYS, hsOpen: hsOpen, hsClose: hsClose
  });
  root.PirilCalc = { init: init, calc: calc, hsSI: hsSI, hsPlain: hsPlain, hsN: hsN, hsOpen: hsOpen, hsClose: hsClose };
})(typeof window !== 'undefined' ? window : globalThis);
