/**
 * Osiloskobun ek devreleri: boost, DC motor (yarım köprü PWM), MOSFET kapı sürme, ön şarj.
 * js/scope-sim.js içindeki DEVRE kaydına eklenir; js/dalga-mulakat.js kullanır. hesap() ham, yuvarlanmamış değer verir.
 */
(function (root) {
  'use strict';
  var S = root.PirilScope || (typeof require === 'function' ? require('./scope-sim.js') : null);
  var W = S.W, H = S.H, yol = S.yol, yazi = S.yazi;
  function r1(x) { return Math.round(x * 10) / 10; }
  function ek(h) { return String(h).replace('.', ','); }

  /* Boost, ideal elemanlar, sabit yük akımı. DCM'de diyot akımının ortalaması yüke eşittir: Iy = Vin²D² / (2·f·L·(Vo − Vin)). */
  function boost(v) {
    var Vin = v['y-vin'], D = v['y-duty'] / 100, f = v['y-f'] * 1e3, L = v['y-l'] * 1e-6, Iy = v['y-il'];
    var di = Vin * D / (f * L), vo = Vin / (1 - D), ort = Iy / (1 - D), ccm = ort >= di / 2, d2 = 1 - D;
    if (!ccm) { vo = Vin + Vin * Vin * D * D / (2 * f * L * Iy); d2 = D * Vin / (vo - Vin); ort = di / 2 * (D + d2); }
    return { vout: vo, di: di, iort: ort, ipk: ccm ? ort + di / 2 : di, imin: ccm ? ort - di / 2 : 0, ccm: ccm ? 1 : 0, d2: d2, D: D };
  }
  S.DEVRE.boost = {
    ayar: [['y-vin', 'Giriş (Vin)', 5, 24, 0.5, 12, 1, ' V'], ['y-duty', 'Görev oranı (D)', 10, 80, 0.5, 50, 1, '', '%'], ['y-l', 'Bobin (L)', 10, 220, 1, 50, 0, ' µH'], ['y-il', 'Yük akımı', 0.1, 3, 0.02, 1, 2, ' A'], ['y-f', 'Frekans (fSw)', 50, 400, 2, 100, 0, ' kHz']],
    hesap: boost,
    tepe: function (v) { var b = boost(v); return { bi: b.ipk, bv: b.vout }; },
    sahne: function (v, o) {
      var b = boost(v), T = W / 3, A = [], B = [], c, x, yi = function (q) { return 128 - q / o.bi.v * 100; }, yv = function (q) { return 188 - q / o.bv.v * 36; };
      for (c = 0; c < 3; c++) {
        x = c * T;
        A.push([x, yi(b.imin)], [x + b.D * T, yi(b.ipk)], [x + (b.D + b.d2) * T, yi(b.imin)]);
        B.push([x, yv(0)], [x + b.D * T, yv(0)], [x + b.D * T, yv(b.vout)], [x + (b.D + b.d2) * T, yv(b.vout)]);
        if (!b.ccm) { A.push([x + T, yi(0)]); B.push([x + (b.D + b.d2) * T, yv(v['y-vin'])], [x + T, yv(v['y-vin'])]); }
        B.push([x + T, yv(0)]);
      }
      return { a: yol(A), b: yol(B), l1: 'M0 ' + r1(yi(b.iort)) + 'H' + W, l2: '', n: null, kirp: false, y2: 146,
        t1: 'Bobin akımı · ekran 0–' + ek(o.bi.h) + ' A', t2: 'Anahtar gerilimi · 3 dönem ' + yazi(3000 / v['y-f'], 1) + ' µs',
        m: { vout: yazi(b.vout, 2) + ' V', di: yazi(b.di, 2) + ' A', iort: yazi(b.iort, 2) + ' A', ipk: yazi(b.ipk, 2) + ' A', mod: b.ccm ? 'CCM' : 'DCM' } };
    }
  };

  /* Fırçalı DC motor, yarım köprü PWM (akım hep sürekli), kalıcı durum. Ra = 0,5 Ω, Ke = 0,01 V/(dev/dk). Akımı yük torku belirler. */
  var RA = 0.5, KE = 0.01;
  function motor(v) {
    var V = v['m-v'], D = v['m-duty'] / 100, I = v['m-i'], f = v['m-f'] * 1e3, L = v['m-l'] * 1e-3, E = V * D - I * RA;
    return { ort: V * D, E: E, hiz: E / KE, di: V * D * (1 - D) / (f * L), kalkis: V * D / RA, D: D };
  }
  S.DEVRE.motor = {
    RA: RA, KE: KE,
    ayar: [['m-v', 'Besleme', 12, 60, 1, 24, 0, ' V'], ['m-duty', 'Görev oranı (D)', 10, 95, 0.5, 50, 1, '', '%'], ['m-i', 'Yük akımı', 1, 12, 0.1, 4, 1, ' A'], ['m-f', 'PWM frekansı', 4, 60, 0.5, 20, 1, ' kHz'], ['m-l', 'Toplam endüktans', 0.2, 2, 0.01, 0.5, 2, ' mH']],
    hesap: motor,
    tepe: function (v) { return { mi: v['m-i'] + motor(v).di / 2, mv: v['m-v'] }; },
    sahne: function (v, o) {
      var m = motor(v), I = v['m-i'], T = W / 3, A = [], B = [], c, x, yi = function (q) { return Math.min(136, 128 - q / o.mi.v * 100); }, yv = function (q) { return 188 - q / o.mv.v * 36; };
      for (c = 0; c < 3; c++) {
        x = c * T;
        A.push([x, yi(I - m.di / 2)], [x + m.D * T, yi(I + m.di / 2)], [x + T, yi(I - m.di / 2)]);
        B.push([x, yv(0)], [x, yv(v['m-v'])], [x + m.D * T, yv(v['m-v'])], [x + m.D * T, yv(0)], [x + T, yv(0)]);
      }
      return { a: yol(A), b: yol(B), l1: 'M0 ' + r1(yi(I)) + 'H' + W, l2: '', n: null, kirp: false, y2: 146,
        t1: 'Motor akımı · ekran 0–' + ek(o.mi.h) + ' A', t2: 'Motor gerilimi · 3 dönem ' + yazi(3000 / v['m-f'], 0) + ' µs',
        m: { hiz: yazi(m.hiz, 0) + ' d/dk', di: yazi(m.di, 2) + ' A', kalkis: yazi(m.kalkis, 1) + ' A', ortv: yazi(m.ort, 1) + ' V' } };
    }
  };

  /* MOSFET açılışı: kapı RC ile platoya (5 V) dolar, plato Qgd boşalana dek sürer, sonra sürücü gerilimine çıkar.
   * V_DS plato boyunca doğrusal düşer. Kayıp yalnız bu geçişin (açma + kapama eşit) kaybıdır. Yük akımı 10 A. */
  var VP = 5, CGS = 3e-9, IY = 10;
  function kapi(v) {
    var Vs = v['g-v'], R = v['g-r'], Q = v['g-qgd'] * 1e-9, Ig = (Vs - VP) / R, t2 = Q / Ig, t1 = R * CGS * Math.log(Vs / (Vs - VP));
    return { gecis: t2 * 1e9, dvdt: v['g-bus'] / (t2 * 1e9), kayip: v['g-bus'] * IY * t2 * v['g-f'] * 1e3, igpk: Vs / R, t1: t1 * 1e9, t3: 4 * R * CGS * 1e9 };
  }
  S.DEVRE.kapi = {
    ayar: [['g-r', 'Kapı direnci (toplam)', 2, 40, 0.5, 10, 1, ' Ω'], ['g-v', 'Sürücü gerilimi', 8, 15, 0.1, 12, 1, ' V'], ['g-qgd', 'Qgd', 5, 60, 0.5, 20, 1, ' nC'], ['g-bus', 'Bara', 12, 100, 1, 48, 0, ' V'], ['g-f', 'Frekans (fSw)', 20, 300, 2, 100, 0, ' kHz']],
    hesap: kapi,
    tepe: function (v) { var k = kapi(v); return { gt: k.t1 + k.gecis + k.t3, gv: 15, gb: v['g-bus'] }; },
    sahne: function (v, o) {
      var k = kapi(v), Vs = v['g-v'], tc = v['g-r'] * CGS * 1e9, A = [], X = function (t) { return Math.min(W, W * t / o.gt.v); }, yg = function (q) { return 184 - q / o.gv.v * 150; }, yb = function (q) { return 184 - q / o.gb.v * 150; }, i, t, son = o.gt.v;
      for (i = 0; i <= 24; i++) { t = k.t1 * i / 24; A.push([X(t), yg(Vs * (1 - Math.exp(-t / tc)))]); }
      A.push([X(k.t1 + k.gecis), yg(VP)]);
      for (i = 1; i <= 40; i++) { t = (son - k.t1 - k.gecis) * i / 40; A.push([X(k.t1 + k.gecis + t), yg(Vs - (Vs - VP) * Math.exp(-t / tc))]); }
      return { a: yol(A), b: yol([[0, yb(v['g-bus'])], [X(k.t1), yb(v['g-bus'])], [X(k.t1 + k.gecis), yb(0)], [W, yb(0)]]), l1: 'M' + r1(X(k.t1)) + ' 24V184', l2: 'M' + r1(X(k.t1 + k.gecis)) + ' 24V184', n: null, kirp: false, y2: H - 4,
        t1: 'Kalın: V_GS · ince: V_DS'.replace(/_/g, ''), t2: 'Ekran genişliği ' + ek(o.gt.h) + ' ns',
        m: { gecis: yazi(k.gecis, 1) + ' ns', dvdt: yazi(k.dvdt, 2) + ' V/ns', kayip: yazi(k.kayip, 2) + ' W', igpk: yazi(k.igpk, 2) + ' A' } };
    }
  };

  /* Ön şarj: R üzerinden DC bara kondansatörü. Dirençte ısıya dönen enerji ½CV²'dir, R'den bağımsızdır. */
  function onsarj(v) {
    var V = v['n-v'], R = v['n-r'], C = v['n-c'] * 1e-3, tau = R * C;
    return { tau: tau, t95: 3 * tau, itepe: V / R, enerji: 0.5 * C * V * V };
  }
  S.DEVRE.onsarj = {
    ayar: [['n-v', 'Batarya', 24, 120, 1, 48, 0, ' V'], ['n-r', 'Ön şarj direnci', 5, 200, 1, 50, 0, ' Ω'], ['n-c', 'Bara kondansatörü', 0.1, 5, 0.05, 1, 2, ' mF']],
    hesap: onsarj,
    tepe: function (v) { var p = onsarj(v); return { nt: 5 * p.tau, nv: v['n-v'], ni: p.itepe }; },
    sahne: function (v, o) {
      var p = onsarj(v), A = [], B = [], i, t, yv = function (q) { return 180 - q / o.nv.v * 150; }, yi = function (q) { return 180 - q / o.ni.v * 150; }, xt = Math.min(W, W * p.t95 / o.nt.v);
      for (i = 0; i <= 90; i++) { t = Math.exp(-(o.nt.v * i / 90) / p.tau); A.push([W * i / 90, yv(v['n-v'] * (1 - t))]); B.push([W * i / 90, yi(p.itepe * t)]); }
      return { a: yol(A), b: yol(B), l1: 'M' + r1(xt) + ' 24V180', l2: '', n: [r1(xt), r1(yv(v['n-v'] * (1 - Math.exp(-3))))], kirp: false, y2: H - 8,
        t1: 'Kalın: bara gerilimi · ince: akım', t2: 'Ekran genişliği ' + S.sure(o.nt.h),
        m: { t95: S.sure(p.t95), itepe: yazi(p.itepe, 2) + ' A', enerji: yazi(p.enerji, 2) + ' J', tau: S.sure(p.tau) } };
    }
  };
}(typeof globalThis !== 'undefined' ? globalThis : this));
