// "Yeni sürüm geldi · Yenile" güncelleme çubuğu: Yenile hiçbir durumda "Yenileniyor…" üzerinde takılmamalı.
// Gerçek Service Worker ile: normal yol, yarış (SW tıklamadan önce kendini etkinleştirir), bekleyen işçi (reg.waiting),
// SKIP_WAITING'i duymayan işçi (zaman aşımı yedeği), SW'siz/ölü işçi ve art arda tıklamalar.
// Çalıştır: node tests/guncelleme.mjs
// Eski bir index.html'e karşı denemek için: GUNCELLEME_INDEX=/yol/index.html node tests/guncelleme.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const altIndex = process.env.GUNCELLEME_INDEX;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json'
};

// sw.js sunumu: ver her artışta yeni bayt (yeni sürüm), mode işçinin davranışını değiştirir.
//  normal: sw.js olduğu gibi (install içinde skipWaiting -> kendiliğinden etkinleşir)
//  wait:   install skipWaiting çağırmaz -> reg.waiting'de bekler, SKIP_WAITING mesajıyla etkinleşir
//  deaf:   install skipWaiting çağırmaz ve SKIP_WAITING dinleyicisi yok -> hiç etkinleşmez
const sw = { ver: 1, mode: 'normal' };
function swBody(src) {
  let s = src;
  if (sw.mode !== 'normal') {
    const before = s;
    s = s.replace('.then(() => { return self.skipWaiting(); })', '.then(() => { return; })');
    assert.notEqual(s, before, 'sw.js install içindeki skipWaiting bulunamadı (test güncellenmeli)');
  }
  if (sw.mode === 'deaf') {
    const before = s;
    s = s.replace("e.data.type === 'SKIP_WAITING'", "e.data.type === 'SKIP_WAITING_YOK'");
    assert.notEqual(s, before, 'sw.js SKIP_WAITING dinleyicisi bulunamadı (test güncellenmeli)');
  }
  return s + `\n// sw-bump-${sw.ver}-${sw.mode}\n` +
    `self.addEventListener('message', e => { if (e.data && e.data.type === 'VER?') e.source.postMessage({ type: 'VER', ver: ${sw.ver} }); });\n`;
}

const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const rel = decodeURIComponent(p === '/' ? '/index.html' : p);
  const f = rel === '/index.html' && altIndex ? altIndex : path.join(root, rel);
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); return r.end(); }
    let body = b;
    if (rel === '/sw.js') body = Buffer.from(swBody(b.toString('utf8')), 'utf8');
    r.writeHead(200, {
      'content-type': types[path.extname(f)] || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    r.end(body);
  });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'chromium' });
const errors = [];

// Her senaryo kendi bağlamında (kendi SW kaydı) çalışır.
async function fresh(name) {
  sw.ver++; sw.mode = 'normal';
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${name} pageerror: ` + e));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${name} console: ` + m.text()); });
  // navs: ana çerçevede başlayan gezinti (yenileme isteği) sayısı; süre ölçümü buna göre yapılır (yük altında
  // sayfanın tam yüklenmesi uzun sürebilir). loads: tamamlanan yüklemeler.
  const st = { navs: 0, loads: 0 };
  page.on('request', q => { if (q.isNavigationRequest() && q.frame() === page.mainFrame()) st.navs++; });
  page.on('load', () => st.loads++);
  await page.goto(url);
  await page.waitForSelector('#fqbtn');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  // Bir kez yenile: sayfa baştan SW denetiminde açılsın (gerçek kullanıcının ikinci açılışı)
  await page.reload();
  await page.waitForSelector('#fqbtn');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  return { ctx, page, st };
}
// Sayfaya işaret koy: yenilenince kaybolur.
const mark = page => page.evaluate(() => {
  window.__marker = true;
  window.__cc = 0;
  sessionStorage.removeItem('cc-at');
  navigator.serviceWorker.addEventListener('controllerchange', () => { window.__cc++; sessionStorage.setItem('cc-at', Date.now()); });
});
// Yeni SW sürümünü yayınla ve güncelleme denetimini tetikle.
async function publish(page, mode) {
  sw.ver++; sw.mode = mode;
  await page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg.update(); });
}
const barShown = page => page.waitForSelector('#upbar:not([hidden])', { timeout: 10000 });
// Tıklamadan sonra yenileme gezintisi ms içinde başlamalı; geçen süreyi döndürür. Sonra yüklemenin bitmesini bekler.
async function waitReload(st, before, ms, what) {
  const t0 = Date.now();
  while (st.navs < before.navs + 1) {
    if (Date.now() - t0 > ms) assert.fail(`${what}: ${ms} ms içinde yenilenmedi (Yenile takıldı)`);
    await sleep(20);
  }
  const took = Date.now() - t0;
  while (st.loads < before.loads + 1) {
    if (Date.now() - t0 > 20000) assert.fail(`${what}: yenileme başladı ama sayfa yüklenmedi`);
    await sleep(20);
  }
  return took;
}
const snap = st => ({ ...st });
async function afterReload(page, what) {
  await page.waitForSelector('#fqbtn');
  assert.equal(await page.evaluate(() => !!window.__marker), false, `${what}: sayfa gerçekten yenilendi`);
}
const btnText = page => page.evaluate(() => document.getElementById('upbtn')?.textContent ?? null);
const barHidden = page => page.evaluate(() => document.getElementById('upbar')?.hidden !== false);
const activeVer = page => page.evaluate(() => new Promise((res, rej) => {
  const c = navigator.serviceWorker.controller;
  if (!c) return res(null);
  const t = setTimeout(() => rej(new Error('VER yanıtı yok')), 3000);
  navigator.serviceWorker.addEventListener('message', function h(e) {
    if (e.data?.type !== 'VER') return;
    navigator.serviceWorker.removeEventListener('message', h);
    clearTimeout(t); res(e.data.ver);
  });
  c.postMessage({ type: 'VER?' });
}));
const regState = page => page.evaluate(async () => {
  const r = await navigator.serviceWorker.getRegistration();
  return { waiting: !!r.waiting, installing: !!r.installing, active: r.active?.state || null };
});

