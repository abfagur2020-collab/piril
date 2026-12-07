// XP bir soru için bir kez: çözülmüş soru dersi yeniden oynayınca XP vermez; Tekrar'da vadesi gelen soru verir.
// Ders bitiş ve hatasız ödülü ile sandık yalnız ilk kez. Eski kayıtta bitmiş derslerin doğru soruları çözülmüş sayılır.
// Çalıştır: node tests/xptekrar.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const srv = createServer(async (req, res) => { const p = new URL(req.url, 'http://x').pathname; if (p === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(await readFile(new URL('../index.html', import.meta.url))); } if (p.startsWith('/js/') && !p.includes('..')) { try { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); return res.end(await readFile(new URL('..' + p, import.meta.url))); } catch {} } res.writeHead(404); res.end(); }).listen(0);
const url = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch(), errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  await page.goto(url); await page.waitForFunction(() => typeof record === 'function');

  // (a) saf mantık
  const a = await page.evaluate(() => {
    const s = fresh(), id = '1-1-1', xp = () => s.xp, out = [];
    record(s, id, 'mc', true, 100, 1); out.push(xp());           // ilk doğru: 4
    record(s, id, 'mc', true, 100, 1); out.push(xp());           // yine doğru: XP yok
    record(s, id, 'mc', false, 100, 1); record(s, id, 'mc', true, 100, 1); out.push(xp()); // yanlış sonra vadeli doğru: +4
    record(s, id, 'mc', true, 100, 1); out.push(xp());           // vadesi gelmedi: XP yok
    record(s, id, 'mc', true, 101, 1); out.push(xp());           // ertesi gün vadeli: +4
    finishLesson(s, '1-1', 6, 6, 101); out.push(xp());           // ilk bitiş + hatasız: +16
    finishLesson(s, '1-1', 6, 6, 101); out.push(xp());           // yeniden: yok
    const t = fresh(); finishLesson(t, '1-1', 4, 6, 100); finishLesson(t, '1-1', 6, 6, 100); out.push(t.xp); // 10; sonra hatasız bitirmek de XP vermez
    out.push(s.last === 101 && s.day === 101);                    // XP'siz doğru da günü sayar
    return out;
  });
  assert.deepEqual(a, [4, 4, 8, 8, 12, 28, 28, 10, true], 'XP bir kez');

  // (b) eski kayıt ve bulut birleşmesi
  const b = await page.evaluate(() => {
    const ids = Object.keys(QUESTIONS), n = ids.filter(i => i.startsWith('1-1-')).length;
    const old = parseState(JSON.stringify({ done: { '1-1': 5 }, box: { '1-1-2': [0, 1] } }), ids);
    const bad = parseState(JSON.stringify({ sv: ['1-1-1', 'yok-1', 7, '1-1-1'] }), ids);
    const m = mergeState({ ...fresh(), xp: 9, sv: ['1-1-1'] }, { ...fresh(), xp: 3, sv: ['1-1-2', '1-1-1'] });
    return { old: old.sv.length === n - 1 && !old.sv.includes('1-1-2'), bad: bad.sv, m: m.sv.sort() };
  });
  assert.equal(b.old, true, 'eski kayıt: bitmiş dersin kutuda olmayan soruları çözülmüş');
  assert.deepEqual(b.bad, ['1-1-1'], 'bilinmeyen ve yinelenen atılır');
  assert.deepEqual(b.m, ['1-1-1', '1-1-2'], 'birleşme: birleşim');

  // (c) arayüz: aynı ders iki kez
  // #ana işlenmeden (C temizlenmeden) derse gidilirse biten dersin geri tuşu koruması (popstate) aynı ders adresini görüp
  // geri döner. Kullanıcı iki dokunuşu bu kadar hızlı yapamaz; test her adres değişikliğinin işlenmesini bekler.
  const play = async () => {
    await page.goto(url + '#ana'); await page.waitForFunction(() => !C && document.querySelector('.node')); await page.goto(url + '#ders-1-1'); await page.waitForFunction(() => C && C.q && C.lid && C.n === 0);
    await page.evaluate(() => { rnd = () => 0; }); // sandık zarı her zaman tutar
      for (;;) {
      await page.evaluate(() => { const q = C.q; C.ans = q.t === 'mc' || q.t === 'ariza' ? q.a : q.t === 'sira' ? q.o.map((_, i) => i) : String(q.a).replace('.', ','); check(); });
      if (!await page.evaluate(() => C.queue.length)) break;
      await page.click('#nx');
    }
    return page.evaluate(() => ({ xp: S.xp, chest: C.lid && !C.queue.length ? (C.rw ||= endRewards(dayNum())).chest : -1, h: document.querySelector('.fb h2').textContent }));
  };
  const r1 = await play(), r2 = await play();
  assert.ok(r1.xp > 0 && r1.chest === 1, 'ilk oyun XP ve sandık');
  assert.equal(r2.xp, r1.xp, 'ikinci oyun XP vermez');
  assert.equal(r2.chest, 0, 'ikinci oyunda sandık yok');
  assert.equal(r2.h, 'Doğru', 'XP yazmaz');

  // (d) Kullanıcının bulduğu açık: ilk oyunda bir yanlış; yeniden oynayınca ne vadeli soru ne hatasız ödülü XP verir.
  const play2 = async (id, wrong) => {
    await page.goto(url + '#ana'); await page.waitForFunction(() => !C && document.querySelector('.node')); await page.goto(url + '#ders-' + id);
    await page.waitForFunction(() => C && C.q && C.lid && C.n === 0);
    for (let i = 0; ; i++) {
      await page.evaluate(w => { const q = C.q; C.ans = w ? (q.t === 'mc' ? (q.a + 1) % q.o.length : q.t === 'sira' ? q.o.map((_, i) => q.o.length - 1 - i) : '999999')
        : q.t === 'mc' || q.t === 'ariza' ? q.a : q.t === 'sira' ? q.o.map((_, i) => i) : String(q.a).replace('.', ','); check(); }, i === wrong);
      if (!await page.evaluate(() => C.queue.length)) break;
      await page.click('#nx');
    }
    return page.evaluate(() => S.xp);
  };
  const x1 = await play2('1-2', 0), x2 = await play2('1-2', -1);
  assert.equal(x2, x1, 'yeniden oynanan ders hiç XP vermez (vadeli soru ve hatasız ödülü dahil)');

  // (e) Bitmiş derse dokununca onay sorulur; Vazgeç haritada bırakır, Yeniden çöz dersi XP'siz açar. Bitmemiş ders sormaz.
  await page.goto(url + '#ana'); await page.waitForSelector('.node');
  const pad = '.node[data-go$="-1-1"]';
  await page.click(pad); await page.waitForSelector('#qd');
  assert.match(await page.textContent('#qd'), /yeniden çözmek istediğinden emin misin\?.*XP kazanmazsın/);
  await page.click('#qdc'); await page.waitForTimeout(500);
  assert.equal(await page.locator('#qd').count(), 0); assert.equal(await page.evaluate(() => location.hash), '#ana', 'vazgeç: haritada kal');
  await page.click(pad); await page.waitForSelector('#qd'); await page.click('#qdk');
  await page.waitForFunction(() => document.querySelector('.rdy, .kart') || (C && C.lid === '1-1'));
  assert.notEqual(await page.evaluate(() => location.hash), '#ana', 'yeniden çöz: ders açıldı');
  await page.goto(url + '#ana'); await page.waitForSelector('.node.next');
  await page.click('.node.next'); await page.waitForTimeout(500);
  assert.equal(await page.locator('#qd').count(), 0, 'bitmemiş ders sormaz');
  assert.deepEqual(errors, []);
  console.log('Hepsi geçti');
} catch (e) { console.error('BAŞARISIZ:', e.message, errors); process.exitCode = 1; }
finally { await browser.close(); srv.close(); }
