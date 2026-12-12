// Ana sayfa "Devam et" kartı: sıradaki dersi gösterir, düğmesi yoldaki sıradaki pede dokunur; her ders bitince kart yok.
// Yol pedleri: bitmiş derste tik, zikzak kayması ve kıvrımlı yol çizgisi pedlerin merkezinden geçer. Çalıştır: node tests/devam.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href;
const browser = await chromium.launch(), errors = [];
const open = async state => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript(s => { localStorage.setItem('piril-hos', '1'); if (s && !sessionStorage.getItem('t')) { sessionStorage.setItem('t', '1'); localStorage.setItem('piril-v1', JSON.stringify(s)); } }, state);
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url); await page.waitForSelector('.node.next, .pcb');
  return page;
};
try {
  // 1. Yeni kullanıcı: kart ilk dersi gösterir, düğme "Başla"; dokununca ilk dersin konu anlatımı açılır.
  let page = await open();
  assert.match(await page.textContent('.cont .ck'), /Ünite 1 · Ders 1\//);
  assert.equal(await page.textContent('#cont b'), 'Başla');
  const nm = await page.evaluate(() => LESSONS[0].name);
  assert.ok((await page.textContent('#cont span')).includes(nm), 'kartta sıradaki dersin adı');
  await page.click('#cont');
  await page.waitForFunction(() => location.hash === '#konu-1-1');
  await page.close();

  // 2. İki ders bitmiş: kart 3. dersi, düğme "Devam et"; bitmiş pedlerde tik, sıradakinde numara; dokununca .node.next ile aynı yer.
  page = await open({ xp: 40, done: { '1-1': 3, '1-2': 4 } });
  assert.match(await page.textContent('.cont .ck'), /Ders 3\//);
  assert.equal(await page.textContent('#cont b'), 'Devam et');
  assert.equal(await page.locator('.node.done .pad i svg').count(), 2, 'bitmiş iki pedde tik');
  assert.equal((await page.textContent('.node.next .pad i')).trim(), '3');
  const go = await page.getAttribute('.node.next', 'data-go');
  // Yol çizgisi: her pedin merkezinden geçer (kıvrım düğümleri ped merkezleri)
  const off = await page.evaluate(() => {
    const road = document.querySelector('.road'), svg = road.querySelector('svg').getBoundingClientRect(), d = road.querySelector('path').getAttribute('d');
    const pts = [...d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)(?=C|$)/g)].map(m => [+m[1], +m[2]]);
    return [...road.querySelectorAll('.pad')].map((p, i) => { const b = p.getBoundingClientRect(); return Math.hypot(b.left + b.width / 2 - svg.left - pts[i][0], b.top + b.height / 2 - svg.top - pts[i][1]); });
  });
  assert.ok(off.every(v => v < 1.5), `yol pedlerin merkezinden geçer: ${off.map(v => v.toFixed(1))}`);
  await page.click('#cont');
  await page.waitForFunction(g => location.hash === '#' + g, go);
  await page.close();

  // 3. Her ders bitmiş: kart yok, sayfa hatasız.
  page = await open({ xp: 9999, done: Object.fromEntries((await (async () => { const p = await open(); const ids = await p.evaluate(() => LESSONS.map(l => l.id)); await p.close(); return ids; })()).map(id => [id, 1])) });
  assert.equal(await page.locator('.cont').count(), 0, 'her ders bitince kart yok');
  await page.close();
  assert.deepEqual(errors, []);
  console.log('ok devam: kart, düğme, pedler ve yol');
} catch (e) { console.log('BAŞARISIZ:', e.message); process.exitCode = 1; }
await browser.close();