const results = [];
async function scenario(name, fn) {
  const t0 = Date.now();
  try {
    await fn(name);
    console.log(`ok  ${name} (${Date.now() - t0} ms)`);
    results.push([name, true]);
  } catch (e) {
    console.log(`HATA ${name}: ${e.message.split('\n')[0]}`);
    results.push([name, false]);
  }
}

try {
  // 1. Normal yol: yeni sürüm -> çubuk -> hemen Yenile -> 5 sn içinde yenilenir
  await scenario('1 normal yol: çubuk görünür, Yenile 5 sn içinde yeniler', async name => {
    const { ctx, page, st } = await fresh(name);
    await mark(page);
    await publish(page, 'normal');
    await barShown(page);
    assert.match(await page.textContent('#upbar'), /Yeni sürüm geldi/);
    const n = snap(st);
    await page.click('#upbtn');
    await waitReload(st, n, 5000, name);
    await afterReload(page, name);
    assert.equal(await barHidden(page), true, 'yenileme sonrası çubuk gizli');
    assert.notEqual(await btnText(page), 'Yenileniyor…', 'buton "Yenileniyor…" üzerinde kalmadı');
    assert.equal(await activeVer(page), sw.ver, 'yeni SW sürümü etkin');
    await ctx.close();
  });

  // 2. Gerçek dünya yarışı: SW install'da skipWaiting ile kendini etkinleştirir, controllerchange tıklamadan ÖNCE gelir
  await scenario('2 yarış: SW tıklamadan önce etkin + controllerchange geldi, Yenile yine yeniler', async name => {
    const { ctx, page, st } = await fresh(name);
    await mark(page);
    const ver = sw.ver + 1;
    await publish(page, 'normal');
    await barShown(page);
    await page.waitForFunction(() => window.__cc > 0, null, { timeout: 10000 });
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration()).active?.state === 'activated');
    assert.equal(await activeVer(page), ver, 'yeni SW tıklamadan önce etkin');
    await sleep(400);
    assert.equal(await page.evaluate(() => !!window.__marker), true, 'controllerchange kendiliğinden yenilemedi (kullanıcı tıklamadı)');
    const n = snap(st);
    await page.click('#upbtn');
    await waitReload(st, n, 5000, name);
    await afterReload(page, name);
    assert.equal(await barHidden(page), true, 'yenileme sonrası çubuk gizli');
    await ctx.close();
  });

  // 3. Bekleyen işçi: install skipWaiting çağırmaz -> reg.waiting; sayfa yenilenince çubuk açılışta görünür;
  //    Yenile -> SKIP_WAITING -> controllerchange ile (yedek süreden önce) yenilenir, yeni işçi etkin olur
  await scenario('3 bekleyen işçi: açılışta çubuk, SKIP_WAITING ile yenileme, yeni işçi etkin', async name => {
    const { ctx, page, st } = await fresh(name);
    const oldVer = await activeVer(page);
    await publish(page, 'wait');
    const newVer = sw.ver;
    await barShown(page);
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()).waiting, null, { timeout: 10000 });
    await page.reload();
    await page.waitForSelector('#fqbtn');
    await barShown(page); // reg.waiting dalı
    assert.deepEqual(await regState(page), { waiting: true, installing: false, active: 'activated' }, 'işçi hâlâ bekliyor');
    assert.equal(await activeVer(page), oldVer, 'eski işçi hâlâ denetimde');
    await mark(page);
    const n = snap(st);
    const clickAt = Date.now();
    await page.click('#upbtn');
    await waitReload(st, n, 5000, name);
    await afterReload(page, name);
    const ccAt = +(await page.evaluate(() => sessionStorage.getItem('cc-at')));
    assert.ok(ccAt && ccAt - clickAt < 2300, `SKIP_WAITING -> controllerchange yedek süreden önce geldi (${ccAt ? ccAt - clickAt : 'yok'} ms)`);
    assert.equal(await barHidden(page), true, 'yenileme sonrası çubuk gizli');
    assert.equal(await activeVer(page), newVer, 'yeni işçi etkin');
    assert.equal((await regState(page)).waiting, false, 'bekleyen işçi kalmadı');
    await ctx.close();
  });

  // 4. Yedek: işçi SKIP_WAITING'i duymaz -> yine de ~2,5 sn sonra yenilenir
  await scenario('4 yedek: SKIP_WAITING duymayan işçide zaman aşımıyla yenileme', async name => {
    const { ctx, page, st } = await fresh(name);
    await mark(page);
    await publish(page, 'deaf');
    await barShown(page);
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()).waiting, null, { timeout: 10000 });
    const n = snap(st);
    await page.click('#upbtn');
    const took = await waitReload(st, n, 4500, name);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('cc-at')), null, 'controllerchange gelmedi (işçi etkinleşmedi)');
    assert.ok(took >= 1500, `yenileme yedek zamanlayıcıyla geldi (${took} ms)`);
    await afterReload(page, name);
    await ctx.close();
  });

  // 5. SW yok / ölü işçi: showUpdate(null) ve state 'redundant' sahte işçi -> Yenile doğrudan yeniler
  await scenario('5 SW yok / ölü işçi: Yenile doğrudan yeniler', async name => {
    const { ctx, page, st } = await fresh(name);
    for (const kind of ['null', 'redundant']) {
      await mark(page);
      await page.evaluate(kind => {
        if (kind === 'null') window.PirilSW.showUpdate(null);
        else window.PirilSW.showUpdate({ state: 'redundant', postMessage() { window.__posted = true; } });
      }, kind);
      await barShown(page);
      const n = snap(st);
      await page.click('#upbtn');
      await waitReload(st, n, 5000, `${name} (${kind})`);
      await afterReload(page, `${name} (${kind})`);
      assert.equal(await barHidden(page), true, `${kind}: yenileme sonrası çubuk gizli`);
    }
    await ctx.close();
  });

  // 6. Art arda tıklamalar: tek yenileme, sonra 3,5 sn sakin (yedek zamanlayıcı + controllerchange iki kez yenilemez)
  await scenario('6 art arda tıklama: tam bir yenileme, döngü/hata yok', async name => {
    const { ctx, page, st } = await fresh(name);
    for (const mode of ['wait', 'normal']) {
      await mark(page);
      await publish(page, mode);
      await barShown(page);
      if (mode === 'wait') await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()).waiting, null, { timeout: 10000 });
      else await page.waitForFunction(() => window.__cc > 0, null, { timeout: 10000 });
      const n = snap(st);
      await page.evaluate(() => {
        const b = document.getElementById('upbtn');
        b.onclick(); b.onclick(); b.onclick(); // butonun devre dışı kalmasından önceki hızlı tıklamalar
        b.click(); b.click();
      });
      await waitReload(st, n, 5000, `${name} (${mode})`);
      await afterReload(page, `${name} (${mode})`);
      await sleep(3500);
      assert.deepEqual([st.navs - n.navs, st.loads - n.loads], [1, 1], `${mode}: tıklamadan sonra tam bir yenileme`);
      assert.equal(await barHidden(page), true, `${mode}: çubuk gizli`);
      assert.equal(await activeVer(page), sw.ver, `${mode}: yeni işçi etkin`);
    }
    await ctx.close();
  });

  const bad = results.filter(r => !r[1]);
  assert.equal(bad.length, 0, 'düşen senaryolar: ' + bad.map(r => r[0]).join(', '));
  assert.deepEqual(errors, [], 'konsol/sayfa hatası yok');
  console.log('Hepsi geçti');
} finally {
  await browser.close();
  srv.close();
}
