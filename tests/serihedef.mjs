// Seri hedefi (7/14/30/50 gün): hoş geldinde seçim, ana sayfa takibi (nokta / bölmeli çubuk, ödül), tamamlanınca bir kez kutlama + jeton
// ve bir büyük hedef önerisi, eski 4 öğeli söz kaydının 7 güne taşınması, parseState ve mergeState kuralları, Profil'den başlat/bırak,
// hedefi olmayan eski kullanıcıya kapatılabilir öneri, seri koparsa her uzunlukta nazik kart.
// Çalıştır: node tests/serihedef.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const srv = http.createServer((q, r) => { const p = new URL(q.url, 'http://x').pathname, f = path.join(root, decodeURIComponent(p === '/' ? '/index.html' : p));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch(), errors = [];
const DAY = 864e5, base = new Date(2026, 10, 2, 12).getTime();
async function newCtx(hos) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  if (hos) await ctx.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  await ctx.route('https://accounts.google.com/gsi/client', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.google = { accounts: { id: { initialize() {}, renderButton() {} } } };' }));
  await ctx.route('https://www.gstatic.com/**', r => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => m.type() === 'error' && !/Failed to load resource|ERR_FAILED|firebase/i.test(m.text()) && errors.push(m.text()));
  return [ctx, page];
}
const home = page => page.evaluate(() => { history.replaceState(null, '', location.pathname); route(); });
const card = page => page.evaluate(() => document.querySelector('.soz h2')?.textContent ?? null);
const study = page => page.evaluate(() => { addXp(S, 4, dayNum()); save(); });

