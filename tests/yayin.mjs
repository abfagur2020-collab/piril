// Yayın tutarlılığı: sürüm her yerde aynı mı, çevrimdışı dosyalar tam mı, satış yarım kurulmuş mu. Çalıştır: node tests/yayin.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
const oku = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), { CHANGELOG } = createRequire(import.meta.url)('../js/ui-kit.js');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; };
const v = CHANGELOG[0].version, [a, b, c] = v.split('.').map(Number), html = oku('index.html'), sw = oku('sw.js'), gradle = oku('android/app/build.gradle'), kosul = oku('kosullar.html');
ok(sw.includes(`'piril-v${v}'`), `sw.js önbelleği ${v}`);
ok(gradle.includes(`versionName "${v}"`) && gradle.includes(`versionCode ${a * 10000 + b * 100 + c} `), `Android sürümü ${v}`);
for (const [, f] of html.matchAll(/<script src="([^"]+)"/g)) ok(sw.includes(`'./${f}'`) && fs.existsSync(new URL('../' + f, import.meta.url)), `çevrimdışı listede: ${f}`);
ok(/Sürüm: ([\d-]+)/.exec(kosul)[1] === /SOZLESME = '([\d-]+)'/.exec(oku('odeme/worker.mjs'))[1], 'sözleşme sürümü sayfa ve sunucuda aynı');
const odeme = /const ODEME = '([^']*)'/.exec(html)[1];
if (!odeme) console.log('ok   satış kapalı (ODEME boş)');
else {
  ok(/^https:\/\/[\w.-]+$/.test(odeme), 'satış açık: ODEME yalnız köken (https, sonda / yok)');
  ok(/connect-src [^;]*/.exec(html)[0].split(' ').includes(odeme), 'satış açık: adres CSP connect-src içinde');
  ok(!kosul.includes('[[') && !kosul.includes('id="taslak"'), 'satış açık: kosullar.html dolduruldu, taslak kutusu kalktı');
}
process.exit(fail ? 1 : 0);
