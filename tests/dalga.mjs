// Dalga şekilli mülakat (#dalga): yönler ve çözümler hesapla tutar; üç adım, iki hak, karne. Çalıştır: node tests/dalga.mjs
import './_profil.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium } = req('playwright');
req('../js/scope-sim.js'); const D = req('../js/dalga-mulakat.js'), S = globalThis.PirilScope, url = new URL('../index.html', import.meta.url).href;

// 1) İçerik: her soru formülle doğrulanır.
for (const s of D.SORU) {
  const a = D.olc(s.t, s.s)[s.m], b = D.olc(s.t, { ...s.s, ...s.b })[s.m], g = s.gorev;
  assert.equal(Math.abs(b - a) < 1e-9 ? 2 : b > a ? 0 : 1, s.d, `${s.id}: yön ${a} → ${b}`);
  assert.ok(s.n.length === 3 && !s.n[0][1] && s.n[1][1] && s.n[2][1], `${s.id}: yanlış gerekçelerin açıklaması var`);
  assert.ok(!D.kosullar(s, g.s).every(Boolean), `${s.id}: görev baştan çözülmüş olmamalı`);
  assert.ok(D.kosullar(s, { ...g.s, ...g.ornek }).every(Boolean), `${s.id}: örnek çözüm koşulları sağlar`);
  for (const k of g.k) { const r = D.EK[k] || S.AYAR[s.t].find(x => x[0] === k); // çözüm ve başlangıç kaydırıcıda seçilebilir
    for (const v of [g.s[k], g.ornek[k]]) if (v !== undefined) { const n = (v - r[2]) / r[4]; assert.ok(v >= r[2] && v <= r[3] && Math.abs(n - Math.round(n)) < 1e-6, `${s.id}: ${k}=${v} kaydırıcı adımında`); } }
  for (const k of Object.keys(g.ornek)) assert.ok(g.k.includes(k), `${s.id}: ${k} açık`);
  for (const k of [...s.g, ...(g.g || [])]) assert.ok(k in D.OLCU, `${s.id}: ölçü adı ${k}`);
}
for (let i = 0; i < 200; i++) { const a = D.sec([]), b = D.sec(a.map(x => x.id)); assert.equal(new Set(a.map(x => x.id)).size, D.N); assert.ok(b.filter(x => !a.includes(x)).length >= 4, 'ikinci görüşme farklı sorularla'); }
console.log('ok  içerik: yön, gerekçe, çözüm, seçim');

