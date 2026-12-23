// İngilizce arıza masası demosu (en/): dil paketi eksiksiz, sayfa tek başına çalışır, Türkçe uygulamanın çevrimdışı kopyasını ezmez.
import './_profil.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join, normalize } from 'node:path';
const req = createRequire(import.meta.url), { chromium } = req('playwright'), A = req('../js/ariza.js'), EN = req('../en/ariza-en.js');
const TR = /[çğıöşüÇĞİÖŞÜ]|\d,\d/;

// 1) Paket: her metnin karşılığı var, çevrilmemiş metin yok
assert.equal(A.yazi(3.7), '3,70 V'); assert.deepEqual(Object.keys(EN.ui).sort(), Object.keys(A.UI).sort());
for (const [a, m] of Object.entries(A.UI)) assert.deepEqual((EN.ui[a].match(/\{\d\}/g) || []).sort(), (m.match(/\{\d\}/g) || []).sort(), `${a}: aynı boşluklar`);
for (const k of A.VAKA) {
  const e = EN.vaka[k.id]; assert.ok(e?.ad && e.s, k.id);
  for (const p of k.p) assert.ok(e.p[p[0]], `${k.id}/${p[0]}`);
  for (const a of k.a) assert.ok(e.a[a.id]?.ad && e.a[a.id]?.n, `${k.id}/${a.id}`);
}
assert.doesNotMatch(JSON.stringify({ ...EN, etiket: Object.values(EN.etiket) }), TR); // etiket anahtarları Türkçe şema sözcükleridir
A.paket(EN); assert.equal(A.yazi(3.7), '3.70 V'); assert.equal(A.yazi(-0.7), '−0.70 V');
for (const k of A.VAKA) assert.doesNotMatch(JSON.stringify([k.ad, k.s, k.c.map(e => e.slice(5)), k.p.map(p => p[3]), k.a.map(a => [a.ad, a.n])]), TR, k.id);
console.log('ok  dil paketi');

