/**
 * Arıza masası (#ariza): devrede gizli bir arıza var, kullanıcı ölçü aletiyle bulur.
 * Bütün gerilimler coz() düğüm çözücüsünden gelir; ölçü aletinin 10 MΩ iç direnci hesaba katılır.
 */
(function (root) {
  'use strict';
  var GND = 0, ACIK = 1e12, ALET = 1e7, G = 10, BETA = 100;
  // Ağ elemanı: [tip, a, b, değer, kimlik] · R direnç · V kaynak (a: −, b: +) · D diyot/LED (a: anot) · Z zener (a: katot)
  // Q NPN: ['Q', baz, kollektör, emetör, kimlik] · O op-amp: ['O', +giriş, −giriş, çıkış, kimlik]
  var DURUM = { D: ['kapali', 'acik'], Z: ['kapali', 'acik', 'zener'], Q: ['kapali', 'aktif', 'doyum'], O: ['dogrusal', 'ust', 'alt'] };

  function gauss(A) {
    var n = A.length, i, j, k;
    for (i = 0; i < n; i++) {
      var p = i; for (j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
      var t = A[i]; A[i] = A[p]; A[p] = t;
      if (Math.abs(A[i][i]) < 1e-18) return null;
      for (j = 0; j < n; j++) if (j !== i) { var f = A[j][i] / A[i][i]; if (f) for (k = i; k <= n; k++) A[j][k] -= f * A[i][k]; }
    }
    return A.map(function (r, m) { return r[n] / r[m]; });
  }
  function carp(l) { return l.reduce(function (a, d) { var o = []; a.forEach(function (x) { d.forEach(function (y) { o.push(x.concat(y)); }); }); return o; }, [[]]); }

  /* Doğrusal olmayan elemanların bütün durumları denenir, kendisiyle tutarlı olan alınır. Dönüş: {v: düğüm → V, i: kimlik → A} ya da null. */
  function coz(net) {
    var ad = {}, n = 0, dg = net.filter(function (e) { return DURUM[e[0]]; }), kay = net.filter(function (e) { return e[0] === 'V' || e[0] === 'O'; });
    function no(x) { if (x === GND) return -1; if (!(x in ad)) ad[x] = n++; return ad[x]; }
    net.forEach(function (e) { no(e[1]); no(e[2]); if (e[0] === 'Q' || e[0] === 'O') no(e[3]); });
    var N = n + kay.length, hepsi = carp(dg.map(function (e) { return DURUM[e[0]]; })), h;
    for (h = 0; h < hepsi.length; h++) {
      var A = [], i, d = hepsi[h];
      for (i = 0; i < N; i++) { A.push(new Array(N + 1).fill(0)); if (i < n) A[i][i] = 1e-13; }
      var ek = function (r, c, x) { if (r >= 0 && c >= 0) A[r][c] += x; }, sag = function (r, x) { if (r >= 0) A[r][N] += x; };
      var ilet = function (a, b, g, v0) { a = no(a); b = no(b); ek(a, a, g); ek(b, b, g); ek(a, b, -g); ek(b, a, -g); if (v0) { sag(a, g * v0); sag(b, -g * v0); } }; // I(a→b) = g·(Va − Vb − v0)
      net.forEach(function (e) {
        var s = d[dg.indexOf(e)], k = n + kay.indexOf(e);
        if (e[0] === 'R') ilet(e[1], e[2], 1 / e[3]);
        else if (e[0] === 'V') { ek(no(e[1]), k, -1); ek(no(e[2]), k, 1); ek(k, no(e[1]), -1); ek(k, no(e[2]), 1); sag(k, e[3]); }
        else if (e[0] === 'D') { if (s === 'acik') ilet(e[1], e[2], G, e[3]); }
        else if (e[0] === 'Z') { if (s === 'acik') ilet(e[2], e[1], G, 0.7); if (s === 'zener') ilet(e[1], e[2], G, e[3]); }
        else if (e[0] === 'Q' && s !== 'kapali') {
          var b = no(e[1]), c = no(e[2]), m = no(e[3]);
          ilet(e[1], e[3], G, 0.7);
          if (s === 'doyum') ilet(e[2], e[3], G, 0.1);
          else { ek(c, b, BETA * G); ek(c, m, -BETA * G); sag(c, BETA * G * 0.7); ek(m, b, -BETA * G); ek(m, m, BETA * G); sag(m, -BETA * G * 0.7); }
        } else if (e[0] === 'O') {
          ek(no(e[3]), k, 1); ek(k, no(e[3]), 1);
          if (s === 'dogrusal') { ek(k, no(e[1]), -1e6); ek(k, no(e[2]), 1e6); } else sag(k, s === 'ust' ? 10.5 : -10.5);
        }
      });
      var x = gauss(A); if (!x) continue;
      var V = function (q) { return q === GND ? 0 : x[no(q)]; }, I = {}, tamam = true, e0 = 1e-9;
      net.forEach(function (e) {
        var s = d[dg.indexOf(e)], u, ib, ic;
        if (e[0] === 'R') I[e[4]] = (V(e[1]) - V(e[2])) / e[3];
        else if (e[0] === 'V') I[e[4]] = -x[n + kay.indexOf(e)];
        else if (e[0] === 'D') { u = V(e[1]) - V(e[2]) - e[3]; I[e[4]] = s === 'acik' ? G * u : 0; if (s === 'acik' ? u < -e0 : u > e0) tamam = false; }
        else if (e[0] === 'Z') { u = V(e[1]) - V(e[2]); if (s === 'kapali' ? u > e[3] + e0 || u < -0.7 - e0 : s === 'zener' ? u < e[3] - e0 : u > -0.7 + e0) tamam = false; }
        else if (e[0] === 'Q') { u = V(e[1]) - V(e[3]) - 0.7; ib = G * u; ic = G * (V(e[2]) - V(e[3]) - 0.1);
          if (s === 'kapali' ? u > e0 : u < -e0) tamam = false; if (s === 'aktif' && ic < -e0) tamam = false; if (s === 'doyum' && ic > BETA * ib + e0) tamam = false; }
        else if (e[0] === 'O') { u = V(e[1]) - V(e[2]); if (s === 'dogrusal' ? Math.abs(V(e[3])) > 10.5 + 1e-6 : s === 'ust' ? u < 0 : u > 0) tamam = false; }
      });
      if (tamam) { var v = {}; Object.keys(ad).forEach(function (q) { v[q] = V(q); }); v[GND] = 0; return { v: v, i: I }; }
    }
    return null;
  }

  // Arızalı ağ: d içinde kimlik → yeni değer; 'yok' elemanı söker, 'ters' uçlarını değiştirir, 'baz' transistörün bazını koparır.
  function bozuk(k, a) {
    var d = a ? a.d : {}, net = [];
    k.net.forEach(function (e) {
      var id = e[4], y = d[id], c = e.slice();
      if (y === 'yok') { if (e[0] === 'O') net.push(['R', e[3], GND, 1, 'OB']); return; } // bozuk op-amp: çıkışı 0 V'ta kalır
      if (y === 'ters') { c[1] = e[2]; c[2] = e[1]; } else if (y !== undefined) c[3] = y;
      net.push(c);
    });
    return net;
  }
  function akim(k, a) { return coz(bozuk(k, a)); }
  // Ölçü aleti siyah ucu eksi hatta, kırmızı ucu p noktasında.
  function oku(k, a, p) { var r = coz(bozuk(k, a).concat([['R', p, GND, ALET, 'ALET']])); return r.v[p] + 0 || 0; }
  function okuHepsi(k, a) { var o = {}; k.p.forEach(function (p) { o[p[0]] = oku(k, a, p[0]); }); return o; }
  /* En kötü durumda kaç ölçüm yeter: arızaları 0,3 V farkla ayıran en sığ karar ağacı. */
  function enAz(k) {
    var t = k.a.map(function (a) { return okuHepsi(k, a); });
    return (function f(l, pl) {
      if (l.length < 2) return 0;
      var iyi = Infinity;
      pl.forEach(function (p) {
        var g = []; l.forEach(function (i) { var h = g.find(function (x) { return Math.abs(t[x[0]][p] - t[i][p]) < 0.3; }); h ? h.push(i) : g.push([i]); });
        if (g.length > 1) iyi = Math.min(iyi, 1 + Math.max.apply(null, g.map(function (x) { return f(x, pl); })));
      });
      return iyi;
    }(k.a.map(function (_, i) { return i; }), k.p.map(function (p) { return p[0]; })));
  }

  /* c: şema (js/circuits.js biçimi) · p: ölçüm noktaları [ad, x, y, açıklama] · b: belirti var mı (çözümden) · a: arızalar {id, ad, d, n: açıklama} */
  var VAKA = [
    { id: 'led', ad: 'Yanmayan LED', ders: '2-3', s: 'Anahtar kapalı konumda ama LED yanmıyor.', b: function (r) { return Math.abs(r.i.LED || 0) < 1e-3; },
      c: [['VB', 320, 214], ['V', 40, 180, 40, 40, '9 V'], ['S', 40, 40, 150, 40, 'S1'], ['R', 150, 40, 270, 40, 'R1\n330 Ω'], ['LED', 270, 40, 270, 180, 'LED\n2 V', '', 'l'], ['W', 270, 180, 40, 180], ['G', 40, 180]],
      net: [['V', GND, 'V', 9, 'V'], ['R', 'V', 'A', 0.05, 'S1'], ['R', 'A', 'B', 330, 'R1'], ['D', 'B', 'C', 2, 'LED'], ['R', 'C', GND, 0.05, 'KG']],
      p: [['A', 150, 40, 'anahtarın çıkışı'], ['B', 270, 40, 'LED’in anodu'], ['C', 270, 180, 'LED’in katodu']],
      a: [{ id: 's', ad: 'Anahtar temas etmiyor', d: { S1: ACIK }, n: 'Anahtardan önce 9 V var, sonrasında 0 V. Gerilim açık noktada kesilir.' },
        { id: 'r', ad: 'R1 kopuk', d: { R1: ACIK }, n: 'Direncin girişi 9 V, çıkışı 0 V. Akım yoksa sağlam direnç gerilim düşürmez; 9 V’un tamamı kopuğun üstündedir.' },
        { id: 'l', ad: 'LED kopuk', d: { LED: 'yok' }, n: 'Anot 9 V’a çıktı, katot 0 V. LED iletseydi uçlarında yaklaşık 2 V görürdün.' },
        { id: 'k', ad: 'Katot ile eksi arasındaki kablo kopuk', d: { KG: ACIK }, n: 'Katot 0 V olmalıydı, 7 V okudun. Ölçü aletinden geçen küçük akım LED’den geçer ve 2 V düşürür.' }] },
    { id: 'bolucu', ad: 'Yanlış gerilim bölücü', ders: '3-3', s: 'Yükün üstünde 4 V olmalı ama 4 V okunmuyor.', b: function (r) { return Math.abs(r.v.B - 4) > 0.5; },
      c: [['VB', 356, 214], ['V', 40, 180, 40, 40, '12 V'], ['F', 40, 40, 130, 40, 'F1'], ['R', 130, 40, 220, 40, 'R1\n10 kΩ'], ['R', 220, 40, 220, 180, 'R2\n10 kΩ', '', 'l'], ['W', 220, 40, 285, 40], ['R', 285, 40, 285, 180, 'R_L\n10 kΩ', '', 'r'], ['W', 285, 180, 40, 180], ['N', 220, 180], ['G', 40, 180]],
      net: [['V', GND, 'V', 12, 'V'], ['R', 'V', 'A', 0.05, 'F1'], ['R', 'A', 'B', 1e4, 'R1'], ['R', 'B', GND, 1e4, 'R2'], ['R', 'B', GND, 1e4, 'RL']],
      p: [['A', 130, 40, 'sigortanın çıkışı'], ['B', 220, 40, 'bölücünün çıkışı']],
      a: [{ id: 'f', ad: 'Sigorta atık', d: { F1: ACIK }, n: 'Sigortadan sonra 0 V var. Yeni sigortayı takmadan önce neden attığını bul.' },
        { id: 'r1', ad: 'R1 kopuk', d: { R1: ACIK }, n: 'A noktasında 12 V, B noktasında 0 V. R2 ile yük, çıkışı eksiye çeker.' },
        { id: 'r1k', ad: 'R1 kısa devre', d: { R1: 0.05 }, n: 'R1’in iki ucu da 12 V. Üstünde gerilim düşmüyorsa direnci sıfırdır.' },
        { id: 'r2', ad: 'R2 kopuk', d: { R2: ACIK }, n: 'Alt kolda yalnız yük kaldı. 10 kΩ ile 10 kΩ eşit böler: 6 V.' }] },
    { id: 'zener', ad: 'Bozuk zener regülatör', ders: '5-1', s: 'Çıkış 5,1 V olmalı ama 5,1 V okunmuyor.', b: function (r) { return Math.abs(r.v.B - 5.1) > 0.5; },
      c: [['VB', 356, 214], ['V', 40, 180, 40, 40, '12 V'], ['F', 40, 40, 130, 40, 'F1'], ['R', 130, 40, 220, 40, 'R_S\n330 Ω'], ['Z', 220, 180, 220, 40, 'V_Z\n5,1 V', '', 'l'], ['W', 220, 40, 285, 40], ['R', 285, 40, 285, 180, 'R_L\n1 kΩ', '', 'r'], ['W', 285, 180, 40, 180], ['N', 220, 180], ['G', 40, 180]],
      net: [['V', GND, 'V', 12, 'V'], ['R', 'V', 'A', 0.05, 'F1'], ['R', 'A', 'B', 330, 'RS'], ['Z', 'B', GND, 5.1, 'Z'], ['R', 'B', GND, 1000, 'RL']],
      p: [['A', 130, 40, 'sigortanın çıkışı'], ['B', 220, 40, 'zenerin katodu']],
      a: [{ id: 'f', ad: 'Sigorta atık', d: { F1: ACIK }, n: 'Sigortadan sonra gerilim yok. Zenere hiç akım gelmiyor.' },
        { id: 'rs', ad: 'R_S kopuk', d: { RS: ACIK }, n: 'Direncin girişi 12 V, çıkışı 0 V. Yük, çıkışı eksiye çekiyor.' },
        { id: 'z', ad: 'Zener kopuk', d: { Z: 'yok' }, n: 'Kırpan eleman yok. R_S ile yük 12 V’u böler ve çıkış 9 V’a çıkar. Yük bozulabilir.' },
        { id: 't', ad: 'Zener ters takılmış', d: { Z: 'ters' }, n: 'Zener sıradan diyot gibi iletime geçti: 0,7 V. Çizgili uç (katot) artıya bakmalı.' }] },
    { id: 'anahtar', ad: 'Transistör lambayı yakmıyor', ders: '5-2', s: 'Mikrodenetleyici çıkışı 5 V ama lamba yanmıyor.', b: function (r) { return Math.abs(r.i.L || 0) < 0.02; },
      c: [['VB', 330, 252], ['P', 30, 120, 0, 0, '5 V', '', 't'], ['R', 30, 120, 140, 120, 'R_B\n4,7 kΩ'], ['W', 140, 120, 170, 120], ['Q', 170, 120], ['P', 210, 26, 0, 0, '+12 V'], ['L', 210, 26, 210, 92, 'Lamba\n240 Ω'], ['W', 210, 148, 210, 222], ['G', 210, 222]],
      net: [['V', GND, 'M', 5, 'V5'], ['V', GND, 'V', 12, 'V12'], ['R', 'M', 'B', 4700, 'RB'], ['R', 'V', 'C', 240, 'L'], ['Q', 'B', 'C', 'E', 'Q1'], ['R', 'E', GND, 0.05, 'KG']],
      p: [['B', 140, 120, 'baz'], ['C', 210, 92, 'kollektör'], ['E', 210, 185, 'emetör']],
      a: [{ id: 'rb', ad: 'R_B kopuk', d: { RB: ACIK }, n: 'Baz 0 V, transistöre akım gelmiyor. Kesimdeki transistörün kollektörü 12 V’ta kalır.' },
        { id: 'be', ad: 'Transistörün baz-emetör jonksiyonu kopuk', d: { Q1: 'yok' }, n: 'Baz 5 V’a çıktı. Sağlam jonksiyon onu 0,7 V’ta tutardı.' },
        { id: 'l', ad: 'Lamba kopuk', d: { L: ACIK }, n: 'Baz 0,7 V ve kollektör yaklaşık 0 V: transistör açık. Yine de ışık yoksa akım lambadan geçemiyordur.' },
        { id: 'e', ad: 'Emetör ile eksi arasındaki kablo kopuk', d: { KG: ACIK }, n: 'Emetör 0 V olmalıydı, 4,3 V okudun. Baz 5 V’ta ve 0,7 V’luk jonksiyon sağlam.' }] },
    { id: 'yukseltec', ad: 'Sesi kesen yükselteç', ders: '5-3', s: 'Tek transistörlü yükselteç sesi büyütmüyor.', b: function (r) { var u = r.v.C - r.v.E; return u < 1 || r.v.C > 11; },
      c: [['VB', 330, 262], ['P', 90, 26, 0, 0, '+12 V', '', 'l'], ['W', 90, 26, 210, 26], ['R', 90, 26, 90, 120, 'R1\n47 kΩ', '', 'l'], ['R', 90, 120, 90, 230, 'R2\n10 kΩ', '', 'l'], ['W', 90, 120, 170, 120], ['Q', 170, 120], ['R', 210, 26, 210, 92, 'R_C\n2,2 kΩ'], ['R', 210, 148, 210, 230, 'R_E\n1 kΩ'], ['W', 90, 230, 210, 230], ['G', 210, 230], ['N', 90, 120]],
      net: [['V', GND, 'V', 12, 'V'], ['R', 'V', 'B', 47e3, 'R1'], ['R', 'B', GND, 1e4, 'R2'], ['R', 'V', 'C', 2200, 'RC'], ['Q', 'B', 'C', 'E', 'Q1'], ['R', 'E', GND, 1000, 'RE']],
      p: [['B', 130, 120, 'baz'], ['C', 210, 92, 'kollektör'], ['E', 210, 148, 'emetör']],
      a: [{ id: 'r1', ad: 'R1 kopuk', d: { R1: ACIK }, n: 'Baza ön gerilim gelmiyor: baz ve emetör 0 V. Transistör kesimde, kollektör 12 V.' },
        { id: 'r2', ad: 'R2 kopuk', d: { R2: ACIK }, n: 'Baz yukarı çekildi, transistör doydu. Kollektör ile emetör neredeyse aynı gerilimde.' },
        { id: 're', ad: 'R_E kopuk', d: { RE: ACIK }, n: 'Baz ve emetör normal görünüyor ama kollektör 12 V: R_C’den akım geçmiyor. Emetör akımının yolu kapalı.' },
        { id: 'rc', ad: 'R_C kopuk', d: { RC: ACIK }, n: 'Kollektöre akım gelmiyor. R_E’yi yalnız küçük baz akımı besliyor, bütün gerilimler 1 V’un altına indi.' }] },
    { id: 'opamp', ad: 'Yanlış ölçen sensör kartı', ders: '6-1', s: 'Sensör 1 V veriyor. Çıkış 5 V olmalı ama 5 V okunmuyor.', b: function (r) { return Math.abs(r.v.O - 5) > 0.5; },
      c: [['VB', 356, 256], ['P', 26, 64, 0, 0, '1 V', '', 't'], ['R', 26, 64, 110, 64, 'R3\n1 kΩ'], ['W', 110, 64, 170, 64], ['R', 110, 64, 110, 170, 'R4\n1 MΩ', '', 'l'], ['G', 110, 170], ['N', 110, 64], ['O', 170, 80, 1], ['W', 226, 80, 296, 80], ['W', 170, 96, 170, 150], ['W', 170, 150, 184, 150], ['R', 184, 150, 296, 150, 'R_F\n40 kΩ'], ['W', 296, 150, 296, 80], ['R', 170, 150, 170, 230, 'R1\n10 kΩ'], ['G', 170, 230], ['N', 170, 150]],
      net: [['V', GND, 'S', 1, 'V'], ['R', 'S', 'P', 1000, 'R3'], ['R', 'P', GND, 1e6, 'R4'], ['O', 'P', 'N', 'O', 'U1'], ['R', 'O', 'N', 4e4, 'RF'], ['R', 'N', GND, 1e4, 'R1']],
      p: [['P', 140, 64, '+ giriş'], ['N', 170, 122, '− giriş'], ['O', 296, 80, 'çıkış']],
      a: [{ id: 'rf', ad: 'R_F kopuk', d: { RF: ACIK }, n: 'Geri besleme kesildi. − giriş 0 V’ta kaldı, op-amp çıkışı besleme sınırına dayandı.' },
        { id: 'r1', ad: 'R1 kopuk', d: { R1: ACIK }, n: 'R1 yoksa kazanç 1 olur: çıkış, + girişi aynen izler.' },
        { id: 'r3', ad: 'R3 kopuk', d: { R3: ACIK }, n: 'Sensörün 1 V’u + girişe ulaşmıyor. R4 girişi 0 V’a çeker, çıkış da 0 V olur.' },
        { id: 'u', ad: 'Op-amp bozuk', d: { U1: 'yok' }, n: '+ giriş 1 V, − giriş 0 V: sağlam op-amp çıkışını yukarı sürerdi. Çıkış 0 V’ta kaldıysa önce besleme bacaklarını, sonra entegreyi kontrol et.' }] },
    { id: 'motor', ad: 'Kalkmayan motor', ders: '11-1', s: 'Röle çekiyor ama motor dönmüyor.', b: function (r) { return Math.abs(r.i.M || 0) < 3; },
      c: [['VB', 330, 214], ['V', 40, 180, 40, 40, '12 V'], ['F', 40, 40, 150, 40, 'F1'], ['S', 150, 40, 270, 40, 'Röle'], ['M', 270, 40, 270, 180, 'Motor\n2 Ω', '', 'l'], ['W', 270, 180, 40, 180], ['G', 40, 180]],
      net: [['V', GND, 'V', 12, 'V'], ['R', 'V', 'A', 0.01, 'F1'], ['R', 'A', 'B', 0.01, 'K1'], ['R', 'B', 'C', 2, 'M'], ['R', 'C', GND, 0.01, 'KG']],
      p: [['A', 150, 40, 'sigortanın çıkışı'], ['B', 270, 40, 'motorun + ucu'], ['C', 270, 180, 'motorun − ucu']],
      a: [{ id: 'f', ad: 'Sigorta atık', d: { F1: ACIK }, n: 'Sigortadan sonra 0 V. Sıkışan motor yüksek akım çeker; milin serbest döndüğünü de kontrol et.' },
        { id: 'k', ad: 'Röle kontağı oksitli', d: { K1: 20 }, n: 'Kontağın girişi 12 V, çıkışı yaklaşık 1 V. Gerilimin çoğu kontakta düşüyor. Bu kontak ısınır, röleyi değiştir.' },
        { id: 'm', ad: 'Motor sargısı kopuk', d: { M: ACIK }, n: 'Motorun uçlarında 12 V’un tamamı var ama akım yok. Fırçaları ve sargıyı kontrol et.' },
        { id: 'g', ad: 'Motorun eksi kablosu kopuk', d: { KG: ACIK }, n: 'Motorun eksi ucu 0 V olmalıydı, 12 V okudun. Akımın dönüş yolu kapalı.' }] },
    { id: 'paket', ad: 'Zayıf batarya paketi', ders: '10-1', s: 'Üç hücre 3,7 V olmalı. Paket yük altında 11 V vermeli ama 10 V’un altında.', b: function (r) { return r.v.D < 10; },
      c: [['VB', 356, 214], ['V', 40, 180, 40, 40, 'H1'], ['V', 40, 40, 124, 40, 'H2'], ['W', 124, 40, 208, 40], ['T', 166, 20, 0, 0, 'bara'], ['V', 208, 40, 292, 40, 'H3'], ['R', 292, 40, 292, 180, 'Yük\n5 Ω', '', 'l'], ['W', 292, 180, 40, 180], ['G', 40, 180]],
      net: [['V', GND, 'h1', 3.7, 'H1'], ['R', 'h1', 'A', 0.01, 'r1'], ['V', 'A', 'h2', 3.7, 'H2'], ['R', 'h2', 'B', 0.01, 'r2'], ['R', 'B', 'C', 0.002, 'BR'], ['V', 'C', 'h3', 3.7, 'H3'], ['R', 'h3', 'D', 0.01, 'r3'], ['R', 'D', GND, 5, 'Y']],
      p: [['A', 40, 40, 'H1’in artısı'], ['B', 124, 40, 'H2’nin artısı'], ['C', 208, 40, 'H3’ün eksisi'], ['D', 292, 40, 'paketin artısı']],
      a: [{ id: 'h1', ad: 'H1 bitmiş', d: { H1: 2.2 }, n: 'İlk hücre 2,2 V, ötekiler 3,7 V. Bu kadar inen hücreyi yeniden şarj etme, değiştir.' },
        { id: 'h2', ad: 'H2 bitmiş', d: { H2: 2.2 }, n: 'Hücre gerilimi iki nokta arasındaki farktır. B ile A arasında 3,7 V yerine 2,2 V var.' },
        { id: 'h3', ad: 'H3 bitmiş', d: { H3: 2.2 }, n: 'D ile C arasında 3,7 V yerine 2,2 V var. Toplamı en zayıf hücre sınırlar.' },
        { id: 'br', ad: 'H2 ile H3 arasındaki bara gevşek', d: { BR: 1 }, n: 'B ile C arasında 0 V olmalıydı, yaklaşık 1,8 V düşüyor. Hücreler sağlam. Gevşek bara ısınır ve yangın çıkarabilir.' }] }
  ];

  var YER = 'piril-ariza', bellek = {};
  function kayit() { try { var x = JSON.parse(root.localStorage.getItem(YER)); return x && typeof x === 'object' && !Array.isArray(x) ? x : bellek; } catch (_) { return bellek; } }
  function bulunan(k) { var l = kayit()[k.id]; return Array.isArray(l) ? k.a.filter(function (a) { return l.indexOf(a.id) >= 0; }) : []; }
  function kaydet(k, a) { bellek = Object.assign({}, kayit()); bellek[k.id] = bulunan(k).map(function (x) { return x.id; }).filter(function (i) { return i !== a.id; }).concat(a.id); try { root.localStorage.setItem(YER, JSON.stringify(bellek)); } catch (_) {} }
  function yazi(v) { v = Math.abs(v) < 0.005 ? 0 : v; return (v < 0 ? '−' : '') + Math.abs(v).toFixed(2).replace('.', ondalik) + ' V'; }

  // Ekran metinleri. {0}, {1}: f() doldurur. Başka dil paket() ile gelir (en/ariza-en.js).
  var UI = {
    geri: 'Geri', ust: 'Ücretsiz · çevrimdışı', ad: 'Arıza masası', giris: 'Devre çalışmıyor. Noktaları ölç, bozuk parçayı bul. Aynı devre her açılışta başka bir arızayla gelir.', bulunan: 'Bulduğun arızalar',
    sema: 'Devre şeması', basla: 'Siyah uç eksi hatta. Ölçmek için noktaya dokun.', noktalar: 'Ölçüm noktaları', olc: '{0} noktasını ölç: {1}', saglam: 'Sağlam devrede kaç volt olmalı?', soru: 'Hangisi bozuk?',
    tNokta: 'Nokta', tSaglam: 'Sağlam', tOlculen: 'Ölçülen', dogru: 'Doğru.', cevap: 'Cevap: {0}.', olcmeden: 'Hiç ölçmeden seçtin. Gerçek kartta önce ölç, sonra parça sök.',
    kanitsiz: 'Ama ölçümlerin bunu kanıtlamıyor: {0} olsaydı aynı değerleri okurdun.', olcumle: '{0} ölçümle buldun.', olcumleCok: '{0} ölçümle buldun; en çok {1} ölçüm yeterdi.', baska: 'Başka arıza', konu: 'Konuya bak: {0}',
    degilOkudun: 'Bu değil. Öyle olsaydı {0} noktasında {1} okurdun, sen {2} okudun.', degilOlc: 'Bu değil. {0} noktasını ölç: bu arıza olsaydı {1} okurdun.', hak: 'Bir hakkın daha var.'
  }, T = UI, ondalik = ',';
  function f(m) { var a = arguments; return m.replace(/\{(\d)\}/g, function (_, i) { return a[+i + 1]; }); }
  /* p: {ondalik, kayit, ui, etiket: {şema sözcüğü: karşılığı}, alta: [elemanın altına yazılacak şema sözcükleri], vaka: {id: {ad, s, p: {nokta: ad}, a: {id: {ad, n}}}}}. Sayfa başına bir kez, ilk ekrandan önce çağrılır. */
  function paket(p) {
    ondalik = p.ondalik; YER = p.kayit; T = p.ui;
    VAKA.forEach(function (k) {
      var v = p.vaka[k.id]; k.ad = v.ad; k.s = v.s;
      k.c.forEach(function (e) { if (p.alta.indexOf(e[5]) >= 0) e[7] = 'b'; e.forEach(function (x, i) { if (typeof x === 'string' && i > 4) e[i] = x.split('\n').map(function (s) { return p.etiket[s] || s.replace(/(\d),(\d)/g, '$1' + ondalik + '$2'); }).join('\n'); }); });
      k.p.forEach(function (n) { n[3] = v.p[n[0]]; });
      k.a.forEach(function (a) { a.ad = v.a[a.id].ad; a.n = v.a[a.id].n; });
    });
  }

  /* app: ana kap · c: {id, esc, tx, x, buzz, ders(id) → ad, bitti(), tek: listeden geri dönülecek ekran yok}. ders yoksa konu düğmesi çıkmaz. */
  function ekran(app, c) { var k = VAKA.find(function (v) { return v.id === c.id; }); return k ? masa(app, c, k) : liste(app, c); }
  function liste(app, c) {
    var top = VAKA.reduce(function (t, k) { return t + bulunan(k).length; }, 0);
    app.innerHTML = '<main class="scr dm"><div class="top">' + (c.tek ? '' : '<button class="x" data-go="araclar" aria-label="' + T.geri + '">' + c.x + '</button>') + '<p class="kind">' + T.ust + '</p></div><section class="sec"><h1 tabindex="-1">' + T.ad + '</h1><p class="dm-son">' + T.giris + '</p>'
      + '<div class="dm-top"><span>' + T.bulunan + '</span><b>' + top + ' / ' + VAKA.length * 4 + '</b><div class="bar" aria-hidden="true"><i style="width:' + top / (VAKA.length * 4) * 100 + '%"></i></div></div>'
      + '<div class="az-liste">' + VAKA.map(function (k) { return '<button type="button" data-go="ariza-' + k.id + '"><b>' + c.esc(k.ad) + '</b><small>' + bulunan(k).length + ' / 4</small><span>' + c.esc(k.s) + '</span></button>'; }).join('') + '</div></section></main>';
    root.scrollTo(0, 0); app.querySelector('h1').focus({ preventScroll: true });
  }

  function masa(app, c, k) {
    var kalan = k.a.filter(function (a) { return bulunan(k).indexOf(a) < 0; }), havuz = (kalan.length ? kalan : k.a).filter(function (a) { return a.id !== k.son; });
    if (!havuz.length) havuz = kalan.length ? kalan : k.a;
    var ariza = havuz[Math.random() * havuz.length | 0], olculen = [], deneme = 0, saglam = okuHepsi(k), deger = okuHepsi(k, ariza), bitik = false;
    k.son = ariza.id;
    var nokta = k.p.map(function (p) { return '<g class="az-n" data-az-n="' + p[0] + '" aria-hidden="true"><circle class="az-h" cx="' + p[1] + '" cy="' + p[2] + '" r="24"/><circle class="az-d" cx="' + p[1] + '" cy="' + p[2] + '" r="11"/><text x="' + p[1] + '" y="' + (p[2] + 4.5) + '" text-anchor="middle">' + p[0] + '</text></g>'; }).join('');
    app.innerHTML = '<main class="scr dm"><div class="top"><button class="x" data-go="ariza" aria-label="' + T.geri + '">' + c.x + '</button><p class="kind">' + T.ad + '</p></div><h1 class="dm-ad" tabindex="-1">' + c.esc(k.ad) + '</h1><p class="dm-q">' + c.esc(k.s) + '</p>'
      + '<div class="fig az-fig">' + root.PirilCircuits.circuit(k.c).replace('Devre şeması', T.sema).replace('</svg>', nokta + '</svg>') + '</div>'
      + '<div class="dmm az-dmm"><b data-az-v>– – –</b><span data-az-y>' + T.basla + '</span></div>'
      + '<div class="az-p" role="group" aria-label="' + T.noktalar + '">' + k.p.map(function (p) { return '<button type="button" data-az-p="' + p[0] + '" aria-label="' + c.esc(f(T.olc, p[0], p[3])) + '"><b>' + p[0] + '</b><span>?</span></button>'; }).join('') + '</div>'
      + '<button type="button" class="az-ip" data-az-ip aria-expanded="false">' + T.saglam + '</button><div data-az-tablo hidden></div>'
      + '<h2 class="az-h2">' + T.soru + '</h2><div class="dm-ned">' + k.a.map(function (a) { return '<button type="button" data-az-a="' + a.id + '">' + c.tx(a.ad) + '</button>'; }).join('') + '</div><div data-az-son></div></main>';
    var bul = function (q) { return app.querySelector(q); }, hepsi = function (q) { return Array.prototype.slice.call(app.querySelectorAll(q)); };
    function tablo(hep) {
      bul('[data-az-tablo]').innerHTML = '<table class="az-t"><thead><tr><th>' + T.tNokta + '</th><th>' + T.tSaglam + '</th><th>' + T.tOlculen + '</th></tr></thead><tbody>' + k.p.map(function (p) { var o = hep || olculen.indexOf(p[0]) >= 0; return '<tr' + (o && Math.abs(saglam[p[0]] - deger[p[0]]) >= 0.3 ? ' class="fark"' : '') + '><th scope="row">' + p[0] + ' <small>' + c.esc(p[3]) + '</small></th><td>' + yazi(saglam[p[0]]) + '</td><td>' + (o ? yazi(deger[p[0]]) : '?') + '</td></tr>'; }).join('') + '</tbody></table>';
    }
    function olc(ad) {
      var p = k.p.find(function (x) { return x[0] === ad; }), y = yazi(deger[ad]), b = bul('[data-az-p="' + ad + '"]');
      if (!bitik && olculen.indexOf(ad) < 0) olculen.push(ad);
      bul('[data-az-v]').textContent = y; bul('[data-az-y]').textContent = ad + ': ' + p[3];
      b.querySelector('span').textContent = y; b.setAttribute('aria-label', ad + ', ' + p[3] + ': ' + y);
      hepsi('[data-az-n]').forEach(function (n) { n.classList.toggle('on', n.getAttribute('data-az-n') === ad); });
      hepsi('[data-az-p]').forEach(function (n) { n.classList.toggle('on', n === b); });
      if (!bul('[data-az-tablo]').hidden) tablo(bitik);
      c.buzz('hover');
    }
    hepsi('[data-az-p]').forEach(function (b) { b.onclick = function () { olc(b.getAttribute('data-az-p')); }; });
    hepsi('[data-az-n]').forEach(function (b) { b.onclick = function () { olc(b.getAttribute('data-az-n')); }; });
    bul('[data-az-ip]').onclick = function () { var t = bul('[data-az-tablo]'); t.hidden = !t.hidden; this.setAttribute('aria-expanded', !t.hidden); if (!t.hidden) tablo(bitik); };
    function bitir(ok) {
      var n = olculen.length, az = enAz(k); bitik = true;
      if (ok) { kaydet(k, ariza); if (c.bitti) c.bitti(); }
      hepsi('[data-az-a]').forEach(function (b) { b.disabled = true; if (b.getAttribute('data-az-a') === ariza.id) b.className = 'iyi'; });
      bul('[data-az-tablo]').hidden = false; tablo(true); bul('[data-az-ip]').hidden = true;
      // Ölçülen noktalarda aynı değeri verecek başka arıza varsa doğru cevap kanıt değil, tahmindir.
      var kalan = k.a.filter(function (a) { var d = okuHepsi(k, a); return a !== ariza && olculen.every(function (p) { return Math.abs(d[p] - deger[p]) < 0.3; }); });
      var not = !ok ? '' : ' ' + (!n ? T.olcmeden : kalan.length && deneme === 1 ? f(T.kanitsiz, c.tx(kalan[0].ad)) : n > az ? f(T.olcumleCok, n, az) : f(T.olcumle, n));
      bul('[data-az-son]').innerHTML = '<p class="dm-son' + (ok ? ' iyi' : '') + '" role="status">' + (ok ? T.dogru : f(T.cevap, c.tx(ariza.ad))) + not + '</p><p class="dm-son">' + c.tx(ariza.n) + '</p><div class="bts"><button type="button" class="btn" data-az-yeni>' + T.baska + '</button>' + (c.ders ? '<button type="button" class="btn alt" data-go="ref-' + k.ders + '">' + f(T.konu, c.esc(c.ders(k.ders))) + '</button>' : '') + '</div>';
      bul('[data-az-yeni]').onclick = function () { masa(app, c, k); }; goster();
    }
    function goster() { var e = bul('[data-az-son]'); e.scrollIntoView({ block: 'nearest', behavior: root.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
    hepsi('[data-az-a]').forEach(function (b) {
      b.onclick = function () {
        var a = k.a.find(function (x) { return x.id === b.getAttribute('data-az-a'); }), ok = a === ariza;
        c.buzz(ok ? 'correct' : 'wrong'); deneme++;
        if (ok || deneme > 1) { if (!ok) b.className = 'kotu'; return bitir(ok); }
        b.disabled = true; b.className = 'kotu';
        // Seçilen arızayla çelişen ölçüm: önce kullanıcının ölçtüğü noktalardan.
        var d = okuHepsi(k, a), ayri = function (x) { return Math.abs(d[x] - deger[x]) >= 0.3; }, e = olculen.find(ayri), q = k.p.map(function (p) { return p[0]; }).find(ayri);
        bul('[data-az-son]').innerHTML = '<p class="dm-son" role="status">' + (e ? f(T.degilOkudun, e, yazi(d[e]), yazi(deger[e])) : f(T.degilOlc, q, yazi(d[q]))) + ' ' + T.hak + '</p>'; goster();
      };
    });
    root.scrollTo(0, 0); bul('h1').focus({ preventScroll: true });
  }

  var API = { VAKA: VAKA, coz: coz, akim: akim, oku: oku, okuHepsi: okuHepsi, enAz: enAz, yazi: yazi, UI: UI, paket: paket, ekran: ekran };
  root.PirilAriza = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
}(typeof globalThis !== 'undefined' ? globalThis : this));
