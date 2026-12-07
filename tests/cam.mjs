// iOS 26 görünümü: cam yalnız yüzen kontrollerde (alt bar, kapat düğmeleri, açılır menü), kartlar ve sarı düğmeler opak.
// Özel açılır seçici (dokunma, klavye, dışarı dokunma, Escape), UISwitch ölçüleri, hap esnemesi, eş merkezli köşeler,
// "Saydamlığı azalt" açıkken cam opak. Çalıştır: node tests/cam.mjs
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
  const cdp0 = await page.context().newCDPSession(page);
  await cdp0.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'no-preference' }] });
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  await page.goto(url + '#ayarlar'); await page.waitForSelector('#hedef-b');
  const cs = (sel, p) => page.$eval(sel, (e, p) => getComputedStyle(e)[p], p);

  // Cam katmanı: alt bar ve kapat düğmeleri camlı; kartlar ve sarı düğme opak
  assert.equal(await cs('nav', 'borderTopWidth'), '1px');
  assert.match(await cs('nav', 'boxShadow'), /inset/);
  assert.match(await cs('nav .pill', 'transitionTimingFunction'), /cubic-bezier\(0\.34, 1\.56, 0\.64, 1\)/);
  assert.equal(await cs('nav', 'position'), 'fixed'); // içerik barın arkasından akar
  for (const s of ['.sec', '.gsb', '#snd']) assert.equal(await cs(s, 'backdropFilter'), 'none', s);
  const glass = await page.evaluate(() => { const st = getComputedStyle(document.querySelector('nav')); return st.backdropFilter; });
  assert.match(glass, /blur\(28px\) saturate\(2\.1\)/);
  // Koyu temada istenen şeffaf taban ve cam hap
  const th0 = await page.evaluate(() => { const t = document.documentElement.dataset.theme; document.documentElement.dataset.theme = 'dark'; return t ?? null; });
  assert.equal(await cs('nav', 'backgroundColor'), 'rgba(20, 35, 32, 0.35)');
  assert.equal(await cs('nav', 'borderTopColor'), 'rgba(255, 255, 255, 0.28)');
  assert.match(await cs('nav', 'boxShadow'), /rgba\(255, 255, 255, 0\.45\) 0px 1\.5px 1px 0px inset/);
  await page.waitForTimeout(400); // hap rengi geçişle değişir
  assert.equal(await cs('nav .pill', 'backgroundColor'), 'rgba(255, 255, 255, 0.16)');
  assert.equal(await cs('nav .pill', 'borderTopColor'), 'rgba(255, 255, 255, 0.3)');
  await page.evaluate(t => t === null ? delete document.documentElement.dataset.theme : document.documentElement.dataset.theme = t, th0);
  // Ana kartlar 26 px, üst ışık çizgisi, opak
  for (const k of ['.sec']) { assert.match(await page.evaluate(k => document.getElementById('sqcss').textContent.match(new RegExp(k.replace('.', '\\.') + '\\{[^}]*\\}'))?.[0] || '', k), /41\.6px/); assert.match(await cs(k, 'boxShadow'), /rgba\(255, 255, 255, 0\.12\) 0px 1px 0px 0px inset/); }
  // Ayar düğmeleri hap, aralarında 10 px; basınca küçülür
  assert.equal(await cs('#ydown', 'borderTopLeftRadius'), '999px');
  const [d1, d2] = [await page.locator('#ydown').boundingBox(), await page.locator('#yup').boundingBox()];
  assert.equal(Math.round(d2.y - d1.y - d1.height), 10);
  await page.hover('#ydown'); await page.mouse.down(); await page.waitForTimeout(350);
  assert.match(await cs('#ydown', 'transform'), /matrix\(0\.97/); await page.mouse.up();
  await page.mouse.move(5, 5);
  // Sayfa durum çubuğunun altından başlar (testte inset 0 → 18 px)
  assert.equal(await cs('#app>.scr', 'paddingTop'), '18px');

  // Eş merkezli köşe: kart 26 = seçici 10 + boşluk 16 (yerel köşe motorunda ikisi de 1.6 ile ölçeklenir)
  const sq = await page.evaluate(() => document.getElementById('sqcss')?.textContent || '');
  assert.match(sq, /\.sec\{corner-shape:superellipse\(1\.8\);border-radius:41\.6px\}/);
  assert.match(sq, /\.gsb\{corner-shape:superellipse\(1\.8\);border-radius:16px\}/);

  // UISwitch: 51×31, düğme 27; açınca 20 px kayar
  const sw = await page.locator('#snd').boundingBox();
  assert.deepEqual([sw.width, sw.height], [51, 31]);
  const knob = () => page.$eval('#snd', e => { const k = getComputedStyle(e, '::before'); return [k.width, k.backgroundColor, k.scale, k.translate]; });
  assert.deepEqual(await knob(), ['27px', 'rgb(255, 255, 255)', 'none', '20px']); // açık: opak beyaz, sağda
  // Basılıyken cam mercek: büyür, saydamlaşır; bırakınca yine opak beyaz
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(100);
  const sb = await page.locator('#snd').boundingBox();
  await page.mouse.move(sb.x + 40, sb.y + 15); await page.mouse.down(); await page.waitForTimeout(500);
  const pr0 = await knob(); assert.equal(pr0[2], '1.28 1.15'); assert.equal(pr0[1], 'rgba(255, 255, 255, 0.22)');
  assert.notEqual(await page.$eval('#snd', e => getComputedStyle(e, '::before').backdropFilter), 'none');
  // Sürükle: topuz parmağı izler, bırakınca yarıyı geçtiyse kapanır
  await page.mouse.move(sb.x + 30, sb.y + 15); await page.mouse.move(sb.x + 18, sb.y + 15);
  assert.equal(await page.$eval('#snd', e => e.classList.contains('drag')), true);
  await page.mouse.up(); await page.waitForTimeout(50);
  assert.equal(await page.evaluate(() => [document.getElementById('snd').checked, S.snd].join()), 'false,false');
  await page.waitForTimeout(800);
  assert.deepEqual(await knob(), ['27px', 'rgb(255, 255, 255)', 'none', 'none']);
  await page.click('#snd'); assert.equal(await page.evaluate(() => S.snd), true); // dokunuş da çalışır
  assert.equal(await page.$eval('#snd', e => e.classList.contains('is-pressing')), true, 'geçiş boyunca mercek');

  // Açılır seçici: gerçek select görünmez ama değer orada; düğme seçili metni gösterir
  assert.equal(await page.$eval('#hedef', e => e.className), 'gsx');
  assert.equal(await page.textContent('#hedef-b'), '5 dk · Normal (30 XP)');
  assert.equal(await page.getAttribute('#hedef-b', 'aria-haspopup'), 'listbox');
  await page.click('#hedef-b');
  await page.waitForSelector('.gpop[role=listbox]');
  assert.equal(await page.getAttribute('#hedef-b', 'aria-expanded'), 'true');
  assert.deepEqual(await page.$$eval('.gpo', o => o.map(x => [x.textContent, x.getAttribute('aria-selected')])),
    [['3 dk · Rahat (20 XP)', 'false'], ['5 dk · Normal (30 XP)', 'true'], ['10 dk · Ciddi (60 XP)', 'false']]);
  assert.equal(await page.evaluate(() => document.activeElement.textContent), '5 dk · Normal (30 XP)');
  assert.notEqual(await cs('.gpop', 'backdropFilter'), 'none'); // menü yüzer: camlı
  const pr = await page.locator('.gpop').boundingBox(), br = await page.locator('#hedef-b').boundingBox();
  assert.ok(pr.y >= br.y + br.height && pr.x >= 12 && pr.x + pr.width <= 390 - 12, 'menü düğmenin altında, ekranda');
  // Klavye: aşağı ok + Enter seçer, menü kapanır, odak düğmeye döner
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.querySelector('.gpop'));
  assert.equal(await page.evaluate(() => S.goal), 60);
  assert.equal(await page.inputValue('#hedef'), '60');
  assert.equal(await page.textContent('#hedef-b'), '10 dk · Ciddi (60 XP)');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'hedef-b');
  // Escape kapatır, değer değişmez
  await page.keyboard.press('Enter'); await page.waitForSelector('.gpop');
  await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('.gpop'));
  assert.equal(await page.evaluate(() => S.goal), 60);
  // Dışarı dokunma kapatır
  await page.click('#hedef-b'); await page.waitForSelector('.gpop');
  await page.mouse.click(30, 300); await page.waitForFunction(() => !document.querySelector('.gpop'));
  // Etiket yazısına dokunmak da açar; fareyle seçim
  await page.click('#hedef-l'); await page.waitForSelector('.gpop');
  await page.click('.gpo >> text=3 dk · Rahat (20 XP)'); await page.waitForFunction(() => !document.querySelector('.gpop'));
  assert.equal(await page.evaluate(() => S.goal), 20);
  // Bildirim sıklığı da aynı bileşen; seçim kendi change işleyicisini çalıştırır
  await page.click('#rem-b'); await page.click('.gpo >> text=2 günde bir');
  await page.waitForFunction(() => S.rem === 2);
  assert.equal(await page.textContent('#rem-b'), '2 günde bir');
  // Sayfa değişince açık menü kalmaz
  await page.click('#rem-b'); await page.waitForSelector('.gpop');
  await page.evaluate(() => location.hash = 'profil'); await page.waitForFunction(() => !document.querySelector('.gpop'));

  // Hap: sekme değişince kayarken esner
  await page.waitForTimeout(400);
  await page.click('nav button[data-go=ana]');
  await page.waitForFunction(() => document.querySelector('nav .pill')?.classList.contains('mv'));

  // Ders ekranındaki kapat düğmesi: cam daire
  await page.evaluate(() => location.hash = 'ders-1-1'); await page.waitForSelector('.top .x');
  assert.equal(await cs('.top .x', 'borderTopLeftRadius'), '50%');
  assert.notEqual(await cs('.top .x', 'backdropFilter'), 'none');
  assert.equal(await cs('.btn', 'backdropFilter'), 'none');

  // Saydamlığı azalt: cam opak, kırılma haritası yok
  const p2 = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  p2.on('pageerror', e => errors.push(String(e)));
  await p2.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  const cdp = await p2.context().newCDPSession(p2);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
  await p2.goto(url + '#ayarlar'); await p2.waitForSelector('#hedef-b');
  assert.equal(await p2.$eval('nav', e => getComputedStyle(e).backdropFilter), 'none');
  assert.equal(await p2.$eval('nav', e => e.classList.contains('lgx')), false);
  const [bg, card] = await p2.$eval('nav', e => [getComputedStyle(e).backgroundColor, getComputedStyle(document.querySelector('.sec')).backgroundColor]);
  assert.equal(bg, card);
  await p2.click('#hedef-b'); await p2.waitForSelector('.gpop');
  assert.equal(await p2.$eval('.gpop', e => getComputedStyle(e).backdropFilter), 'none');

  assert.deepEqual(errors, []);
  console.log('cam: tamam');
} catch (e) { console.error('BAŞARISIZ:', e.message, errors); process.exitCode = 1; }
finally { await browser.close(); srv.close(); }