// 2) Sayfa. Sunucu, form adresini isteğe göre doldurur.
const kok = fileURLToPath(new URL('..', import.meta.url)), TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
let form = '';
const srv = createServer(async (q, r) => { try { let y = normalize(new URL(q.url, 'http://x').pathname); if (y.endsWith('/')) y += 'index.html'; let d = await readFile(join(kok, y)); if (y === '/en/index.html') d = d.toString().replace(/data-form="[^"]*"/, `data-form="${form}"`); r.writeHead(200, { 'content-type': TUR[extname(y)] || 'text/plain' }).end(d); } catch { r.writeHead(404).end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch(), hata = [];
const ac = async (h = '', o = {}, init) => {
  const x = await b.newContext({ viewport: { width: o.w || 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce', colorScheme: o.tema || 'light' }), p = await x.newPage(); p.dis = []; p.setDefaultTimeout(8000);
  p.on('pageerror', e => hata.push(e.message)); p.on('console', m => m.type() === 'error' && hata.push(m.text())); p.on('request', q => !q.url().startsWith(URL0) && p.dis.push(q.url()));
  if (init) await p.addInitScript(init); await p.goto(URL0 + 'en/' + h); await p.waitForSelector('main h1'); return p; };
const temiz = async (p, ad) => {
  assert.deepEqual(await p.evaluate(() => { const k = [...document.querySelectorAll('.ckt text')].map(e => [e.textContent, e.getBoundingClientRect()]).filter(x => x[0].trim()); return k.flatMap(([a, m], i) => k.slice(i + 1).filter(([, n]) => m.left + 1 < n.right && n.left + 1 < m.right && m.top + 3 < n.bottom && n.top + 3 < m.bottom).map(x => a + '|' + x[0])); }), [], `${ad}: şemada üst üste yazı`);
  assert.doesNotMatch(await p.evaluate(() => document.title + document.body.innerText + [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join()), /[çğıöşüÇĞİÖŞÜ]|\d,\d|\{\d|undefined|NaN/, `${ad}: metin`);
  assert.deepEqual(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth ? ['sayfa'] : [...document.querySelectorAll('main button,main a,main td,main th')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)), [], `${ad}: taşma`); };
const son = (p, id) => p.evaluate(id => PirilAriza.VAKA.find(k => k.id === id).son, id);
await Promise.all([[320, 'light'], [390, 'dark']].map(async ([w, tema]) => {
  const p = await ac('', { w, tema }); assert.equal(await p.getAttribute('html', 'lang'), 'en'); assert.equal(await p.locator('.az-liste button').count(), 8); await temiz(p, 'liste');
  for (const k of A.VAKA) {
    await p.tap(`[data-go="ariza-${k.id}"]`); await p.waitForSelector('[data-az-p]'); assert.equal(new URL(p.url()).hash, '#' + k.id); await temiz(p, k.id);
    const s = await son(p, k.id), bek = A.okuHepsi(k, k.a.find(a => a.id === s));
    for (const [n] of k.p) { await p.tap(`[data-az-p="${n}"]`); assert.equal(await p.textContent('[data-az-v]'), A.yazi(bek[n])); }
    await p.tap(`[data-az-a="${k.a.find(a => a.id !== s).id}"]`); assert.match(await p.textContent('[data-az-son]'), /you would read/); await temiz(p, k.id + ' yanlış');
    await p.tap(`[data-az-a="${s}"]`); assert.match(await p.textContent('[data-az-son]'), /Correct\./); await temiz(p, k.id + ' son');
    assert.equal(await p.locator('[data-form-git]').count(), 0); // form adresi boş
    await p.tap('.x'); await p.waitForSelector('.az-liste');
  }
  assert.match(await p.textContent('.dm-top b'), /^8 \/ 32$/); assert.deepEqual(p.dis, []); assert.equal(await p.evaluate(() => localStorage.getItem('piril-ariza')), null);
  await p.goBack(); await p.waitForSelector('[data-az-p]'); await p.context().close(); }));
console.log('ok  320 ve 390 px, sekiz devre');
{ const p = await ac('#yok'); assert.equal(await p.locator('.az-liste button').count(), 8); await p.context().close(); }
{ const p = await ac('#led', {}, () => Object.defineProperty(window, 'localStorage', { get() { throw new Error('kapalı'); } }));
  await p.tap(`[data-az-a="${await son(p, 'led')}"]`); assert.match(await p.textContent('[data-az-son]'), /Correct\./); await p.tap('.x'); assert.match(await p.textContent('.dm-top b'), /^1 \/ 32$/); await p.context().close(); }
console.log('ok  bilinmeyen adres, kapalı depolama');
for (const kotu of ['javascript:alert(1)', 'http://ornek.com/f']) { form = kotu; const p = await ac('#led'); await p.tap(`[data-az-a="${await son(p, 'led')}"]`); assert.equal(await p.locator('[data-form-git]').count(), 0, kotu); await p.context().close(); }
{ form = 'https://forms.gle/ornek'; const p = await ac(); assert.equal(await p.locator('[data-form-git]').count(), 0); await p.tap('[data-go="ariza-led"]'); await p.waitForSelector('[data-az-p]'); const s = await son(p, 'led'); assert.equal(await p.locator('[data-form-git]').count(), 0);
  await p.tap(`[data-az-a="${s}"]`); const a = p.locator('[data-form-git]'); await a.waitFor(); assert.equal(await a.getAttribute('href'), form); assert.match(await a.getAttribute('rel'), /noopener/); await temiz(p, 'form');
  await p.tap('.x'); assert.equal(await p.locator('[data-form-git]').count(), 1); assert.deepEqual(p.dis, []); await p.context().close(); }
console.log('ok  form');

// 3) Service worker: en/ ziyareti çevrimdışı Türkçe kabuğu ezmez
{ const x = await b.newContext(), p = await x.newPage(); await p.goto(URL0 + 'privacy.html'); await p.evaluate(async () => { await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); });
  for (const y of ['en/', 'en/index.html']) { await p.goto(URL0 + y); await p.waitForSelector('main h1'); await p.waitForTimeout(400); }
  assert.equal(await p.evaluate(async () => { const c = await caches.open((await caches.keys()).find(k => k.startsWith('piril-v'))); return /<html lang="(\w+)/.exec(await (await c.match('/')).text())[1]; }).catch(e => e.message), 'tr', 'çevrimdışı kabuk Türkçe kalır'); await x.close(); }
console.log('ok  çevrimdışı kabuk');
await b.close(); srv.close(); assert.deepEqual(hata, []); console.log('Hepsi geçti');
