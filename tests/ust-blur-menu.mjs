// Ekran üstü bulanıklık şeridi (body::before, iOS kaydırma camı) ve açılır cam menünün yaylı/sıralı animasyonu.
// Şerit: en üstte görünmez; sekme (yatay ray) ya da pencere kaydırılınca belirir, geri dönünce kaybolur; dokunuşları geçirir;
// alt sayfada kendi şeridi; "Saydamlığı azalt" açıkken opak. Menü: açılışta taşmalı büyüme (ölçek > 1), seçenekler sırayla,
// kapanış ~250 ms içinde, azaltılmış harekette anında solma, klavye çalışır.
// Çalıştır: node tests/ust-blur-menu.mjs   (EKRAN=klasör verilirse açık/koyu ekran görüntüleri oraya yazılır)
import './_profil.mjs';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', json: 'application/json' };
const srv = createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  if (p === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(await readFile(new URL('../index.html', import.meta.url))); }
  if (/^\/(js|img)\//.test(p) && !p.includes('..')) { try { const b = await readFile(new URL('..' + p, import.meta.url)); res.writeHead(200, { 'content-type': (TYPES[p.split('.').pop()] || 'application/octet-stream') + '; charset=utf-8' }); return res.end(b); } catch {} }
  res.writeHead(404); res.end();
}).listen(0);
const url = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch(), errors = [];
const SHOT = process.env.EKRAN;

async function yeni(media = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: media.rt || 'no-preference' }, { name: 'prefers-reduced-motion', value: media.rm || 'no-preference' }] });
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  return page;
}
const band = page => page.evaluate(() => { const s = getComputedStyle(document.body, '::before'); return { op: +s.opacity, bf: s.backdropFilter, bg: s.backgroundColor, img: s.backgroundImage, h: s.height, pe: s.pointerEvents, z: s.zIndex, mask: s.maskImage || s.webkitMaskImage, on: document.documentElement.classList.contains('ak-scrolled') }; });
const bandOp = (page, op) => page.waitForFunction(op => +getComputedStyle(document.body, '::before').opacity === op, op, { timeout: 3000 });

