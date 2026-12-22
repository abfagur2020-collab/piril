// Dalga şekilli mülakat (#dalga): yönler ve çözümler hesapla tutar; üç adım, iki hak, karne. Çalıştır: node tests/dalga.mjs
import './_profil.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium } = req('playwright');
req('../js/scope-sim.js'); req('../js/dalga-devre.js'); const D = req('../js/dalga-mulakat.js'); req('../js/dalga-sorular.js'); const S = globalThis.PirilScope, url = new URL('../index.html', import.meta.url).href;

// 1) İçerik: her soru formülle doğrulanır.
for (const s of D.SORU) {
  const a = D.olc(s.t, s.s)[s.m], b = D.olc(s.t, { ...s.s, ...s.b })[s.m], g = s.gorev;
  assert.equal(Math.abs(b - a) < 1e-9 ? 2 : b > a ? 0 : 1, s.d, `${s.id}: yön ${a} → ${b}`);
  assert.ok(s.n.length === 3 && !s.n[0][1] && s.n[1][1] && s.n[2][1], `${s.id}: yanlış gerekçelerin açıklaması var`);
  assert.ok(!D.kosullar(s, g.s).every(Boolean), `${s.id}: görev baştan çözülmüş olmamalı`);
  assert.ok(D.kosullar(s, { ...g.s, ...g.ornek }).every(Boolean), `${s.id}: örnek çözüm koşulları sağlar`);
  for (const k of g.k) { const r = D.ayarBul(s.t, k); // çözüm ve başlangıç kaydırıcıda seçilebilir
    for (const v of [g.s[k], g.ornek[k]]) if (v !== undefined) { const n = (v - r[2]) / r[4]; assert.ok(v >= r[2] && v <= r[3] && Math.abs(n - Math.round(n)) < 1e-6, `${s.id}: ${k}=${v} kaydırıcı adımında`); } }
  for (const k of Object.keys(g.ornek)) assert.ok(g.k.includes(k), `${s.id}: ${k} açık`);
  for (const k of [...s.g, ...(g.g || [])]) assert.ok(k in D.OLCU, `${s.id}: ölçü adı ${k}`);
}
assert.equal(D.SORU.length, 30); assert.equal(new Set(D.SORU.map(s => s.id)).size, 30); assert.equal(new Set(D.SORU.map(s => s.ad)).size, 30);
for (const s of D.SORU) for (const k of [...s.g, ...(s.gorev.g || [])]) assert.ok(k in S.ekranKurOlcu(s.t, s.s), `${s.id}: ${k} ekranda yazılır`);
{ // Devre formülleri bağımsız ilişkilerle sınanır.
  const { boost, motor, kapi, onsarj } = S.DEVRE, Y = { 'y-vin': 12, 'y-duty': 50, 'y-l': 50, 'y-il': 1, 'y-f': 100 }, yakin = (a, b, m, e = 1e-6) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${m}: ${a} ≠ ${b}`);
  for (const il of [.05, .1, .2, .299999, .3, .5, 2]) { const b = boost.hesap({ ...Y, 'y-il': il }); // giriş gücü = çıkış gücü, bobinde volt-saniye dengesi
    yakin(12 * b.iort, b.vout * il, `boost güç dengesi ${il}`); yakin(12 * b.D, (b.vout - 12) * b.d2, `boost volt-saniye ${il}`); }
  yakin(boost.hesap({ ...Y, 'y-il': .3 - 1e-9 }).vout, 24, 'CCM/DCM sınırı', 1e-5);
  const v = { 'm-v': 24, 'm-duty': 50, 'm-i': 4, 'm-f': 20, 'm-l': .5 }, m = motor.hesap(v); yakin(m.ort * 4, m.E * 4 + 16 * motor.RA, 'motor güç dengesi'); yakin(m.di, (24 - 12) * .5 / (20e3 * .5e-3), 'motor dalgalanma');
  const k = kapi.hesap({ 'g-r': 10, 'g-v': 12, 'g-qgd': 20, 'g-bus': 48, 'g-f': 100 }); yakin(k.gecis, 20 / .7, 'kapı geçişi'); yakin(k.kayip, 48 * 10 * 20e-9 / .7 * 1e5, 'kapı kaybı');
  const p = { 'n-v': 48, 'n-r': 50, 'n-c': 1 }, o = onsarj.hesap(p); let e = 0; for (let i = 0, dt = 5e-5; i < 2e4; i++) { const I = .96 * Math.exp(-(i + .5) * dt / .05); e += I * I * 50 * dt; } yakin(e, o.enerji, 'ön şarj enerjisi (sayısal)', 1e-3);
}
for (let i = 0; i < 100; i++) { let son = []; const hep = []; for (let g = 0; g < 4; g++) { const a = D.sec(son), ids = a.map(x => x.id); assert.equal(new Set(ids).size, D.N); a.slice(1).forEach((x, n) => g || assert.notEqual(x.t, a[n].t)); hep.push(...ids); son = [...ids].reverse().concat(son.filter(x => !ids.includes(x))); } assert.ok(new Set(hep).size >= 19, `4 karışık görüşmede ${new Set(hep).size} farklı soru`); }
for (const [a, t] of Object.entries(D.ALAN)) if (t) assert.ok(D.sec([], a).every(s => t.includes(s.t)), a);
console.log('ok  içerik: yön, gerekçe, çözüm, seçim');

// 2) Ekran
const br = await chromium.launch(), hata = [];
const ac = async (w, reduced, ad = 'dalga') => { const c = await br.newContext({ viewport: { width: w, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: reduced ? 'reduce' : 'no-preference' }); await c.addInitScript(() => localStorage.setItem('piril-hos', '1')); const p = await c.newPage(); p.on('pageerror', e => hata.push(e.message)); p.setDefaultTimeout(8000); await p.goto(url + '#mulakat-sim'); await p.evaluate(() => kapakEnd?.()); await p.tap(`[data-go="${ad}"]`); await p.waitForSelector('[data-dm-y]'); return p; };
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
for (const ad of ['dalga-guc', 'dalga-motor', 'dalga-analog']) isler.push(async () => { // alanlar: her devrenin ekranı 320 px'te sığar
  const p = await ac(320, true, ad);
  for (let i = 0; i < D.N; i++) { const s = await soru(p); await p.tap('[data-dm-y="0"]'); await tasma(p, `${ad} ${s.id}`); await p.tap('[data-dm-ileri]'); await p.tap('[data-dm-n="0"]'); await p.tap('[data-dm-ileri]'); await tasma(p, `${ad} ${s.id} görev`); assert.ok(!/NaN|undefined|Infinity/.test(await p.innerHTML('.dm')), s.id); await p.tap('[data-dm-kontrol]'); await p.tap('[data-dm-kontrol]'); await p.tap('[data-dm-ileri]'); }
  assert.match(await p.textContent('h1'), /Karnen/); console.log(`ok  ${ad}`);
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
