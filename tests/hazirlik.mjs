// Mülakat günü planı: dersler son 3 günden önce biter, uç tarihler, ekran ve ana sayfa kartı. Çalıştır: node tests/hazirlik.mjs
import './_profil.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium } = req('playwright'), { plan, ALAN } = req('../js/hazirlik.js'), url = new URL('../index.html', import.meta.url).href;
const P = o => plan({ bugun: 100, hedef: 120, kalan: 10, yapilan: 0, vade: 0, bitti: [], ...o }), is = (s, id) => s.isler.find(i => i.id === id);
for (let g = 4; g <= 60; g++) for (const k of [1, 7, 24, 38]) { // her gün verilen kadar çalışan biri son 3 günden önce bitirir
  let kalan = k, yet = P({ hedef: 100 + g, kalan: k }).yetismez;
  for (let d = 0; d < g - 3; d++) { const s = P({ bugun: 100 + d, hedef: 100 + g, kalan }), n = is(s, 'ders')?.n || 0; assert.ok(n <= 5); kalan -= Math.min(n, kalan); }
  assert.equal(kalan, yet, `${g} gün, ${k} ders`); }
for (const g of [1, 2, 3]) { const s = P({ hedef: 100 + g }); assert.equal(s.mod, 'son'); assert.ok(!is(s, 'ders') && is(s, 'dalga')); }
assert.equal(P({ hedef: 100 }).mod, 'bugun'); assert.equal(P({ hedef: 99 }).mod, 'bitti'); assert.equal(P({ hedef: 99 }).isler.length, 0);
{ const s = P({ kalan: 0 }); assert.ok(!is(s, 'ders') && s.isler.length === 2, 'dersleri bitene prova'); }
assert.equal(is(P({ kalan: 9, yapilan: 1 }), 'ders').ok, true); assert.equal(is(P({ vade: 4 }), 'tekrar').ok, false); assert.equal(is(P({ bitti: ['tekrar'] }), 'tekrar').ok, true);
console.log('ok  plan hesabı');

const b = await chromium.launch(), hata = [];
const ac = async (h, on = {}, w = 390) => { const p = await b.newPage({ viewport: { width: w, height: 844 }, hasTouch: true, reducedMotion: 'reduce' }); p.on('pageerror', e => hata.push(e.message)); await p.addInitScript(o => { if (!sessionStorage.t) { sessionStorage.t = 1; for (const k in o) localStorage.setItem(k, o[k]); } }, on); await p.goto(url + h); await p.waitForSelector('#app main', { state: 'attached' }); return p; };
const tasma = async (p, ad) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${ad}: taşma`);
for (const w of [320, 390]) {
  const p = await ac('#mulakat-sim', {}, w); await p.tap('[data-go="plan"]'); await p.waitForSelector('#hzt'); await tasma(p, 'plan');
  await p.tap('#hzk'); assert.match(await p.textContent('#hzo'), /tarih seç/); assert.equal(await p.evaluate(() => localStorage.getItem('piril-plan')), null);
  const gun = n => p.evaluate(n => new Date((dayNum() + n) * 864e5).toISOString().slice(0, 10), n);
  await p.fill('#hzt', await gun(-2)); await p.tap('#hzk'); assert.equal(await p.evaluate(() => localStorage.getItem('piril-plan')), null, 'geçmiş tarih kaydedilmez');
  await p.fill('#hzt', await gun(20)); await p.tap('.hz-a label:nth-of-type(1)'); assert.match(await p.textContent('#hzo'), /^20 gün, \d+ ders: günde \d ders\.$/);
  await p.tap('#hzk'); await p.waitForSelector('.hz'); await tasma(p, 'ana'); assert.match(await p.textContent('.hz h2'), /Mülakatına 20 gün/); assert.equal(await p.locator('.hz-i').count(), 2);
  const n = await p.evaluate(() => { const u = PirilHazirlik.ALAN.guc.unite, l = LESSONS.filter(x => u.includes(x.unit)); S.done[l[0].id] = 3; S.done[l[1].id] = 3; document.body.dataset.x = ''; return UNITS.length; }); assert.ok(n >= 11);
  assert.ok(await p.evaluate(() => PirilHazirlik.gunluk(hzVeri()).isler[0].ok), 'bugün biten ders sayılır');
  await p.evaluate(() => PirilHazirlik.isaret('ariza', dayNum())); assert.ok(await p.evaluate(() => PirilHazirlik.gunluk(hzVeri()).isler[1].ok));
  await p.close(); console.log(`ok  ${w}px`);
}
{ const g = Math.floor(Date.now() / 864e5); const p = await ac('#ana', { 'piril-plan': JSON.stringify({ hedef: g - 5, alan: 'guc' }) }); assert.match(await p.textContent('.hz h2'), /geçti/); await p.evaluate(() => { location.hash = 'plan'; }); await p.tap('#hzs'); await p.waitForFunction(() => !document.querySelector('.hz')); assert.equal(await p.evaluate(() => localStorage.getItem('piril-plan')), null); await p.close(); }
for (const k of ['{', '[]', 'null', '{"hedef":"x","alan":"guc"}', '{"hedef":99999,"alan":"toString"}', '{"hedef":99999,"alan":"guc","bitti":5}']) { const p = await ac('#ana', { 'piril-plan': k }); assert.ok(await p.locator('.scr').count(), k); await p.close(); }
{ const p = await ac('#ana'); assert.ok(await p.evaluate(a => a.every(u => u.unite.every(i => UNITS[i] && !LESSONS.find(l => l.unit === i).op)), Object.values(ALAN))); assert.equal(await p.locator('.hz').count(), 0); await p.close(); }
await b.close(); assert.deepEqual(hata, []); console.log('ok  geçmiş gün, silme, bozuk kayıt\nHepsi geçti');
