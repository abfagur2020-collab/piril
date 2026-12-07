// Ders girişi ve çıkışı: ped sesi, kilitli ped, "Hazır mısın?" sahnesi, Başla'da akım çizgisi, yarıda çıkış onayı.
// Çalıştır: node tests/giris.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href;
const browser = await chromium.launch(), errors = [];
const open = async (opt = {}, hash = '') => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, ...opt });
  await page.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url + hash);
  await page.evaluate(() => { window.__snd = []; const o = snd; snd = (n, at) => { __snd.push(n); return o(n, at); }; });
  return page;
};
const sounds = page => page.evaluate(() => __snd.splice(0));
const hash = page => page.evaluate(() => location.hash.slice(1));
const answer = async page => {
  const t = await page.evaluate(() => C.q.t);
  if (t === 'sira') { for (const o of await page.locator('.opt').all()) await o.click(); }
  else if (t === 'mc') await page.click('.opt');
  else await page.fill('#n', '1');
  await page.click('#ok'); await page.waitForFunction(() => C.checked);
};
try {
  const page = await open();
  // 1. Açık ped: vızz-tık sesi; konu anlatımına gider. Sorulara başla: "Hazır mısın?" sahnesi, soru henüz yok.
  await page.click('.node[data-go="konu-1-1"]');
  assert.deepEqual(await sounds(page), ['ped']);
  await page.waitForSelector('.kart');
  await page.click('button:has-text("Sorulara başla")');
  await page.waitForSelector('.rdy');
  const r = await page.evaluate(() => ({ h1: document.querySelector('.rdy h1').textContent, m: document.querySelector('.rdy .rm').textContent, u: document.querySelector('.rdy .ru').textContent,
    go: document.querySelector('#rgo').textContent.trim(), q: !!document.querySelector('h1.q'), C, hash: location.hash, focus: document.activeElement.id, sw: getComputedStyle(document.querySelector('.rdy')).position }));
  assert.deepEqual(r, { h1: 'Elektrik yükü', m: '6 soru · ~3 dk' + 'Kolay', u: 'U1Yük, akım, gerilim', go: 'Başla', q: false, C: null, hash: '#ders-1-1', focus: 'rdh', sw: 'fixed' });
  await page.waitForTimeout(1000);
  assert.ok((await sounds(page)).includes('hazir'), 'Pırıl konunca hazır sesi');
  // Geri: konu anlatımına döner.
  await page.click('#rgeri');
  await page.waitForFunction(() => location.hash === '#konu-1-1' && document.querySelector('.kart'));
  // 2. Başla: ilk soru aynı anda çizilir ve 100 ms içinde tıklanır; akım çizgisi üstte, dokunmayı engellemez, kendiliğinden kalkar.
  await page.click('button:has-text("Sorulara başla")'); await page.waitForSelector('.rdy #rgo');
  await page.click('#rgo');
  const t0 = Date.now(), qt = await page.evaluate(() => C.q.t);
  if (qt === 'mc' || qt === 'sira') {
    await page.click('.opt', { timeout: 100, force: true });
    assert.ok(Date.now() - t0 < 100 && await page.evaluate(() => (C.q.t === 'sira' ? true : C.ans !== null) && document.querySelector('.opt').getAttribute('aria-pressed') === 'true'), 'ilk soru hemen tıklanır (akım çizgisinin altından)');
  } else {
    await page.click('#n', { timeout: 100, force: true });
    assert.ok(Date.now() - t0 < 100 && await page.evaluate(() => document.activeElement.id === 'n'), 'ilk soru hemen odaklanır (akım çizgisinin altından)');
  }
  assert.deepEqual(await page.evaluate(() => { const s = document.querySelector('.swp'); return [!!s, s && getComputedStyle(s).pointerEvents, s?.getAttribute('aria-hidden'), C.lid, C.n, location.hash]; }), [true, 'none', 'true', '1-1', 0, '#ders-1-1']);
  assert.ok((await sounds(page)).includes('basla'));
  await page.waitForTimeout(800);
  assert.equal(await page.locator('.swp').count(), 0, 'çizgi kalktı');

  // 3. Çıkış onayı: cevap verilmeden ✕ hemen çıkar.
  await page.click('.top .x');
  await page.waitForFunction(() => location.hash === '#ana' && document.querySelector('.node'));
  assert.equal(await page.locator('#qd').count(), 0);
  // Konusu olmayan ders: ped doğrudan sahneye gelir; Enter başlatır.
  await page.evaluate(() => { delete LESSONS.find(x => x.id === '2-1').k; route(); });
  await page.click('.node[data-go="ders-2-1"]'); await page.waitForSelector('.rdy');
  await page.keyboard.press('Enter');
  await page.waitForSelector('h1.q');
  assert.equal(await page.evaluate(() => C.lid), '2-1', 'Enter ile başladı');
  // Bir cevaptan sonra ✕: diyalog. Odak Devam et'te, Tab döngüde kalır, Esc aynı soruda bırakır.
  await page.evaluate(() => { location.hash = 'ana'; }); await page.waitForSelector('.node');
  await page.click('.node[data-go="konu-1-1"]'); await page.waitForSelector('.kart');
  await page.click('button:has-text("Sorulara başla")'); await page.click('#rgo');
  await answer(page);
  const q0 = await page.$eval('h1.q', e => e.textContent);
  await page.click('.top .x');
  await page.waitForSelector('#qd [role="dialog"][aria-modal="true"]');
  assert.deepEqual(await page.evaluate(() => [document.activeElement.id, document.querySelector('#qdh').textContent, document.querySelector('#qdp').textContent, location.hash, document.querySelector('main').inert, !!document.querySelector('#qd .tr')]),
    ['qdk', 'Gidiyor musun?', 'Bu dersteki ilerlemen kaybolacak.', '#ders-1-1', true, true]);
  const foc = [];
  for (const k of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) { await page.keyboard.press(k); foc.push(await page.evaluate(() => document.activeElement.id)); }
  assert.deepEqual(foc, ['qdc', 'qdk', 'qdc', 'qdk'], 'odak tuzağı');
  await page.keyboard.press('Escape');
  assert.deepEqual(await page.evaluate(() => [!!document.querySelector('#qd'), document.querySelector('h1.q').textContent, C.dn, location.hash, document.querySelector('main').inert]), [false, q0, 1, '#ders-1-1', false]);
  // Arka plana dokunmak da Devam et.
  await page.click('.top .x'); await page.waitForSelector('#qd');
  await page.mouse.click(195, 60); assert.equal(await page.locator('#qd').count(), 0);
  // Android geri tuşu: aynı soruda diyalog açılır; Devam et kapatır.
  await page.goBack(); await page.waitForSelector('#qd');
  assert.deepEqual(await page.evaluate(() => [location.hash, document.querySelector('h1.q').textContent]), ['#ders-1-1', q0]);
  await page.click('#qdk'); assert.equal(await page.locator('#qd').count(), 0);
  // Çık: ana sayfaya döner.
  await page.click('.top .x'); await page.click('#qdc');
  await page.waitForFunction(() => location.hash === '#ana' && document.querySelector('.node'));
  assert.equal(await page.locator('#qd').count(), 0);

  // 4. Kilitli ped: kilit sesi, kısa titreme; ders açılmaz.
  await sounds(page);
  const lk = await page.evaluate(() => { const n = document.querySelector('.node[disabled]'); n.scrollIntoView({ block: 'center' }); const b = n.getBoundingClientRect(); return { x: b.left + 40, y: b.top + b.height / 2, go: n.dataset.go }; });
  await page.mouse.click(lk.x, lk.y);
  assert.deepEqual(await sounds(page), ['kilit']);
  assert.ok(await page.evaluate(go => document.querySelector(`.node[data-go="${go}"] .pad`).classList.contains('nope'), lk.go), 'titredi');
  await page.waitForTimeout(400);
  assert.equal(await hash(page), 'ana', 'kilitli ders açılmadı');

  // 5. Tekrar ve antrenman doğrudan başlar; doğrudan start() ve adresle açılış da.
  await page.evaluate(() => { S.box['1-1-1'] = [0, 0]; S.box['1-1-2'] = [0, 0]; route(); location.hash = 'tekrar'; }); // 2 soru: biri cevaplanınca oturum bitmesin, çıkış onayı çıksın await page.waitForSelector('[data-go="tekrar-coz"]');
  await page.click('[data-go="tekrar-coz"]'); await page.waitForSelector('h1.q');
  assert.equal(await page.locator('.rdy').count(), 0, 'tekrar-coz sahnesiz');
  await answer(page); await page.click('.top .x');
  assert.equal(await page.textContent('#qdp'), 'Kalan tekrarlar sonra da seni bekler.');
  await page.click('#qdc'); await page.waitForFunction(() => location.hash === '#tekrar' && !document.querySelector('h1.q'));
  await page.click('[data-go="pratik-1"]'); await page.waitForSelector('h1.q');
  assert.equal(await page.locator('.rdy').count(), 0, 'pratik sahnesiz');
  await page.evaluate(() => { location.hash = 'ana'; }); await page.waitForSelector('.node');
  await page.evaluate(() => start(['1-1-1'], '1-1')); assert.equal(await page.locator('h1.q').count(), 1, 'start() sahnesiz');
  await page.evaluate(() => { location.hash = 'ders-1-1'; }); await page.waitForFunction(() => C?.lid === '1-1' && C.total === 6 && document.querySelector('h1.q'));
  assert.equal(await page.locator('.rdy').count(), 0, 'adresle açılış sahnesiz');
  await page.close();

  // 6. Azaltılmış hareket: sahne durağan, akım çizgisi yok.
  const calm = await open({}, '');
  await calm.emulateMedia({ reducedMotion: 'reduce' });
  await calm.evaluate(() => { delete LESSONS.find(x => x.id === '2-1').k; route(); });
  await calm.click('.node[data-go="ders-2-1"]'); await calm.waitForSelector('.rdy');
  assert.deepEqual(await calm.evaluate(() => [document.querySelector('.rdy').getAnimations({ subtree: true }).map(a => a.animationName + ':' + a.effect.target.outerHTML.slice(0, 60)).join(), getComputedStyle(document.querySelector('.rfl')).transform, getComputedStyle(document.querySelector('.rfl')).opacity]), ['', 'none', '1']);
  await calm.click('#rgo'); assert.equal(await calm.locator('.swp').count(), 0);
  await calm.waitForSelector('h1.q');
  await calm.close();
  assert.deepEqual(errors, []);
  console.log('giris: tüm kontroller geçti');
} finally { await browser.close(); }
