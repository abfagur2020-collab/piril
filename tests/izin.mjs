// Bildirim izni durumları: hiç sorulmadıysa "izin ver" düğmesi (hata değil), reddedildiyse ayar yolu, verildiyse kurulum.
// Önceki sürüm sorulmamış izne "verilmedi" diyordu ve izin isteyecek düğme yoktu. Çalıştır: node tests/izin.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname, f = path.join(root, u === '/' ? '/index.html' : u);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch({ channel: 'chromium' }), errs = [];
try {
  for (const mode of ['default', 'denied', 'granted']) {
    const ctx = await b.newContext(mode === 'granted' ? { permissions: ['notifications'] } : {}), p = await ctx.newPage();
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(m => { localStorage.setItem('piril-hos', '1'); if (!localStorage.getItem('piril-v1')) localStorage.setItem('piril-v1', JSON.stringify({ rem: 1 }));
      if (m !== 'granted') { Object.defineProperty(Notification, 'permission', { get: () => window.__perm || m }); Notification.requestPermission = async () => (window.__asked = true, window.__perm = 'granted'); } }, mode);
    await p.goto(url + '#ayarlar'); // ilk açılış: service worker kaydı bitmeden profil çizilir
    await p.waitForFunction(() => document.querySelector('#remst')?.textContent, null, { timeout: 5000 });
    const r = await p.evaluate(() => ({ msg: document.querySelector('#remst').textContent, btn: !document.querySelector('#remizin').hidden, err: document.querySelector('#remst').classList.contains('err') }));
    assert.doesNotMatch(r.msg, /desteklemiyor|göstermiyor/, `${mode}: ilk açılışta "desteklenmiyor" denmez`);
    if (mode === 'default') {
      assert.ok(r.btn && !r.err && /izni gerekiyor/.test(r.msg), 'sorulmamış izin: düğme var, hata değil');
      await p.click('#remizin'); await p.waitForFunction(() => window.__asked);
      await p.waitForFunction(() => !/izni gerekiyor/.test(document.querySelector('#remst').textContent));
      assert.equal(await p.evaluate(() => document.querySelector('#remizin').hidden), true, 'izin verilince düğme gizlenir');
    }
    if (mode === 'denied') assert.ok(!r.btn && r.err && /Ayarlar › Bildirimler › Akımlı/.test(r.msg), 'red: ayar yolu yazılır');
    if (mode === 'granted') assert.ok(!r.btn && !/izni gerekiyor|kapalı/.test(r.msg), 'izin var: kurulum devam eder');
    console.log('ok ', mode);
    await ctx.close();
  }
  assert.deepEqual(errs, []);
  console.log('Hepsi geçti');
} catch (e) { console.error('BAŞARISIZ:', e.message, errs); process.exitCode = 1; }
finally { await b.close(); srv.close(); }
