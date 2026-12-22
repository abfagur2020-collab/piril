#!/usr/bin/env node
// Bir ekranı telefonda ölçer. Kullanım: node olc.mjs <dosya.html | url> [--koyu] [--gen=390] [--css=<kapsam seçici>] [--once="<js>"]
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = (() => { for (const k of [process.cwd() + '/', import.meta.url]) try { return createRequire(k)('playwright'); } catch {} throw new Error('playwright bulunamadı'); })();
const arg = process.argv.slice(2), al = k => arg.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const hedef = arg.find(a => !a.startsWith('--')); if (!hedef) { console.error('Dosya ya da adres ver.'); process.exit(2); }
const [yol, hash] = hedef.split('#'), url = existsSync(yol) ? pathToFileURL(resolve(yol)).href + (hash ? '#' + hash : '') : hedef;
const kapsam = al('css') || 'body', once = al('once'), sonuc = [];
const yaz = (kural, kotu, olcum) => sonuc.push({ kural, gecti: !kotu.length, olcum: olcum ?? '', ornek: [...new Set(kotu)].slice(0, 5) });
const b = await chromium.launch();
const ac = async (w, sakin) => { const c = await b.newContext({ viewport: { width: w, height: 844 }, hasTouch: true, isMobile: true, colorScheme: arg.includes('--koyu') ? 'dark' : 'light', reducedMotion: sakin ? 'reduce' : 'no-preference' }); const p = await c.newPage(); await p.goto(url); await p.waitForTimeout(700); if (once) { await p.evaluate(once); await p.waitForTimeout(700); } return p; };
try {
  const p = await ac(+(al('gen') || 390));
  const r = await p.evaluate(sel => {
    const kok = document.querySelector(sel), ad = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.classList[0] ? '.' + e.classList[0] : '')) + ' "' + (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 18) + '"';
    const gor = e => { const c = getComputedStyle(e), k = e.getBoundingClientRect(); return k.width > 1 && k.height > 1 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && c.clipPath === 'none'; };
    const hepsi = [...kok.querySelectorAll('*')].filter(gor), cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const renk = s => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const isik = c => { const f = c.slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
    const ust = (a, z) => [0, 1, 2].map(i => a[i] * a[3] + z[i] * (1 - a[3])).concat(1);
    const zemin = e => { const y = []; const m = e.getBoundingClientRect(), mx = m.left + m.width / 2, my = m.top + m.height / 2; for (let x = e, on = null; x; on = x, x = x.parentElement) {
      // Kayan sekme zemini gibi mutlak konumlu kardeşler de yazının altındadır.
      for (const k of on ? x.children : []) { const kc = getComputedStyle(k), r = k.getBoundingClientRect(); if (k !== on && kc.position === 'absolute' && !k.textContent.trim() && r.left <= mx && r.right >= mx && r.top <= my && r.bottom >= my && +kc.opacity > .5) { if (kc.backgroundImage !== 'none') return null; const v = renk(kc.backgroundColor); if (v[3]) y.push(v); if (v[3] === 1) return y.reverse().reduce((z, v) => ust(v, z), [255, 255, 255, 1]); } }
      const c = getComputedStyle(x); if (c.backgroundImage !== 'none') return null; const v = renk(c.backgroundColor); if (v[3]) y.push(v); if (v[3] === 1) break; } return y.reverse().reduce((z, v) => ust(v, z), [255, 255, 255, 1]); };
    const hedefler = [], kont = [], yazi = [], atla = [];
    for (const e of hepsi) {
      if (e.matches('button,a[href],input:not([type=hidden]),select,summary,[role=button],[role=tab]') && !(e.parentElement.matches('p,li') && getComputedStyle(e).display.startsWith('inline') && [...e.parentElement.childNodes].some(n => n.nodeType === 3 && n.data.trim()))) { const k = (e.closest('label') || e).getBoundingClientRect(), n = Math.min(k.height, k.width); if (n < 44 - .5) hedefler.push(`${ad(e)} ${Math.round(k.width)}×${Math.round(k.height)}`); }
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) || e.closest('svg,:disabled,[aria-disabled=true]')) continue;
      const c = getComputedStyle(e), px = parseFloat(c.fontSize), z = zemin(e); if (px < 12) yazi.push(`${ad(e)} ${px}px`);
      if (!z) { atla.push(1); continue; }
      const a = isik(ust(renk(c.color), z)), d = isik(z), o = (Math.max(a, d) + .05) / (Math.min(a, d) + .05), en = px >= 24 || px >= 18.66 && +c.fontWeight >= 700 ? 3 : 4.5; if (o < en - .02) kont.push(`${ad(e)} ${o.toFixed(2)}:1`);
    }
    const sure = [], alan = hepsi.filter(e => e.matches('input:not([type=range],[type=checkbox],[type=radio],[type=color],[type=file]),select,textarea') && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => `${ad(e)} ${getComputedStyle(e).fontSize}`); const sn = s => s.split(',').map(x => parseFloat(x) * (x.trim().endsWith('ms') ? 1 : 1000));
    for (const e of hepsi) { const m = Math.max(...sn(getComputedStyle(e).transitionDuration)); if (m > 400) sure.push(`${ad(e)} ${m}ms`); }
    return { alan, hedefler, kont, yazi, sure, atla: atla.length, tasma: document.documentElement.scrollWidth > innerWidth ? [document.documentElement.scrollWidth + 'px'] : [] };
  }, kapsam);
  yaz('Dokunma hedefi en az 44×44', r.hedefler); yaz('Yazı kontrastı (4,5:1; büyük yazı 3:1)', r.kont, r.atla ? `${r.atla} yazı gradyan üstünde, elle bak` : ''); yaz('Yazı en az 12px', r.yazi); yaz('Yazı alanı en az 16px (iOS odakta yakınlaştırır)', r.alan); yaz('Geçiş en çok 400ms', r.sure); yaz('Yatay taşma yok', r.tasma);
  // Kaydırıcılar: uçtan uca gezerken hiçbir görünür öğe yer ya da boy değiştirmesin; parmak başına yeterli kademe olsun.
  for (const w of [+(al('gen') || 390), 320]) {
    const q = w === 320 ? await ac(320) : p, s = await q.evaluate(async sel => {
      const kok = document.querySelector(sel), S = [...kok.querySelectorAll('input[type=range]:not(:disabled)')].filter(e => e.checkVisibility({ visibilityProperty: true })), kay = [], az = [], kirp = new Set(), bek = () => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
      const blok = () => [...kok.querySelectorAll('*')].filter(e => !e.closest('svg,canvas') && getComputedStyle(e).display !== 'inline' && e.checkVisibility({ visibilityProperty: true })).map(e => { const k = e.getBoundingClientRect(); return [e, [k.top + scrollY, k.left, k.right]]; });
      for (const i of S) { const ad = i.id || i.getAttribute('aria-label') || i.name || i.closest('label')?.textContent.trim().slice(0, 20) || 'kaydırıcı', a = +i.min || 0, z = +(i.max || 100), n = i.step === 'any' ? 999 : (z - a) / (+i.step || 1), v = i.value, ilk = new Map(blok()); let en = 0, kim = '';
        if (n < 100) az.push(`${ad} ${Math.round(n)} kademe`);
        for (const t of [0, .02, .1, .25, .5, .75, .9, 1]) { i.value = a + (z - a) * t; i.dispatchEvent(new Event('input', { bubbles: true })); await bek(); for (const [e, y] of blok()) if (ilk.has(e)) { const f = Math.max(Math.abs(y[0] - ilk.get(e)[0]), e.closest('[role=slider]') || e.style.left || e.style.transform ? 0 : Math.min(Math.abs(y[1] - ilk.get(e)[1]), Math.abs(y[2] - ilk.get(e)[2]))); if (f > en) { en = f; kim = (e.id || e.className || e.tagName) + ''; } } for (const e of ilk.keys()) if (e.clientWidth > 2 && e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).overflowX !== 'visible' && !e.matches('input') && getComputedStyle(e).overflowX !== 'auto' && getComputedStyle(e).overflowX !== 'scroll') kirp.add((e.id || e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 20) + '"'); }
        i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); await bek(); if (en > 1) kay.push(`${ad}: ${kim} ${Math.round(en)}px`); }
      return { kay, az, kirp: [...kirp], n: S.length, tasma: document.documentElement.scrollWidth > innerWidth ? [document.documentElement.scrollWidth + 'px'] : [] }; }, kapsam);
    if (s.n) yaz(`Kaydırırken yerleşim sabit (${w}px)`, s.kay, `${s.n} kaydırıcı`); if (s.n) yaz(`Değer kesilmiyor (${w}px)`, s.kirp); if (s.n && w !== 320) yaz('Kaydırıcı en az 100 kademe', s.az); if (w === 320) yaz('320px yatay taşma yok', s.tasma);
  }
  // Basma: basılı tutulurken (:active ya da pointerdown) görünür bir değişim olmalı. İşaretçi düğmenin dışında bırakılır, eylem çalışmaz.
  const q = await ac(+(al('gen') || 390)), D = (await q.locator(`:is(${kapsam}) :is(button,[role=button],summary):visible`).all()).slice(0, 30), olu = [];
  for (const d of D) { if (!await d.isEnabled().catch(() => false)) continue; await d.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })).catch(() => {}); await q.waitForTimeout(40); // sabit çubuğun arkasında kalmasın
    const k = await d.boundingBox().catch(() => null); if (!k) continue;
    const bak = () => d.evaluate(e => { const c = getComputedStyle(e); return [c.transform, c.scale, c.filter, c.opacity, c.backgroundColor, c.boxShadow, c.translate, getComputedStyle(e, '::after').opacity, e.childElementCount].join('|'); }).catch(() => null), nokta = { x: k.x + k.width / 2, y: k.y + k.height / 2 };
    const ad = (await d.textContent().catch(() => '')).trim().slice(0, 20); await q.mouse.move(nokta.x, nokta.y); await q.waitForTimeout(60); const u = await bak(); await q.mouse.down(); await q.waitForTimeout(130); const z = await bak(); await q.mouse.move(nokta.x, nokta.y + k.height + 40); await q.mouse.up(); // dikey çıkış: yatay kaydırma hareketi başlatmaz
    await q.waitForTimeout(60); if (u && u === z) olu.push(`"${ad}"`); }
  yaz('Basınca 130 ms içinde görünür tepki', olu, `${D.length} düğme`);
  const h = await ac(390, true), har = await h.evaluate(sel => [...document.querySelector(sel).querySelectorAll('*')].filter(e => { const c = getComputedStyle(e), m = c.animationName !== 'none' && c.animationIterationCount === 'infinite' && parseFloat(c.animationDuration) > .02; return m && e.checkVisibility(); }).map(e => e.className || e.tagName).map(String), kapsam);
  yaz('Azaltılmış harekette sonsuz animasyon yok', har);
} finally { await b.close(); }
for (const s of sonuc) console.log(`${s.gecti ? 'GEÇTİ ' : 'KALDI '} ${s.kural}${s.olcum ? ` (${s.olcum})` : ''}${s.ornek.length ? '\n        ' + s.ornek.join('\n        ') : ''}`);
const k = sonuc.filter(s => !s.gecti).length; console.log(`\n${sonuc.length - k}/${sonuc.length} kural geçti`); process.exit(k ? 1 : 0);
