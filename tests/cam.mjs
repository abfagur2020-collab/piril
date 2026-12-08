// iOS 26 görünümü: cam yalnız yüzen kontrollerde (alt bar, kapat düğmeleri, açılır menü), kartlar ve sarı düğmeler opak.
// UI Kit açılır seçici (dokunma, klavye, dışarı dokunma, Escape, etiket), UI Kit anahtarı (54×31, basılı/sürükleme), hap esnemesi, kart köşeleri,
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
  await page.goto(url + '#ayarlar'); await page.waitForSelector('#hedef + .ak-select-trigger');
  const cs = (sel, p) => page.$eval(sel, (e, p) => getComputedStyle(e)[p], p);

  // Cam katmanı: alt bar ve kapat düğmeleri camlı; kartlar ve sarı düğme opak
  assert.equal(await cs('nav', 'borderTopWidth'), '1px');
  assert.match(await cs('nav', 'boxShadow'), /inset/);
  assert.match(await cs('nav .pill', 'transitionTimingFunction'), /cubic-bezier\(0\.34, 1\.56, 0\.64, 1\)/);
  assert.equal(await cs('nav', 'position'), 'fixed'); // içerik barın arkasından akar
  for (const s of ['.sec', '.ak-toggle']) assert.equal(await cs(s, 'backdropFilter'), 'none', s);
  // Açılır seçicinin tetikleyicisi UI Kit'in evrensel cam hap düğmesi (.ak-btn, v2.4.1)
  assert.equal(await page.$eval('#hedef + .ak-select-trigger', e => e.classList.contains('ak-btn')), true);
  assert.equal(await cs('#hedef + .ak-select-trigger', 'borderTopLeftRadius'), '9999px');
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
  // Ayar düğmeleri hap, aralarında 10 px; basınca UI Kit düğmesi gibi büyür ve parlar (.ak-btn:active scale 1.10)
  assert.equal(await cs('#ydown', 'borderTopLeftRadius'), '9999px'); // UI Kit .ak-btn hap (v2.4.3)
  const [d1, d2] = [await page.locator('#ydown').boundingBox(), await page.locator('#yup').boundingBox()];
  assert.equal(Math.round(d2.y - d1.y - d1.height), 10);
  await page.hover('#ydown'); await page.mouse.down(); await page.waitForTimeout(350);
  assert.equal(await cs('#ydown', 'transform'), 'matrix(1.1, 0, 0, 1.1, 0, 0)'); assert.match(await cs('#ydown', 'filter'), /brightness\(1\.18\)/); await page.mouse.up();
  await page.mouse.move(5, 5);
  // Sayfa durum çubuğunun altından başlar (testte inset 0 → 18 px); sekmeler yatay rayda, açık sekmenin <main>'i
  assert.equal(await cs('[data-spane=ayarlar]>.scr', 'paddingTop'), '18px');

  // Ana kart köşesi: yerel köşe motorunda 26 px × 1.6 (seçici artık hap düğme; eş merkezli köşe kuralı ona uygulanmaz)
  const sq = await page.evaluate(() => document.getElementById('sqcss')?.textContent || '');
  assert.match(sq, /\.sec\{corner-shape:superellipse\(1\.8\);border-radius:41\.6px\}/);

  // UI Kit anahtarı (yerel checkbox gizli, yerine role=switch): 54×31, topuz 32×25; açıkken 16 px sağda, opak beyaz
  const tg = '#snd + .ak-toggle';
  assert.equal(await page.$eval('#snd', e => getComputedStyle(e).display), 'none');
  const sw = await page.locator(tg).boundingBox();
  assert.deepEqual([sw.width, sw.height], [54, 31]);
  const knob = () => page.$eval(tg + ' .ak-toggle-thumb', e => { const k = getComputedStyle(e); return [k.width, k.height, k.backgroundColor, k.transform]; });
  assert.deepEqual(await knob(), ['32px', '25px', 'rgb(255, 255, 255)', 'matrix(1, 0, 0, 1, 16, 0)']);
  assert.equal(await page.getAttribute(tg, 'aria-checked'), 'true');
  // Basılıyken cam damla: büyür, saydamlaşır
  await page.evaluate(() => document.querySelector('[data-spane="ayarlar"]').scrollTo(0, 0)); await page.waitForTimeout(100);
  const sb = await page.locator(tg).boundingBox();
  await page.mouse.move(sb.x + 40, sb.y + 15); await page.mouse.down();
  assert.equal(await page.$eval(tg, e => e.classList.contains('is-held')), true);
  await page.waitForFunction(s => getComputedStyle(document.querySelector(s + ' .ak-toggle-thumb')).transform === 'matrix(1.14, 0, 0, 1.08, 16, 0)', tg); // büyüme geçişi
  assert.notEqual(await page.$eval(tg + ' .ak-toggle-thumb', e => getComputedStyle(e).backgroundImage), 'none', 'basılıyken saydam cam');
  // Sürükle: topuz parmağı izler, bırakınca yarıyı geçtiyse kapanır
  await page.mouse.move(sb.x + 30, sb.y + 15); await page.mouse.move(sb.x + 18, sb.y + 15);
  assert.equal(await page.$eval(tg + ' .ak-toggle-thumb', e => e.style.transform), 'translateX(0px) scale(1.14, 1.08)', 'topuz parmağı izler');
  await page.mouse.up();
  assert.equal(await page.evaluate(() => [document.getElementById('snd').checked, S.snd].join()), 'false,false');
  assert.equal(await page.getAttribute(tg, 'aria-checked'), 'false');
  assert.equal(await page.$eval(tg, e => e.classList.contains('is-held')), false);
  await page.waitForFunction(s => getComputedStyle(document.querySelector(s + ' .ak-toggle-thumb')).transform === 'matrix(1, 0, 0, 1, 0, 0)', tg);
  assert.deepEqual(await knob(), ['32px', '25px', 'rgb(255, 255, 255)', 'matrix(1, 0, 0, 1, 0, 0)']);
  await page.click(tg); assert.equal(await page.evaluate(() => S.snd), true); // dokunuş da çalışır
  assert.equal(await page.getAttribute(tg, 'aria-checked'), 'true');

  // Açılır seçici: gerçek select görünmez ama değer orada; düğme seçili metni gösterir, etiketle adlandırılır
  const hb = '#hedef + .ak-select-trigger', rb = '#rem + .ak-select-trigger', menu = '.ak-morph-wrap.is-open [role=listbox]';
  const kapali = () => page.waitForFunction(() => !document.querySelector('.ak-morph-wrap'));
  assert.equal(await page.$eval('#hedef', e => getComputedStyle(e).display), 'none');
  assert.equal(await page.textContent(hb), '5 dk · Normal (30 XP)');
  assert.equal(await page.getAttribute(hb, 'aria-haspopup'), 'listbox');
  assert.equal(await page.getByRole('button', { name: 'Günde ne kadar? 5 dk · Normal (30 XP)', exact: true }).count(), 1, 'tetikleyicinin adı etiket + değer');
  await page.click(hb);
  await page.waitForSelector(menu);
  assert.equal(await page.getAttribute(hb, 'aria-expanded'), 'true');
  assert.deepEqual(await page.$$eval('.ak-morph-opt', o => o.map(x => [x.textContent, x.getAttribute('aria-selected')])),
    [['3 dk · Rahat (20 XP)', 'false'], ['✓5 dk · Normal (30 XP)', 'true'], ['10 dk · Ciddi (60 XP)', 'false']]);
  assert.equal(await page.evaluate(() => document.activeElement.textContent), '✓5 dk · Normal (30 XP)', 'odak seçili seçenekte');
  assert.notEqual(await cs('.ak-morph-menu', 'backdropFilter'), 'none'); // menü yüzer: camlı
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.ak-morph-menu')).transform === 'matrix(1, 0, 0, 1, 0, 0)'); // büyüme animasyonu bitti
  const pr = await page.locator('.ak-morph-menu').boundingBox(), br = await page.locator(hb).boundingBox();
  assert.ok(pr.y >= br.y + br.height && pr.x >= 12 && pr.x + pr.width <= 390 - 12, 'menü düğmenin altında, ekranda');
  // Klavye: aşağı ok + Enter seçer, menü kapanır, odak düğmeye döner
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await kapali();
  assert.equal(await page.evaluate(() => S.goal), 60);
  assert.equal(await page.inputValue('#hedef'), '60');
  assert.equal(await page.textContent(hb), '10 dk · Ciddi (60 XP)');
  assert.equal(await page.getAttribute(hb, 'aria-expanded'), 'false');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'hedef-trig');
  // Escape kapatır, değer değişmez
  await page.keyboard.press('Enter'); await page.waitForSelector(menu);
  await page.keyboard.press('Escape'); await kapali();
  assert.equal(await page.evaluate(() => S.goal), 60);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'hedef-trig');
  // Dışarı dokunma kapatır
  await page.click(hb); await page.waitForSelector(menu);
  await page.mouse.click(30, 300); await kapali();
  assert.equal(await page.evaluate(() => S.goal), 60);
  // Etiket yazısına dokunmak da açar; fareyle seçim
  await page.click('label.sel:has(#hedef) > span'); await page.waitForSelector(menu);
  await page.click('.ak-morph-opt >> text=3 dk · Rahat (20 XP)'); await kapali();
  assert.equal(await page.evaluate(() => S.goal), 20);
  // Bildirim sıklığı da aynı bileşen; seçim kendi change işleyicisini çalıştırır
  await page.click(rb); await page.click('.ak-morph-opt >> text=2 günde bir');
  await page.waitForFunction(() => S.rem === 2);
  assert.equal(await page.textContent(rb), '2 günde bir');
  await kapali();
  // Sayfa değişince açık menü kalmaz
  await page.click(rb); await page.waitForSelector(menu);
  await page.evaluate(() => location.hash = 'profil'); await kapali();

  // Hap: sekme değişince kayarken esner
  await page.waitForTimeout(400);
  await page.click('nav button[data-go=ana]');
  await page.waitForFunction(() => document.querySelector('nav .pill')?.classList.contains('mv'));

  // Ders ekranındaki kapat düğmesi: cam daire
  await page.evaluate(() => location.hash = 'ders-1-1'); await page.waitForSelector('.top .x');
  // (v2.4.1 evrensel hap: köşe 9999px, 44×44 kare olduğundan yine tam daire)
  assert.equal(await cs('.top .x', 'borderTopLeftRadius'), '9999px');
  const xb = await page.locator('.top .x').boundingBox(); assert.deepEqual([xb.width, xb.height].map(Math.round), [44, 44]);
  assert.notEqual(await cs('.top .x', 'backdropFilter'), 'none');
  // Sarı (birincil) düğme: zemini opak (v2.4.1'den beri tüm düğmeler cam katmanlı, sarı olan saydamlaşmaz)
  assert.match(await cs('.btn:not(.alt)', 'backgroundColor'), /^rgb\(/);

  // Saydamlığı azalt: cam opak, kırılma haritası yok
  const p2 = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  p2.on('pageerror', e => errors.push(String(e)));
  await p2.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  const cdp = await p2.context().newCDPSession(p2);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
  await p2.goto(url + '#ayarlar'); await p2.waitForSelector('#hedef + .ak-select-trigger');
  assert.equal(await p2.$eval('nav', e => getComputedStyle(e).backdropFilter), 'none');
  assert.equal(await p2.$eval('nav', e => e.classList.contains('lgx')), false);
  const [bg, card] = await p2.$eval('nav', e => [getComputedStyle(e).backgroundColor, getComputedStyle(document.querySelector('.sec')).backgroundColor]);
  assert.equal(bg, card);
  await p2.click('#hedef + .ak-select-trigger'); await p2.waitForSelector('.ak-morph-wrap.is-open');
  assert.equal(await p2.$eval('.ak-morph-menu', e => getComputedStyle(e).backdropFilter), 'none');
  assert.equal(await p2.$eval('.ak-morph-menu', e => getComputedStyle(e).backgroundColor), card, 'menü de opak');

  assert.deepEqual(errors, []);
  console.log('cam: tamam');
} catch (e) { console.error('BAŞARISIZ:', e.message, errors); process.exitCode = 1; }
finally { await browser.close(); srv.close(); }
