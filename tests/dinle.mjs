// Kartı dinle: simge ve birimler okunur Türkçeye çevrilir; okuma başlar, durur, sayfadan çıkınca kesilir. Çalıştır: node tests/dinle.mjs
import './_profil.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium } = req('playwright'), { okunus } = req('../js/dinle.js'), url = new URL('../index.html', import.meta.url).href;
for (const [a, b] of [['10 kΩ', '10 kiloohm'], ['%20', 'yüzde 20'], ['5 V’ta', '5 voltta'], ['60 °C\'de', '60 santigrat derecede'], ['22·10⁻⁶ F', '22 çarpı 10 üzeri eksi 6 farad'], ['P = V·I', 'P eşittir V çarpı I'], ['470 000 Ω', '470000 ohm'], ['I²·R', 'I kare çarpı R'],
  ['0,5C', '0,5 ce'], ['1 C', '1 kulon'], ['5τ', '5 tau'], ['L·di/dt', 'L çarpı di bölü dt'], ['V/µs', 'volt bölü mikrosaniye'], ['−5 V', 'eksi 5 volt'], ['V_CE', 'V CE'], ['ve/veya', 've veya'], ['1/°C', '1 bölü santigrat derece'], ['kHz\'e', 'kilohertze'], ['A sıcaklıkla değişir', 'A sıcaklıkla değişir']]) assert.equal(okunus(a), b);
const b = await chromium.launch(), hata = [];
const ac = async sesler => { const p = await b.newPage({ viewport: { width: 320, height: 800 } }); p.on('pageerror', e => hata.push(e.message));
  await p.addInitScript(v => { // sahte ses motoru: her cümle 60 ms
    window.soy = []; let z = 0; const m = { getVoices: () => v, cancel() { clearTimeout(z); }, speak(u) { soy.push([u.text, u.lang, u.voice?.lang]); z = setTimeout(() => u.onend(), 60); } };
    if (v) { Object.defineProperty(window, 'speechSynthesis', { value: m }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; }
    else { delete window.speechSynthesis; Object.defineProperty(window, 'speechSynthesis', { value: undefined }); }
  }, sesler); await p.goto(url + '#konu-1-1'); await p.waitForSelector('.kart'); return p; };
{ const p = await ac([{ lang: 'en-US' }, { lang: 'tr-TR' }]);
  const kalan = await p.evaluate(() => LESSONS.flatMap(l => (l.k || []).map(c => [l.id, PirilDinle.okunus(`${c.h}. ${c.p} ${c.r || ''}`)])).filter(([, t]) => /[^\p{L}\d\s.,;:!?'’"“”()&-]/u.test(t) || /[µΩα-ω]/.test(t)).map(x => x.join(': ')));
  assert.deepEqual(kalan, [], 'okunamayan simge kalmaz');
  const n = await p.locator('.dnl').count(); assert.equal(n, await p.locator('.kart').count());
  const d = p.locator('.dnl').first(); await d.click(); assert.equal(await d.getAttribute('aria-pressed'), 'true'); assert.equal((await d.textContent()).trim(), 'Durdur');
  await p.waitForFunction(() => document.querySelector('.dnl').getAttribute('aria-pressed') === 'false'); const s = await p.evaluate(() => soy);
  assert.ok(s.length >= 3 && s.every(x => x[1] === 'tr-TR' && x[2] === 'tr-TR'), 'cümle cümle, Türkçe sesle'); assert.ok(s.some(x => /10 üzeri 18/.test(x[0])));
  assert.equal(s.map(x => x[0]).join(' ').replace(/\s+/g, ' '), await p.evaluate(() => { const c = LESSONS[0].k[0]; return PirilDinle.okunus(`${c.h}. ${c.p} ${c.r || ''}`); }), 'metin eksiksiz okunur');
  await d.click(); await p.locator('.dnl').nth(1).click(); assert.equal(await p.locator('.dnl[aria-pressed=true]').count(), 1, 'aynı anda tek kart');
  await p.evaluate(() => { location.hash = 'ana'; }); await p.waitForTimeout(100); const k = await p.evaluate(() => soy.length); await p.waitForTimeout(250); assert.equal(await p.evaluate(() => soy.length), k, 'çıkınca susar');
  await p.close(); console.log('ok  okuma, durdurma, çıkış'); }
{ const p = await ac([{ lang: 'en-US' }]); await p.locator('.dnl').first().click(); assert.match(await p.locator('.dnl-not').first().textContent(), /Türkçe ses yok/); assert.equal(await p.evaluate(() => soy.length), 0); await p.close(); }
{ const p = await ac(null); assert.equal(await p.locator('.dnl').count(), 0); await p.close(); console.log('ok  Türkçe ses yok, motor yok'); }
await b.close(); assert.deepEqual(hata, []); console.log('Hepsi geçti');
