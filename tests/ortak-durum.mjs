// 2.7 ortak durum alanları (ak, hf, dd, gece, gd): eski kayıt, bozuk kayıt, XP işleme, iki cihaz birleşmesi.
// Çalıştır: node tests/ortak-durum.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; };
const b = await chromium.launch(), page = await (await b.newContext()).newPage(), errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.goto(new URL('../index.html', import.meta.url).href); await page.waitForSelector('h1');
const r = await page.evaluate(() => {
  const ids = Object.keys(QUESTIONS), t = dayNum(), P = o => parseState(JSON.stringify(o), ids);
  const eski = P({ xp: 50, last: t - 1, streak: 3, done: {} });
  const bozuk = P({ ak: [t, t, t + 5, -1, 'x', t - 2, 1.5], hf: [9e9, 5], gd: [t, '<img>', 1], dd: 'evet', setAt2: [1, 2] });
  const s = P({ xp: 0, ak: [t - 1], hf: [haftaNo(t) - 1, 90] }); addXp(s, 8, t); addXp(s, 4, t);
  const a = P({ xp: 100, ak: [t - 3, t], hf: [haftaNo(t), 40], gd: [t, '1', 4], dd: false, setAt2: [0, 0, 9, 0] });
  const c = P({ xp: 200, ak: [t - 2, t], hf: [haftaNo(t), 70], gd: [t, '10', 3], dd: true, setAt2: [0, 0, 5, 0] }), m = mergeState(a, c);
  return { t, eski: eski.ak, bozuk, s, m, h: haftaNo(t), pzt: haftaNo(4) === haftaNo(10) && haftaNo(3) !== haftaNo(4) };
});
const j = JSON.stringify;
ok(j(r.eski) === j([r.t - 3, r.t - 2, r.t - 1]), 'eski kayıt: süren seri günleri takvime geçer');
ok(j(r.bozuk.ak) === j([r.t - 2, r.t]) && r.bozuk.hf[0] === -1 && r.bozuk.gd[0] === -1 && r.bozuk.dd === true && r.bozuk.setAt2.length === 4, 'bozuk alanlar atılır');
ok(j(r.s.ak) === j([r.t - 1, r.t]) && j(r.s.hf) === j([r.h, 12]), 'XP günü ve haftayı işler, yeni hafta sıfırdan başlar');
ok(j(r.m.ak) === j([r.t - 3, r.t - 2, r.t]) && r.m.hf[1] === 70 && j(r.m.gd) === j([r.t, '10', 4]) && r.m.dd === false, 'iki cihaz birleşir');
ok(r.pzt, 'hafta Pazartesi başlar'); ok(!errs.length, 'sayfa hatası yok ' + errs);
await b.close(); console.log(fail ? `${fail} HATA` : 'Hepsi geçti'); process.exit(fail ? 1 : 0);
