// Savunma Sanayi Mülakat ünitesi: 20 soru açılır, doğru şık seçilir, çözüm ve akım akışı görünür. Çalıştır: node tests/mulakat.mjs [ekran-klasörü]
import './_profil.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href, shots = process.argv[2];
let fail = 0; const ok = (c, m) => { if (!c) { console.log('HATA ' + m); fail++; } };
const browser = await chromium.launch(), errs = [];
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.addInitScript(() => localStorage.setItem('piril-hos', '1')); // hoş geldin ekranı tests/hos.mjs'te
page.on('console', m => m.type() === 'error' && errs.push(m.text())); page.on('pageerror', e => errs.push(e.message));
await page.goto(url);
const u = await page.evaluate(() => { const i = UNITS.findIndex(u => u.name === 'Savunma Sanayi Mülakat'); return { i: i + 1, n: UNITS[i].lessons.map(l => l.qs.length), last: i === UNITS.length - 1, edu: LESSONS.filter(l => !l.op).map(l => l.id) }; });
ok(u.i > 0 && u.last, 'Mülakat ünitesi en sonda');
ok(u.n.reduce((a, b) => a + b, 0) === 20, '20 soru');
const need = Math.ceil(u.edu.length * 0.5);
// %50 altı eğitim tamamlandığında (0 ve %50'nin 1 altı) 4 ders de kilitli
const locked0 = await page.$$eval(`.node[data-go^="konu-${u.i}-"]`, b => b.map(x => x.disabled));
ok(locked0.length === 4 && locked0.every(Boolean), '0 eğitimde dört mülakat dersi de kilitli');
ok(/%50/.test(await page.textContent('.pcblock')), 'kilit açıklaması %50 koşulunu gösterir');
await page.evaluate(id => location.hash = 'konu-' + id, `${u.i}-1`);
await page.waitForSelector('.pcblock');
ok(!(await page.locator('.kart').count()), 'kilitliyken hash ile mülakat konusuna girilmez');

await page.evaluate(({ ids, count }) => {
  S.done = Object.fromEntries(ids.slice(0, count).map(id => [id, 1]));
  save(); location.hash = 'ana'; route();
}, { ids: u.edu, count: need - 1 });
await page.waitForSelector('.pcblock');
const lockedBelow = await page.$$eval(`.node[data-go^="konu-${u.i}-"]`, b => b.map(x => x.disabled));
ok(lockedBelow.length === 4 && lockedBelow.every(Boolean), `${need - 1}/${u.edu.length} (%50 altı) iken hâlâ kilitli`);

// %50 tamamlanınca (need/total) dört ders de açılır
await page.evaluate(({ ids, count }) => {
  S.done = Object.fromEntries(ids.slice(0, count).map(id => [id, 1]));
  save(); route();
}, { ids: u.edu, count: need });
await page.waitForFunction(i => [...document.querySelectorAll(`.node[data-go^="konu-${i}-"]`)].every(b => !b.disabled), u.i);
ok(!(await page.locator('.pcblock').count()), '%50 tamamlanınca kilit mesajı kalkar');
const btns = await page.$$eval(`.node[data-go^="konu-${u.i}-"]`, b => b.map(x => !x.disabled));
ok(btns.length === 4 && btns.every(Boolean), `${need}/${u.edu.length} (%50) ile dört ders de açık`);
let no = 0;
for (let l = 1; l <= u.n.length; l++) {
  await page.evaluate(id => location.hash = 'konu-' + id, `${u.i}-${l}`); await page.waitForSelector('.kart');
  ok(await page.locator('.kart').count() >= 5, `ders ${l}: konu kartları`);
  if (shots) await page.screenshot({ path: `${shots}/konu-${l}.png`, fullPage: true });
  await page.click('.foot .btn'); await page.click('.rdy #rgo'); await page.waitForFunction(() => C && C.q); // önce "Hazır mısın?" sahnesi (tests/giris.mjs)
  for (let k = 0; k < u.n[l - 1]; k++) {
    no++;
    const q = await page.evaluate(() => ({ a: C.q.a, c: !!C.q.c, fl: !!C.fl }));
    ok(!(await page.locator('#akb').count()), `S${no}: akış cevaptan önce gizli`);
    await page.click(`.opt[data-i="${q.a}"]`); await page.click('#ok');
    ok(/Doğru/.test(await page.textContent('.fb h2')), `S${no}: doğru şık doğru sayılır`);
    ok(await page.locator('.sol li').count() >= 4, `S${no}: çözüm adımları`);
    if (q.fl) ok(await page.locator('.fig .flow .ch').count() > 0, `S${no}: akım okları çizildi`);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    ok(!wide, `S${no}: yatay taşma yok`);
    if (shots && q.c) await page.locator('.fig').screenshot({ path: `${shots}/soru-${no}.png` });
    await page.click('#nx');
  }
}
ok(!errs.length, 'konsol hatası yok: ' + errs.join(' | '));
// Yanlış cevapta da çözüm görünür
await page.evaluate(id => location.hash = 'ders-' + id, `${u.i}-1`);
await page.waitForFunction(() => C && C.q); const a = await page.evaluate(() => C.q.a); await page.click(`.opt:not([data-i="${a}"])`); await page.click('#ok');
ok(/Yanlış/.test(await page.textContent('.fb h2')) && await page.locator('.sol li').count() >= 4, 'yanlışta çözüm görünür');
await browser.close();
console.log(fail ? `${fail} hata` : `Hepsi geçti (${no} soru)`); process.exit(fail ? 1 : 0);