try {
  /* ---------------- Üst şerit ---------------- */
  const page = await yeni();
  await page.goto(url + '#ana'); await page.waitForSelector('[data-spane=ana] .scr');
  await page.waitForTimeout(400);
  let b = await band(page);
  assert.equal(b.op, 0, 'en üstte şerit görünmez');
  assert.equal(b.on, false);
  assert.equal(b.pe, 'none', 'dokunuşu geçirir');
  assert.equal(b.h, '44px', 'durum çubuğu (testte 0) + 44 px');
  assert.match(b.bf, /blur\(14px\) saturate\(1\.8\)/, 'buzlu cam');
  assert.match(b.mask, /linear-gradient/, 'aşağı doğru yumuşak sönme');
  assert.equal(b.z, '10');
  // Açık sekme kaydırılınca belirir (~200 ms solma)
  const paneH = await page.$eval('[data-spane=ana]', p => p.scrollHeight - p.clientHeight);
  assert.ok(paneH > 200, 'ana sekme kaydırılabilir');
  await page.$eval('[data-spane=ana]', p => p.scrollTo(0, 3)); await page.waitForTimeout(250);
  assert.equal((await band(page)).op, 0, '4 px eşiğinin altında görünmez');
  const t0 = Date.now();
  await page.$eval('[data-spane=ana]', p => p.scrollTo(0, 260));
  await page.waitForFunction(() => document.documentElement.classList.contains('ak-scrolled'));
  const ara = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(+getComputedStyle(document.body, '::before').opacity)))));
  assert.ok(ara > 0 && ara < 1, 'yumuşak belirme (ara kare: ' + ara + ')');
  await bandOp(page, 1); assert.ok(Date.now() - t0 < 900, 'şerit kısa sürede belirdi');
  // Dokunuş geçer: üst şeritteki noktada şeridin altındaki sekme içeriği bulunur (gövde değil)
  const alt = await page.evaluate(() => { const e = document.elementFromPoint(195, 30); return { body: e === document.body || e === document.documentElement, inPane: !!e?.closest('[data-spane=ana], #ak-svp') }; });
  assert.deepEqual(alt, { body: false, inPane: true }, 'şerit dokunuşu engellemez');
  if (SHOT) await page.screenshot({ path: SHOT + '/ust-blur-acik.png', clip: { x: 0, y: 0, width: 390, height: 160 } });
  // Koyu tema: renk koyu --bg'den gelir
  await page.evaluate(() => document.documentElement.dataset.theme = 'dark'); await page.waitForTimeout(450);
  b = await band(page);
  assert.match(b.img, /srgb 0\.0431373 0\.109804 0\.101961 \/ 0\.8\)/, 'koyu temada --bg (#0b1c1a) tonlu');
  if (SHOT) await page.screenshot({ path: SHOT + '/ust-blur-koyu.png', clip: { x: 0, y: 0, width: 390, height: 160 } });
  await page.evaluate(() => delete document.documentElement.dataset.theme);
  // Başka sekmeye geçince o sekmenin konumu esas (Tekrar en üstte → gizli), geri gelince yine görünür
  await page.click('nav button[data-go=tekrar]');
  await bandOp(page, 0);
  await page.click('nav button[data-go=ana]');
  await bandOp(page, 1);
  // Geri en üste: yine gizli
  await page.$eval('[data-spane=ana]', p => p.scrollTo(0, 0));
  await bandOp(page, 0);
  assert.equal((await band(page)).on, false);

  // Alt sayfa (Sürüm Notları) kendi kaydırıcısında kendi şeridini taşır; şerit sayfanın üstünde, yer kaplamaz
  await page.click('nav button[data-go=ayarlar]'); await page.waitForTimeout(400);
  await page.$eval('#verbtn', e => e.click());
  await page.waitForSelector('#release-notes.is-open'); await page.waitForTimeout(400);
  const sp = () => page.$eval('#release-notes', e => { const s = getComputedStyle(e, '::before'); return { op: +s.opacity, pos: s.position, pe: s.pointerEvents, on: e.classList.contains('ak-scrolled'), barTop: e.querySelector('.ak-sub-bar').getBoundingClientRect().top }; });
  let s0 = await sp();
  assert.deepEqual([s0.op, s0.pos, s0.pe, s0.on], [0, 'sticky', 'none', false]);
  assert.equal(Math.round(s0.barTop), 18, 'şerit alt sayfa düzenini kaydırmaz');
  assert.ok(await page.$eval('#release-notes', e => e.scrollHeight - e.clientHeight > 100), 'sürüm notları kayar'); {
    await page.$eval('#release-notes', e => e.scrollTo(0, 120));
    await page.waitForFunction(() => +getComputedStyle(document.querySelector('#release-notes'), '::before').opacity === 1);
    assert.ok(await page.evaluate(() => document.querySelector('#release-notes').contains(document.elementFromPoint(195, 20))), 'alt sayfada da dokunuş geçer');
    await page.$eval('#release-notes', e => e.scrollTo(0, 0));
    await page.waitForFunction(() => +getComputedStyle(document.querySelector('#release-notes'), '::before').opacity === 0);
  }
  await page.keyboard.press('Escape'); await page.waitForTimeout(450);

  // Pencereyle kayan ekran (Cep Araçları): aynı şerit
  await page.evaluate(() => location.hash = 'araclar');
  await page.waitForFunction(() => !document.getElementById('ak-svp'));
  await page.waitForTimeout(300);
  assert.equal((await band(page)).op, 0, 'araçlar en üstte: gizli');
  const winH = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  assert.ok(winH > 100, 'araçlar ekranı pencereyle kayar (' + winH + ')');
  await page.evaluate(() => scrollTo(0, 150));
  await bandOp(page, 1);
  const alt2 = await page.evaluate(() => { const e = document.elementFromPoint(195, 30); return e !== document.body && e !== document.documentElement && document.getElementById('app').contains(e); });
  assert.equal(alt2, true, 'pencere ekranında da dokunuş geçer');
  await page.evaluate(() => scrollTo(0, 0));
  await bandOp(page, 0);
  // Ders ekranı (pencere): kaydırılabildiyse görünür
  await page.evaluate(() => location.hash = 'konu-1-1'); await page.waitForTimeout(600);
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight > 60), 'konu anlatımı pencereyle kayar'); {
    await page.evaluate(() => scrollTo(0, 60)); await bandOp(page, 1);
    await page.evaluate(() => scrollTo(0, 0)); await bandOp(page, 0);
  }
  await page.close();

  // Saydamlığı azalt: şerit opak, bulanıklık ve maske yok
  const p2 = await yeni({ rt: 'reduce' });
  await p2.goto(url + '#ana'); await p2.waitForSelector('[data-spane=ana] .scr');
  b = await band(p2);
  assert.deepEqual([b.bf, b.mask, b.img], ['none', 'none', 'none']);
  const bgv = await p2.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert.equal(b.bg, bgv, 'opak --bg');
  assert.equal(b.op, 0, 'opak şerit de en üstte görünmez');
  await p2.$eval('[data-spane=ana]', p => p.scrollTo(0, 200)); await bandOp(p2, 1);
  await p2.close();

  /* ---------------- Açılır menü ---------------- */
  const m = await yeni();
  await m.goto(url + '#ayarlar'); await m.waitForSelector('#hedef + .ak-select-trigger');
  await m.waitForTimeout(400);
  // Açılışı kare kare kaydet: menünün ölçeği ve seçeneklerin opaklığı
  const frames = await m.evaluate(() => new Promise(res => {
    const out = [], t0 = performance.now();
    document.querySelector('#hedef + .ak-select-trigger').click();
    (function f() {
      const menu = document.querySelector('.ak-morph-menu');
      if (menu) {
        const tr = getComputedStyle(menu).transform, sc = tr === 'none' ? 1 : +tr.match(/matrix\(([^,]+)/)[1];
        out.push({ t: performance.now() - t0, sc, op: [...document.querySelectorAll('.ak-morph-opt')].map(o => +getComputedStyle(o).opacity) });
      }
      if (performance.now() - t0 < 750) requestAnimationFrame(f); else res(out);
    })();
  }));
  const maxSc = Math.max(...frames.map(f => f.sc));
  assert.ok(maxSc > 1.01, 'yaylı açılış taşar (en büyük ölçek ' + maxSc.toFixed(3) + ')');
  assert.ok(frames.some(f => f.sc < 0.8), 'küçükten büyür');
  assert.equal(frames.at(-1).sc, 1, 'sonunda tam boy');
  assert.ok(frames.some(f => f.op[0] > f.op[2] + 0.15), 'seçenekler sırayla belirir (ilk, sonuncudan önde)');
  assert.deepEqual(frames.at(-1).op, [1, 1, 1]);
  // Seçili tik zıplar (animasyon tanımlı) ve yerinde durur
  assert.equal(await m.$eval('.ak-morph-opt.is-selected .ak-morph-ck', e => getComputedStyle(e).animationName), 'akCkPop');
  // Yerleşim: düğmenin altında, origin düğmede
  const pr = await m.locator('.ak-morph-menu').boundingBox(), br = await m.locator('#hedef + .ak-select-trigger').boundingBox();
  assert.ok(pr.y >= br.y + br.height, 'menü düğmenin altında');
  assert.match(await m.$eval('.ak-morph-menu', e => e.style.transformOrigin), /px 0px$/);
  // Kapanış hızlı: seçimden ~250 ms içinde DOM'dan çıkar, değer değişir
  const kapanis = await m.evaluate(() => new Promise(res => {
    const t0 = performance.now(); document.querySelector('.ak-morph-opt[data-val="60"]').click();
    (function f() { if (!document.querySelector('.ak-morph-wrap')) res(performance.now() - t0); else requestAnimationFrame(f); })();
  }));
  assert.ok(kapanis < 260, 'kapanış ' + Math.round(kapanis) + ' ms');
  assert.equal(await m.evaluate(() => S.goal), 60);
  // Klavye: Enter açar, ok + Enter seçer, odak düğmeye döner; Escape kapatır
  await m.focus('#hedef + .ak-select-trigger');
  await m.keyboard.press('Enter'); await m.waitForSelector('.ak-morph-wrap.is-open');
  assert.equal(await m.getAttribute('#hedef + .ak-select-trigger', 'aria-expanded'), 'true');
  assert.equal(await m.evaluate(() => document.activeElement.dataset.val), '60', 'odak seçili seçenekte');
  await m.keyboard.press('Home'); await m.keyboard.press('Enter');
  await m.waitForFunction(() => !document.querySelector('.ak-morph-wrap'));
  assert.equal(await m.evaluate(() => [S.goal, document.activeElement.id].join()), '20,hedef-trig');
  await m.keyboard.press('Enter'); await m.waitForSelector('.ak-morph-wrap.is-open');
  await m.keyboard.press('Escape'); await m.waitForFunction(() => !document.querySelector('.ak-morph-wrap'));
  assert.equal(await m.evaluate(() => [S.goal, document.activeElement.id].join()), '20,hedef-trig');
  // Dışarı dokunma kapatır
  await m.click('#hedef + .ak-select-trigger'); await m.waitForSelector('.ak-morph-wrap.is-open');
  await m.mouse.click(30, 300); await m.waitForFunction(() => !document.querySelector('.ak-morph-wrap'));
  if (SHOT) { await m.click('#rem + .ak-select-trigger'); await m.waitForTimeout(700); await m.screenshot({ path: SHOT + '/menu-acik.png' }); await m.keyboard.press('Escape'); await m.waitForTimeout(300); }
  await m.close();

  // Azaltılmış hareket: ölçek/kayma/sıra yok, hemen görünür; kapanış hızlı
  const r = await yeni({ rm: 'reduce' });
  await r.goto(url + '#ayarlar'); await r.waitForSelector('#rem + .ak-select-trigger');
  const rf = await r.evaluate(() => new Promise(res => {
    const out = [], t0 = performance.now();
    document.querySelector('#rem + .ak-select-trigger').click();
    (function f() {
      const menu = document.querySelector('.ak-morph-wrap.is-open .ak-morph-menu');
      if (menu) out.push({ t: performance.now() - t0, tr: getComputedStyle(menu).transform, op: +getComputedStyle(menu).opacity, opts: [...document.querySelectorAll('.ak-morph-opt')].map(o => +getComputedStyle(o).opacity + '|' + getComputedStyle(o).transform) });
      if (performance.now() - t0 < 400) requestAnimationFrame(f); else res(out);
    })();
  }));
  assert.ok(rf.length, 'menü açıldı');
  assert.ok(rf.every(f => f.tr === 'none'), 'ölçek yok');
  assert.ok(rf.every(f => f.opts.every(o => o === '1|none')), 'seçenekler sırasız, hemen');
  assert.equal(rf.at(-1).op, 1);
  assert.ok(rf.find(f => f.op === 1).t < 300, 'kısa solma');
  const rk = await r.evaluate(() => new Promise(res => {
    const t0 = performance.now(); document.querySelector('.ak-morph-opt:not(.is-selected)').click();
    (function f() { if (!document.querySelector('.ak-morph-wrap')) res(performance.now() - t0); else requestAnimationFrame(f); })();
  }));
  assert.ok(rk < 200, 'azaltılmış harekette kapanış ' + Math.round(rk) + ' ms');
  await r.close();

  assert.deepEqual(errors, []);
  console.log('ust-blur-menu: tamam');
} catch (e) { console.error('BAŞARISIZ:', e.message, errors); process.exitCode = 1; }
finally { await browser.close(); srv.close(); }