try {
  // 1. Hoş geldin: 14 gün seçilir; kart 0/14, 14 nokta, +60 ödül. 14 gün kontrollü saatle: 9/14, sonra bir kez kutlama + 60 jeton ve 30 gün önerisi.
  {
    const [ctx, page] = await newCtx(false);
    await page.clock.setFixedTime(base); await page.goto(url); await page.waitForSelector('.hos');
    await page.click('#tskip'); await page.click('[data-h="k"]'); await page.click('#ksave'); await page.click('[data-g="30"]');
    assert.match(await page.textContent('h1'), /Kaç günlük seri hedefi koyalım\?/);
    await page.click('[data-s="14"]');
    const t0 = await page.evaluate(() => dayNum());
    assert.deepEqual(await page.evaluate(() => [S.plen, S.pledge, S.pcta]), [14, [t0, 0, -1, 0], true]);
    await page.click('#hskip'); await page.waitForSelector('.pcb');
    assert.equal(await card(page), 'Hedef: 0/14 gün');
    assert.equal(await page.locator('.soz .dots li').count(), 14);
    assert.match(await page.textContent('.soz .sodl'), /\+60 jeton ödül/);
    const c0 = await page.evaluate(() => S.coins);
    for (let d = 0; d < 14; d++) {
      await page.clock.setFixedTime(base + d * DAY); await study(page); await home(page);
      if (d < 13) { assert.equal(await card(page), `Hedef: ${d + 1}/14 gün`); assert.equal(await page.locator('.party').count(), 0); }
      if (d === 8) assert.equal(await page.locator('.soz .dots li.on').count(), 9);
    }
    await page.waitForSelector('.party');
    assert.equal(await page.textContent('.party h2'), '14 günlük hedef tamam!');
    assert.match(await page.textContent('.party p'), /14 gün üst üste · \+60 jeton/);
    assert.deepEqual(await page.evaluate(c0 => [S.coins - c0, S.pledge[1], S.pledge[3]], c0), [60, 14, 3]);
    await page.waitForSelector('.party', { state: 'detached', timeout: 5000 });
    await home(page); await home(page); await study(page);
    assert.equal(await page.evaluate(c0 => S.coins - c0, c0), 60, 'jeton bir kez');
    assert.equal(await page.locator('.party').count(), 0, 'kutlama bir kez');
    assert.equal(await page.textContent('.shc h2'), '14 günlük hedef tamam!');
    assert.equal(await page.textContent('#shkoy'), 'Yeni hedef koy');
    assert.equal(await page.getAttribute('.sopt[aria-pressed="true"]', 'data-sl'), '30', 'bir büyük hedef seçili');
    await page.click('#shkoy');
    assert.deepEqual(await page.evaluate(() => [S.plen, S.pledge[1], S.pledge[3]]), [30, 1, 0], 'yeni hedef bugünden sayılır');
    assert.equal(await card(page), 'Hedef: 1/30 gün');
    assert.deepEqual(await page.evaluate(() => [document.querySelectorAll('.soz .sbar li').length, document.querySelectorAll('.soz .sbar li.on').length, document.activeElement.id]), [30, 1, 'sozh']);
    // 5. Seri koparsa 30 günlük hedef de nazikçe biter; "Yeniden söz ver" uzunluğu korur
    await page.clock.setFixedTime(base + 20 * DAY); await home(page);
    assert.equal(await card(page), 'Söz bitti, istersen yeniden başla');
    await page.click('#sozyeni');
    assert.equal(await card(page), 'Hedef: 0/30 gün');
    // 50 gün tamamlanınca öneri yine 50
    await page.evaluate(() => { const t = dayNum(); Object.assign(S, { plen: 50, last: t - 1, streak: 60, freeze: true, pledge: [t - 49, 49, t - 1, 0] }); save(); });
    await study(page); await home(page); await page.waitForSelector('.party');
    assert.equal(await page.textContent('.party h2'), '50 günlük hedef tamam!');
    await home(page);
    assert.equal(await page.getAttribute('.sopt[aria-pressed="true"]', 'data-sl'), '50');
    await ctx.close();
  }

  // 2. parseState: eski 4 öğeli söz 7 gün sayılır; geçersiz uzunluk 7'ye döner; tutulan gün uzunluğu aşarsa söz atılır. mergeState: söz ile uzunluğu aynı cihazdan.
  {
    const [ctx, page] = await newCtx(true);
    await page.goto(url); await page.waitForSelector('.pcb');
    const r = await page.evaluate(() => { const ids = Object.keys(QUESTIONS), P = o => { const s = parseState(JSON.stringify(o), ids); return [s.plen, s.pledge, s.pcta]; };
      return { eski: P({ xp: 5, pledge: [100, 3, 102, 0] }), on4: P({ pledge: [100, 10, 102, 0], plen: 14 }), elli: P({ pledge: [100, 50, 102, 1], plen: 50 }),
        bad: [15, '14', null, 0, 7.5, -7, [14], 1e9].map(plen => P({ pledge: [100, 3, 102, 0], plen })), asar: P({ pledge: [100, 10, 102, 0], plen: 7 }), asar2: P({ pledge: [100, 15, 102, 0], plen: 14 }),
        cta: [P({ pcta: false })[2], P({ pcta: 'x' })[2], P({})[2]] }; });
    assert.deepEqual(r.eski, [7, [100, 3, 102, 0], true], 'eski kayıt: 7 günlük söz');
    assert.deepEqual(r.on4, [14, [100, 10, 102, 0], true]);
    assert.deepEqual(r.elli, [50, [100, 50, 102, 1], true]);
    for (const b of r.bad) assert.deepEqual(b, [7, [100, 3, 102, 0], true], 'geçersiz uzunluk 7');
    assert.deepEqual(r.asar, [7, [], true]); assert.deepEqual(r.asar2, [14, [], true]);
    assert.deepEqual(r.cta, [false, true, true]);
    const m = await page.evaluate(() => { const A = o => Object.assign(fresh(), o), k = s => [s.pledge, s.plen, s.pcta];
      return [k(mergeState(A({ xp: 9, plen: 7, pledge: [100, 2, 101, 0] }), A({ xp: 1, plen: 30, pledge: [105, 1, 105, 0] }))),
        k(mergeState(A({ xp: 1, plen: 30, pledge: [105, 1, 105, 0] }), A({ xp: 9, plen: 7, pledge: [100, 6, 106, 0], pcta: false }))),
        k(mergeState(A({ xp: 9, plen: 14, pledge: [100, 4, 103, 0] }), A({ xp: 1, plen: 14, pledge: [100, 6, 105, 0] }))),
        k(mergeState(A({ xp: 9, pcta: false }), A({ xp: 1 }))), k(mergeState(A({ xp: 9 }), A({ xp: 1, pcta: false }))),
        k(mergeState(A({ xp: 9, plen: 50, pledge: [100, 3, 102, 0] }), A({ xp: 1, pcta: false })))]; });
    assert.deepEqual(m, [[[105, 1, 105, 0], 30, true], [[105, 1, 105, 0], 30, true], [[100, 6, 105, 0], 14, true], [[], 7, false], [[], 7, false], [[100, 3, 102, 0], 50, true]]);
    // Birleşen kayıt yeniden okunduğunda da geçerli kalır
    assert.deepEqual(await page.evaluate(() => { const s = mergeState(Object.assign(fresh(), { xp: 9, plen: 30, pledge: [100, 20, 119, 0] }), fresh()); const p = parseState(JSON.stringify(s), Object.keys(QUESTIONS)); return [p.plen, p.pledge]; }), [30, [100, 20, 119, 0]]);
    await ctx.close();
  }

  // 3. Hedefi olmayan eski kullanıcı: ana sayfada öneri yok; biten hedeften sonra bir üstü önerilir, kapatılabilir; Profil'den başlatılır ve bırakılır
  {
    const [ctx, page] = await newCtx(true);
    await page.addInitScript(() => localStorage.getItem('piril-v1') || localStorage.setItem('piril-v1', JSON.stringify({ xp: 120, done: { '1-1': 4 } })));
    await page.clock.setFixedTime(base); await page.goto(url); await page.waitForSelector('.pcb');
    assert.equal(await page.locator('[data-spane="ana"] .shc').count(), 0, 'hiç hedefi olmayana ana ekranda öneri çıkmaz (Profil\'de durur)');
    await page.evaluate(() => { const t = dayNum(); S.plen = 7; S.pledge = [t - 8, 7, t - 1, 3]; S.pcta = true; save(); route(); });
    assert.equal(await page.textContent('.shc h2'), '7 günlük hedef tamam!');
    assert.equal(await page.getAttribute('.sopt[aria-pressed="true"]', 'data-sl'), '14', 'bir üst hedef önerilir');
    assert.deepEqual(await page.$$eval('.shc .sopt', b => b.map(x => x.textContent)), ['7 gün+25 jeton', '14 gün+60 jeton', '30 gün+150 jeton', '50 gün+300 jeton']);
    await page.click('.sopt[data-sl="14"]');
    assert.deepEqual(await page.$$eval('.shc .sopt[aria-pressed="true"]', b => b.map(x => x.dataset.sl)), ['14'], 'tek seçim');
    await page.click('#shkapat');
    assert.equal(await page.locator('.shc, .soz').count(), 0);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('piril-v1')).pcta), false, 'kapatma kaydedildi');
    // Profil: hedef yokken seçim + başlat
    await page.evaluate(() => location.hash = 'profil'); await page.waitForSelector('#sozdr');
    assert.equal(await page.locator('#sozbirak').count(), 0);
    await page.click('.sopt[data-sl="30"]'); await page.click('#sozkoy');
    assert.deepEqual(await page.evaluate(() => [S.plen, S.pledge.slice(1), S.pcta, document.activeElement.id]), [30, [0, -1, 0], true, 'sozdr']);
    assert.match(await page.textContent('#sozdr'), /Şu an 0\/30 gün, ödül \+150 jeton/);
    assert.equal(await page.locator('.sopt').count(), 0, 'süren hedefin uzunluğu değiştirilemez');
    // Bırak: onay çekmecesi (v2.4 UI Kit, eski confirm() yerine) Vazgeç ile kapanırsa değişmez, "Hedefi bırak" ile biter
    await page.click('#sozbirak');
    await page.waitForSelector('.ak-sheet-wrap.is-open');
    assert.match(await page.textContent('.ak-sheet-msg'), /30 günlük seri hedefini bırakmak istiyor musun/);
    await page.click('#ak-sh-no');
    await page.waitForSelector('.ak-sheet-wrap', { state: 'detached' });
    assert.equal(await page.evaluate(() => S.pledge[3]), 0);
    await page.click('#sozbirak');
    await page.waitForSelector('.ak-sheet-wrap.is-open');
    await page.click('#ak-sh-ok');
    await page.waitForFunction(() => S.pledge[3] === 3);
    await page.waitForSelector('.ak-sheet-wrap', { state: 'detached' });
    assert.deepEqual(await page.evaluate(() => [S.pledge[3], S.pcta]), [3, false]);
    assert.equal(await page.locator('.sopt').count(), 4, 'bırakınca yeniden seçilebilir');
    assert.equal(await page.getAttribute('.sopt[aria-pressed="true"]', 'data-sl'), '30', 'bırakılan hedef büyük öneri sayılmaz');
    await home(page);
    assert.equal(await page.locator('.shc, .soz').count(), 0, 'bırakılan hedef ana sayfada öneri açmaz');
    await page.evaluate(() => location.hash = 'profil'); await page.waitForSelector('#sozdr');
    await page.click('.sopt[data-sl="7"]'); await page.click('#sozkoy');
    await home(page);
    assert.equal(await card(page), 'Hedef: 0/7 gün');
    await ctx.close();
  }
  assert.deepEqual(errors, []);
  console.log('Hepsi geçti');
} catch (e) { console.error('BAŞARISIZ:', e.message, e.stack.split('\n').find(l => l.includes('serihedef.mjs')), errors); process.exitCode = 1; }
finally { await browser.close(); srv.close(); }
