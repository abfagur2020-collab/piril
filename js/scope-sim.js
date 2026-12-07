/**
 * PirilScope — Canlı SVG Mini Osiloskop & Dalga Şekli Simülatörü (Hafta 3 / P1-P2)
 * Buck Dönüştürücü (CCM/DCM), RC Basamak Yanıtı ve Op-Amp Kırpma (Clipping) laboratuvarı.
 */
(function (root) {
  'use strict';

  function clamp(val, min, max) {
    var n = Number(val);
    if (!isFinite(n)) return min;
    return n < min ? min : (n > max ? max : n);
  }
  function round(val, digits) {
    var p = Math.pow(10, digits == null ? 3 : digits);
    return Math.round(val * p) / p;
  }

  function calcBuck(vin, dutyPct, fKhz, lUh, iLoadA) {
    var vIn = Math.max(0, Number(vin) || 0);
    var dPct = clamp(dutyPct, 5, 95);
    var D = dPct / 100;
    var fK = Math.max(1, Number(fKhz) || 1);
    var fSw = fK * 1e3;
    var lMicro = Math.max(1, Number(lUh) || 1);
    var L = lMicro * 1e-6;
    var iLoad = Math.max(0.05, Number(iLoadA) || 0.05);

    var vout = vIn * D;
    var deltaIL = ((vIn - vout) * D) / (fSw * L);
    var ccm = iLoad >= deltaIL / 2;
    var iMin = ccm ? Math.max(0, iLoad - deltaIL / 2) : 0;
    var iPeak = ccm ? (iLoad + deltaIL / 2) : Math.sqrt(2 * iLoad * deltaIL);

    var cycles = 3, periodUs = 1e6 / fSw, samplesPerCycle = 32, points = [];
    var d2 = ccm ? (1 - D) : (iPeak > 0 && vout > 0 ? Math.min(1 - D, (L * iPeak * fSw) / vout) : 0);
    for (var c = 0; c < cycles; c++) {
      for (var s = 0; s <= samplesPerCycle; s++) {
        var frac = s / samplesPerCycle;
        var iL, vSw;
        if (frac <= D) {
          iL = iMin + (iPeak - iMin) * (frac / D);
          vSw = vIn;
        } else if (ccm) {
          iL = iPeak - (iPeak - iMin) * ((frac - D) / (1 - D));
          vSw = 0;
        } else {
          var off = frac - D;
          if (d2 > 0 && off <= d2) { iL = iPeak * (1 - off / d2); vSw = 0; }
          else { iL = 0; vSw = vout; }
        }
        points.push({ tUs: round((c + frac) * periodUs, 3), iL: round(Math.max(0, iL), 3), vSw: round(vSw, 2) });
      }
    }
    return {
      vin: vIn, dutyPct: dPct, duty: round(D, 3), fKhz: fK, lUh: lMicro, iLoadA: iLoad,
      vout: round(vout, 2), deltaIL: round(deltaIL, 3), ccm: ccm, mode: ccm ? 'CCM' : 'DCM',
      iPeak: round(iPeak, 3), iMin: round(iMin, 3), periodUs: round(periodUs, 2), points: points
    };
  }

  function calcRcStep(vin, rOhm, cUf, sampleCount) {
    var vIn = Math.max(0.5, Number(vin) || 0.5);
    var R = Math.max(10, Number(rOhm) || 10);
    var cMicro = Math.max(0.001, Number(cUf) || 0.001);
    var C = cMicro * 1e-6;
    var count = typeof sampleCount === 'number' && sampleCount >= 10 ? Math.floor(sampleCount) : 80;
    var tau = R * C, fiveTau = 5 * tau, fc = 1 / (2 * Math.PI * tau);
    var points = [];
    for (var i = 0; i <= count; i++) {
      var t = (fiveTau * i) / count;
      points.push({ t: t, tMs: round(t * 1000, 3), vc: round(vIn * (1 - Math.exp(-t / tau)), 3) });
    }
    return { vin: vIn, rOhm: R, cUf: cMicro, tau: tau, tauMs: round(tau * 1000, 3), fiveTau: fiveTau, fiveTauMs: round(fiveTau * 1000, 3), fc: round(fc, 2), points: points };
  }

  function calcOpAmpClip(vinPeak, gain, vcc, sampleCount) {
    var vInPk = Math.max(0.1, Number(vinPeak) || 0.1);
    var av = Number(gain); if (!isFinite(av)) av = 1;
    var vRail = Math.max(1, Math.abs(Number(vcc) || 1));
    var count = typeof sampleCount === 'number' && sampleCount >= 16 ? Math.floor(sampleCount) : 96;
    var voutIdealPeak = vInPk * av;
    var clipped = Math.abs(voutIdealPeak) > vRail;
    var voutPeak = clipped ? (voutIdealPeak < 0 ? -vRail : vRail) : voutIdealPeak;
    var points = [];
    for (var i = 0; i <= count; i++) {
      var ph = (i / count) * 4 * Math.PI;
      var vin = vInPk * Math.sin(ph);
      var vIdeal = vin * av;
      var vOut = clamp(vIdeal, -vRail, vRail);
      points.push({ phase: round(ph, 3), vin: round(vin, 3), vIdeal: round(vIdeal, 3), vOut: round(vOut, 3), isClipped: Math.abs(vIdeal) > vRail });
    }
    return { vinPeak: vInPk, gain: av, vcc: vRail, voutIdealPeak: round(voutIdealPeak, 2), voutPeak: round(voutPeak, 2), clipped: clipped, points: points };
  }

  function gridSVG(w, h) {
    var out = [];
    for (var c = 1; c < 10; c++) out.push('<line x1="' + round(w * c / 10, 1) + '" y1="0" x2="' + round(w * c / 10, 1) + '" y2="' + h + '" stroke="rgba(111,215,154,.16)" stroke-width="1"/>');
    for (var r = 1; r < 6; r++) out.push('<line x1="0" y1="' + round(h * r / 6, 1) + '" x2="' + w + '" y2="' + round(h * r / 6, 1) + '" stroke="rgba(111,215,154,' + (r === 3 ? '.35' : '.16') + ')" stroke-width="1"/>');
    return out.join('');
  }

  function polyline(vals, w, h, pad, yMin, yMax) {
    var span = Math.max(1e-6, yMax - yMin), uh = h - pad * 2, n = vals.length;
    return vals.map(function (v, i) {
      var x = n > 1 ? (i / (n - 1)) * w : 0;
      var y = h - pad - ((v - yMin) / span) * uh;
      return round(x, 1) + ',' + round(y, 1);
    }).join(' ');
  }

  function renderScopeHTML(initialTab) {
    var tab = initialTab === 'rc' || initialTab === 'opamp' ? initialTab : 'buck';
    return [
      '<div class="ps-root" data-ps-root data-ps-active="' + tab + '">',
      '  <div class="pt-tabs" role="tablist">',
      '    <button type="button" class="pt-tab' + (tab === 'buck' ? ' is-active' : '') + '" data-ps-tab="buck">Buck Akım</button>',
      '    <button type="button" class="pt-tab' + (tab === 'rc' ? ' is-active' : '') + '" data-ps-tab="rc">RC Basamak</button>',
      '    <button type="button" class="pt-tab' + (tab === 'opamp' ? ' is-active' : '') + '" data-ps-tab="opamp">Op-Amp Kırpma</button>',
      '  </div>',
      '  <div class="ps-screen"><svg class="ps-svg" viewBox="0 0 360 180" data-ps-svg aria-label="Canlı osiloskop dalga şekli"></svg></div>',
      '  <div class="ps-metrics" data-ps-metrics></div>',
      '  <div class="ps-ctrls" data-ps-ctrl="buck"' + (tab === 'buck' ? '' : ' hidden') + '>',
      '    <label class="ps-sl"><span>Vin: <b data-ps-v="b-vin">12 V</b></span><input type="range" min="5" max="48" step="1" value="12" data-ps-in="b-vin"></label>',
      '    <label class="ps-sl"><span>Görev D: <b data-ps-v="b-duty">40%</b></span><input type="range" min="10" max="90" step="5" value="40" data-ps-in="b-duty"></label>',
      '    <label class="ps-sl"><span>Bobin L: <b data-ps-v="b-l">47 µH</b></span><input type="range" min="10" max="220" step="10" value="47" data-ps-in="b-l"></label>',
      '    <label class="ps-sl"><span>Yük I: <b data-ps-v="b-il">1.0 A</b></span><input type="range" min="0.2" max="3.0" step="0.2" value="1.0" data-ps-in="b-il"></label>',
      '  </div>',
      '  <div class="ps-ctrls" data-ps-ctrl="rc"' + (tab === 'rc' ? '' : ' hidden') + '>',
      '    <label class="ps-sl"><span>Vin: <b data-ps-v="r-vin">5 V</b></span><input type="range" min="1" max="15" step="1" value="5" data-ps-in="r-vin"></label>',
      '    <label class="ps-sl"><span>R: <b data-ps-v="r-r">10 kΩ</b></span><input type="range" min="1" max="100" step="1" value="10" data-ps-in="r-r"></label>',
      '    <label class="ps-sl"><span>C: <b data-ps-v="r-c">1.0 µF</b></span><input type="range" min="0.1" max="10" step="0.1" value="1.0" data-ps-in="r-c"></label>',
      '  </div>',
      '  <div class="ps-ctrls" data-ps-ctrl="opamp"' + (tab === 'opamp' ? '' : ' hidden') + '>',
      '    <label class="ps-sl"><span>Vin Tepe: <b data-ps-v="o-vin">1.5 V</b></span><input type="range" min="0.5" max="5" step="0.5" value="1.5" data-ps-in="o-vin"></label>',
      '    <label class="ps-sl"><span>Kazanç Av: <b data-ps-v="o-av">6×</b></span><input type="range" min="1" max="15" step="1" value="6" data-ps-in="o-av"></label>',
      '    <label class="ps-sl"><span>Besleme ±Vcc: <b data-ps-v="o-vcc">10 V</b></span><input type="range" min="3" max="15" step="1" value="10" data-ps-in="o-vcc"></label>',
      '  </div>',
      '</div>'
    ].join('');
  }

  function bindScope(container) {
    if (!container) return;
    var rootEl = container.querySelector('[data-ps-root]') || container;
    var active = rootEl.getAttribute('data-ps-active') || 'buck';
    function qs(s) { return rootEl.querySelector(s); }
    function qsa(s) { return Array.prototype.slice.call(rootEl.querySelectorAll(s)); }

    function draw() {
      var svg = qs('[data-ps-svg]'), met = qs('[data-ps-metrics]');
      var w = 360, h = 180, pad = 16;
      if (active === 'buck') {
        var vin = +qs('[data-ps-in="b-vin"]').value, duty = +qs('[data-ps-in="b-duty"]').value;
        var l = +qs('[data-ps-in="b-l"]').value, il = +qs('[data-ps-in="b-il"]').value;
        qs('[data-ps-v="b-vin"]').textContent = vin + ' V';
        qs('[data-ps-v="b-duty"]').textContent = duty + '%';
        qs('[data-ps-v="b-l"]').textContent = l + ' µH';
        qs('[data-ps-v="b-il"]').textContent = il.toFixed(1) + ' A';
        var b = calcBuck(vin, duty, 100, l, il);
        var yMax = Math.max(1, b.iPeak * 1.25);
        var ptsI = polyline(b.points.map(function (p) { return p.iL; }), w, h, pad, 0, yMax);
        var ptsV = polyline(b.points.map(function (p) { return (p.vSw / Math.max(1, vin)) * yMax * 0.45; }), w, h, pad, 0, yMax);
        svg.innerHTML = gridSVG(w, h)
          + '<polyline fill="none" stroke="rgba(246,185,50,.45)" stroke-width="1.4" points="' + ptsV + '"/>'
          + '<polyline fill="none" stroke="#6fd79a" stroke-width="2.4" points="' + ptsI + '"/>';
        met.innerHTML = '<span>Vout: <b>' + b.vout + ' V</b></span><span>ΔIL: <b>' + b.deltaIL + ' A</b></span><span>Mod: <b>' + b.mode + '</b></span><span>Ipeak: <b>' + b.iPeak + ' A</b></span>';
      } else if (active === 'rc') {
        var rv = +qs('[data-ps-in="r-vin"]').value, rk = +qs('[data-ps-in="r-r"]').value, cu = +qs('[data-ps-in="r-c"]').value;
        qs('[data-ps-v="r-vin"]').textContent = rv + ' V';
        qs('[data-ps-v="r-r"]').textContent = rk + ' kΩ';
        qs('[data-ps-v="r-c"]').textContent = cu.toFixed(1) + ' µF';
        var r = calcRcStep(rv, rk * 1000, cu);
        var pts = polyline(r.points.map(function (p) { return p.vc; }), w, h, pad, 0, rv * 1.1);
        var x1 = round(w / 5, 1), y1 = round(h - pad - (0.632 / 1.1) * (h - 2 * pad), 1);
        svg.innerHTML = gridSVG(w, h)
          + '<line x1="' + x1 + '" y1="0" x2="' + x1 + '" y2="' + h + '" stroke="#f6b932" stroke-dasharray="4 3" stroke-width="1.2"/>'
          + '<polyline fill="none" stroke="#6fd79a" stroke-width="2.6" points="' + pts + '"/>'
          + '<circle cx="' + x1 + '" cy="' + y1 + '" r="4" fill="#f6b932"/>';
        met.innerHTML = '<span>τ: <b>' + r.tauMs + ' ms</b></span><span>5τ: <b>' + r.fiveTauMs + ' ms</b></span><span>fc: <b>' + r.fc + ' Hz</b></span>';
      } else {
        var ov = +qs('[data-ps-in="o-vin"]').value, av = +qs('[data-ps-in="o-av"]').value, vcc = +qs('[data-ps-in="o-vcc"]').value;
        qs('[data-ps-v="o-vin"]').textContent = ov.toFixed(1) + ' V';
        qs('[data-ps-v="o-av"]').textContent = av + '×';
        qs('[data-ps-v="o-vcc"]').textContent = '±' + vcc + ' V';
        var o = calcOpAmpClip(ov, av, vcc);
        var lim = Math.max(vcc * 1.25, Math.abs(o.voutIdealPeak) * 1.05);
        var ptsIn = polyline(o.points.map(function (p) { return p.vin; }), w, h, pad, -lim, lim);
        var ptsOut = polyline(o.points.map(function (p) { return p.vOut; }), w, h, pad, -lim, lim);
        var yTop = round(h - pad - ((vcc + lim) / (2 * lim)) * (h - 2 * pad), 1);
        var yBot = round(h - pad - ((-vcc + lim) / (2 * lim)) * (h - 2 * pad), 1);
        svg.innerHTML = gridSVG(w, h)
          + '<line x1="0" y1="' + yTop + '" x2="' + w + '" y2="' + yTop + '" stroke="#ff7657" stroke-dasharray="4 3" stroke-width="1.2"/>'
          + '<line x1="0" y1="' + yBot + '" x2="' + w + '" y2="' + yBot + '" stroke="#ff7657" stroke-dasharray="4 3" stroke-width="1.2"/>'
          + '<polyline fill="none" stroke="rgba(246,185,50,.6)" stroke-width="1.6" points="' + ptsIn + '"/>'
          + '<polyline fill="none" stroke="' + (o.clipped ? '#ff7657' : '#6fd79a') + '" stroke-width="2.5" points="' + ptsOut + '"/>';
        met.innerHTML = '<span>İdeal: <b>±' + Math.abs(o.voutIdealPeak) + ' V</b></span><span>Çıkış: <b>±' + Math.abs(o.voutPeak) + ' V</b></span><span>Durum: <b>' + (o.clipped ? 'KIRPILIYOR (Doyum)' : 'Doğrusal') + '</b></span>';
      }
    }

    qsa('[data-ps-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        active = b.getAttribute('data-ps-tab');
        qsa('[data-ps-tab]').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        qsa('[data-ps-ctrl]').forEach(function (c) { c.hidden = c.getAttribute('data-ps-ctrl') !== active; });
        draw();
      });
    });
    qsa('[data-ps-in]').forEach(function (i) { i.addEventListener('input', draw); });
    draw();
  }

  var api = { calcBuck: calcBuck, calcRcStep: calcRcStep, calcOpAmpClip: calcOpAmpClip, renderScopeHTML: renderScopeHTML, bindScope: bindScope };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilScope = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this)));