// 2) Ekran
const br = await chromium.launch(), hata = [];
const ac = async (w, reduced) => { const c = await br.newContext({ viewport: { width: w, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: reduced ? 'reduce' : 'no-preference' }); await c.addInitScript(() => localStorage.setItem('piril-hos', '1')); const p = await c.newPage(); p.on('pageerror', e => hata.push(e.message)); p.setDefaultTimeout(8000); await p.goto(url + '#mulakat-sim'); await p.evaluate(() => kapakEnd?.()); await p.tap('[data-go="dalga"]'); await p.waitForSelector('[data-dm-y]'); return p; };
const soru = p => p.evaluate(() => { const ad = $('.dm-ad').textContent, s = PirilDalga.SORU.find(x => x.ad === ad); return { d: s.d, ornek: s.gorev.ornek, id: s.id }; });
const koy = (p, o) => p.evaluate(o => Object.entries(o).forEach(([k, v]) => { const i = $(`[data-dm-in="${k}"]`); i.value = v; i.dispatchEvent(new Event('input')); }), o);
const tasma = async (p, ad) => { const r = await p.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, kesik: $$('.dm-ust dt,.dm-ust dd').filter(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width > e.getBoundingClientRect().width + .5; }).map(e => e.textContent) })); assert.ok(r.x <= 0, `${ad}: yatay taşma ${r.x}`); assert.deepEqual(r.kesik, [], `${ad}: kesik ölçü`); };
const isler = [390, 320].map(w => async () => { // hepsi doğru: %100
  const p = await ac(w, w === 320);
  // Bütün ölçü adları, soru seçimi rastgele olduğu için ayrıca ölçülür; telefonların yazı tipi değişir, bu yüzden en geniş yaygın yazı tipi (DejaVu Sans) kullanılır.
  const uzun = await p.evaluate(() => { const dt = $('.dm-ust dt'), ad = dt.textContent; dt.style.fontFamily = '"DejaVu Sans"'; const r = document.createRange(), k = Object.values(PirilDalga.OLCU).filter(t => { dt.textContent = t; r.selectNodeContents(dt); return r.getBoundingClientRect().width > dt.getBoundingClientRect().width - 2; }); dt.textContent = ad; dt.style.fontFamily = ''; return k; });
  assert.deepEqual(uzun, [], `${w}: ölçü adı paylı sığar`);
  for (let i = 0; i < D.N; i++) {
    const s = await soru(p); await tasma(p, `${w} ${s.id} 1`);
    await p.tap(`[data-dm-y="${s.d}"]`); await p.waitForTimeout(w === 320 ? 60 : 1300);
    assert.ok(await p.$eval('[data-ps-p=iz]', e => e.getAttribute('d')), 'eski eğri görünür'); await tasma(p, `${w} ${s.id} 1b`);
    await p.tap('[data-dm-ileri]'); await p.tap('[data-dm-n="0"]'); await p.tap('[data-dm-ileri]');
    assert.ok(!await p.$eval('[data-ps-p=iz]', e => e.getAttribute('d')), 'tasarımda eski eğri silinir');
    await koy(p, s.ornek); await p.waitForTimeout(400); await tasma(p, `${w} ${s.id} 3`);
    await p.tap('[data-dm-kontrol]'); assert.match(await p.textContent('[data-dm-msj]'), /^Tuttu/); await p.tap('[data-dm-ileri]');
  }
  assert.match(await p.textContent('h1'), /%100/); assert.equal(await p.$('.dm-ders'), null); await tasma(p, `${w} karne`);
  await p.tap('[data-dm-yeni]'); await p.waitForSelector('[data-dm-y]'); console.log(`ok  ${w}px tam doğru görüşme`);
});
isler.push(async () => { // hepsi yanlış: açıklama, ikinci hak, örnek çözüm, konu bağlantısı
  const p = await ac(390, true);
  for (let i = 0; i < D.N; i++) {
    const s = await soru(p); await p.tap(`[data-dm-y="${(s.d + 1) % 3}"]`); assert.match(await p.textContent('.dm-son'), /^Cevap:/); await p.tap('[data-dm-ileri]');
    await p.tap('[data-dm-n="1"]'); assert.ok((await p.textContent('.dm-son')).length > 20); await p.tap('[data-dm-ileri]');
    await p.tap('[data-dm-kontrol]'); assert.match(await p.textContent('[data-dm-msj]'), /bir hakkın daha/); assert.ok(await p.$('.dm-kos .kotu'));
    if (i) { await p.tap('[data-dm-kontrol]'); assert.match(await p.textContent('[data-dm-msj]'), /^Örnek çözüm/); assert.equal(await p.$('.dm-kos .kotu'), null, 'örnek çözüm tutar'); }
    else { await koy(p, s.ornek); assert.equal(await p.$('.dm-kos .kotu'), null, 'değer değişince işaret kalkar'); await p.tap('[data-dm-kontrol]'); assert.match(await p.textContent('[data-dm-msj]'), /^Tuttu/); }
    assert.ok(await p.$eval('[data-dm-in]', e => e.disabled)); await p.tap('[data-dm-ileri]');
  }
  assert.match(await p.textContent('h1'), /%3$/); assert.equal(await p.$$eval('.dm-ders', e => e.length), D.N); // 0,5 / 15
  await p.tap('.dm-ders'); await p.waitForFunction(() => /^#ref-/.test(location.hash)); console.log('ok  yanlış yol, ikinci hak, konu bağlantısı');
});
isler.push(async () => { // eğri yürürken çıkmak hata vermez; geri tuşu mülakat odasına döner
  const p = await ac(390); await p.tap('[data-dm-y="0"]'); await p.waitForTimeout(150); await p.tap('.top .x'); await p.waitForSelector('#vcstart'); await p.waitForTimeout(1200); console.log('ok  yarıda çıkış');
});
await Promise.all(isler.map(f => f())); await br.close();
assert.deepEqual(hata, [], 'sayfa hatası yok'); console.log('Hepsi geçti');
