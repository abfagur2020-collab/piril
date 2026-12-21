/* Günün Devresi ve seri takvimi. Saf işlevler; gün numaraları PirilStreak.dayNum (yerel takvim günü, UTC ile sayılır). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilGunluk = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const N = 3, AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const tarih = gun => { const d = new Date(gun * 864e5); return [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()]; };

  // Sabit tohumla karıştırma: herkeste aynı sıra (Math.random yok).
  function karis(a, tohum) {
    const o = [...a];
    for (let i = o.length - 1; i > 0; i--) {
      tohum = Math.imul(tohum ^ tohum >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0;
      const h = Math.imul(tohum ^ tohum >>> 13, 0x297a2d39), k = ((h ^ h >>> 16) >>> 0) % (i + 1);
      [o[i], o[k]] = [o[k], o[i]];
    }
    return o;
  }
  // havuz: [kolay, orta, zor] kimlikleri. Her düzey kendi karışık listesinde günde bir ilerler: liste bitmeden soru yinelenmez.
  const sec = (havuz, gun) => havuz.map((ids, z) => karis(ids, 2027 + z)[gun % ids.length]);

  // gd: [gün, '101' gibi sonuç, toplam]. i: cevaplanan sorunun sırası; sıra tutmuyorsa (öteki cihaz ilerlemiş, gün geçmiş) gd aynen döner.
  function isle(gd, gun, i, ok) {
    const m = gd[0] === gun ? gd[1] : '';
    if (gd[0] > gun || m.length !== i || i >= N) return gd;
    return [gun, m + (ok ? 1 : 0), gd[2] + (i === N - 1 ? 1 : 0)];
  }

  const gunAd = gun => { const [, m, d] = tarih(gun); return `${d} ${AY[m]}`; };
  // Günün bittiği yerel gece yarısına kalan süre; geçtiyse ''.
  function kalan(gun, ms = Date.now()) {
    const [y, m, d] = tarih(gun), dk = Math.ceil((new Date(y, m, d + 1) - ms) / 6e4), sa = Math.floor(dk / 60);
    return dk <= 0 ? '' : [sa && `${sa} sa`, dk % 60 && `${dk % 60} dk`].filter(Boolean).join(' ');
  }
  const puan = gd => gd[1].split('1').length - 1;
  const metin = (gd, url) => `Akımlı Günün Devresi · ${gunAd(gd[0])} ${[...gd[1]].map(x => x === '1' ? '⚡' : '🔌').join('')} ${puan(gd)}/${N}\n${url}`;

  // ay: yıl * 12 + ay (0-11). bos: 1'inden önceki boş hücre (Pazartesi başlar). sol/sag: aynı satırda bitişik etkin gün.
  const ayNo = gun => { const [y, m] = tarih(gun); return y * 12 + m; };
  function takvim(ak, ay, bugun) {
    const y = Math.floor(ay / 12), m = ay % 12, ilk = Date.UTC(y, m, 1) / 864e5, son = Date.UTC(y, m + 1, 1) / 864e5, on = new Set(ak), bos = (ilk + 3) % 7;
    const gunler = Array.from({ length: son - ilk }, (_, i) => {
      const g = ilk + i, k = (bos + i) % 7, v = on.has(g);
      return { n: i + 1, on: v, bugun: g === bugun, sol: v && k > 0 && i > 0 && on.has(g - 1), sag: v && k < 6 && g + 1 < son && on.has(g + 1) };
    });
    return { ad: `${AY[m]} ${y}`, bos, gunler, say: gunler.filter(g => g.on).length };
  }

  return { N, sec, isle, gunAd, kalan, puan, metin, ayNo, takvim };
});
