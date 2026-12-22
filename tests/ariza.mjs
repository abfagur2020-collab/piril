// Arıza masası (#ariza): çözücü elle hesapla tutar, her arıza belirtiyi üretir ve ölçümle ayrılır; ekran akışı. Çalıştır: node tests/ariza.mjs
import './_profil.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium } = req('playwright'), A = req('../js/ariza.js'), url = new URL('../index.html', import.meta.url).href;
const yakin = (a, b, m, e = .02) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} ≠ ${b}`), v = id => A.VAKA.find(k => k.id === id);

// 1) Çözücü: elle hesaplanan değerler
{ const s = id => A.okuHepsi(v(id)), a = (id, x) => A.okuHepsi(v(id), v(id).a.find(q => q.id === x));
  yakin(A.akim(v('led')).i.LED, 7 / 330, 'LED akımı', 1e-4); yakin(s('bolucu').B, 4, 'yüklü bölücü'); yakin(a('bolucu', 'r2').B, 6, 'R2 kopuk');
  yakin(s('zener').B, 5.1, 'zener'); yakin(a('zener', 'z').B, 12 * 1000 / 1330, 'zener kopuk'); yakin(a('zener', 't').B, .7, 'zener ters');
  { const vth = 12 * 10 / 57, rth = 470 / 57 * 1e3, ib = (vth - .7) / (rth + 101 * 1000), y = s('yukseltec'); yakin(y.E, 101 * ib * 1000, 'V_E'); yakin(y.C, 12 - 100 * ib * 2200, 'V_C'); }
  yakin(s('opamp').O, 5, 'evirmeyen kazanç'); yakin(a('opamp', 'rf').O, 10.5, 'R_F kopuk'); yakin(a('opamp', 'r1').O, 1, 'R1 kopuk');
  yakin(a('motor', 'k').B, 12 * 2 / 22, 'oksitli kontak'); yakin(a('led', 'k').C, 7, 'alet üzerinden LED'); yakin(a('anahtar', 'e').E, 4.3, 'yüzen emetör'); }

// 2) İçerik
assert.equal(A.VAKA.length, 8); assert.equal(new Set(A.VAKA.map(k => k.id)).size, 8);
for (const k of A.VAKA) {
  assert.equal(k.a.length, 4, k.id); assert.ok(!k.b(A.akim(k)), `${k.id}: sağlam devrede belirti yok`);
  const t = k.a.map(a => { const r = A.akim(k, a); assert.ok(r && k.b(r), `${k.id}/${a.id}: belirti var`); return A.okuHepsi(k, a); });
  for (const o of t) for (const x of Object.values(o)) assert.ok(Number.isFinite(x));
  for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) assert.ok(k.p.some(([p]) => Math.abs(t[i][p] - t[j][p]) >= .3), `${k.id}: ${k.a[i].id} ile ${k.a[j].id} ayrılır`);
  const n = A.enAz(k); assert.ok(n >= 1 && n <= k.p.length, `${k.id}: en az ${n}`);
  for (let i = 0; i < k.p.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(k.p[i][1] - k.p[j][1], k.p[i][2] - k.p[j][2]) >= 48, `${k.id}: noktalar parmakla ayrılır`);
}
console.log('ok  çözücü ve içerik');

// 3) Ekran
const b = await chromium.launch(), hata = [];
const ac = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: 844 }, hasTouch: true, reducedMotion: 'reduce' }); p.on('pageerror', e => hata.push(e.message)); await p.goto(url + h); await p.waitForSelector('.dm h1'); return p; };
const tasma = async (p, ad) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.dm button,.dm td,.dm th')].every(e => e.scrollWidth <= e.clientWidth + 1)), `${ad}: taşma`);
const gercek = (p, id) => p.evaluate(id => { const k = PirilAriza.VAKA.find(x => x.id === id); return k.son; }, id);
for (const w of [320, 390]) {
  const p = await ac(w, '#ariza'); assert.equal(await p.locator('.az-liste button').count(), 8); await tasma(p, 'liste');
  for (const k of A.VAKA) {
    await p.evaluate(h => { location.hash = h; }, `ariza-${k.id}`); await p.waitForSelector('[data-az-p]'); await tasma(p, `${k.id} ${w}`);
    const son = await gercek(p, k.id), bek = A.okuHepsi(k, k.a.find(a => a.id === son));
    for (const [ad] of k.p) { await p.tap(`[data-az-n="${ad}"] text`); assert.equal(await p.textContent('[data-az-v]'), A.yazi(bek[ad]), `${k.id} ${ad}`); }
    if (w === 320) { // yanlış, sonra doğru
      await p.tap(`[data-az-a="${k.a.find(a => a.id !== son).id}"]`); assert.match(await p.textContent('[data-az-son]'), /Öyle olsaydı .* okurdun/); }
    await p.tap(`[data-az-a="${son}"]`); assert.match(await p.textContent('[data-az-son]'), /Doğru\./); await tasma(p, `${k.id} son`);
    assert.ok(!/NaN|undefined|Infinity/.test(await p.innerHTML('.dm')));
  }
  await p.evaluate(() => { location.hash = 'ariza'; }); await p.waitForSelector('.az-liste'); assert.match(await p.textContent('.dm-top b'), /^8 \/ 32$/);
  await p.close(); console.log(`ok  ${w}px sekiz vaka`);
}
{ const p = await ac(390, '#ariza-led'), gor = new Set(); // dört arıza da gelir
  for (let i = 0; i < 4; i++) { const s = await gercek(p, 'led'); gor.add(s); await p.tap(`[data-az-a="${s}"]`); assert.match(await p.textContent('[data-az-son]'), /Hiç ölçmeden/); await p.tap('[data-az-yeni]'); }
  assert.equal(gor.size, 4);
  { // A tek başına R1'i kanıtlamaz: LED ve kablo arızasında da 9 V okunur
    await p.evaluate(() => { const r = Math.random; PirilAriza.VAKA[0].son = 's'; Math.random = () => 0; document.querySelector('.x').click(); setTimeout(() => { location.hash = 'ariza-led'; setTimeout(() => { Math.random = r; }, 300); }, 200); });
    await p.waitForTimeout(700); assert.equal(await gercek(p, 'led'), 'r'); await p.tap('[data-az-p="A"]'); await p.tap('[data-az-a="r"]'); assert.match(await p.textContent('[data-az-son]'), /kanıtlamıyor/); await p.tap('[data-az-yeni]'); }
  const s = await gercek(p, 'led'), y = v('led').a.filter(a => a.id !== s); await p.tap(`[data-az-a="${y[0].id}"]`); assert.match(await p.textContent('[data-az-son]'), /noktasını ölç/); await p.tap(`[data-az-a="${y[1].id}"]`); assert.match(await p.textContent('[data-az-son]'), /Cevap:/);
  await p.tap('[data-az-son] [data-go]'); await p.waitForSelector('.kart'); await p.close(); }
{ const p = await b.newPage(); p.on('pageerror', e => hata.push(e.message)); await p.addInitScript(() => localStorage.setItem('piril-ariza', '[bozuk')); await p.goto(url + '#ariza'); await p.waitForSelector('.az-liste'); await p.close(); console.log('ok  bozuk kayıt, konu bağlantısı'); }
await b.close(); assert.deepEqual(hata, []); console.log('Hepsi geçti');
