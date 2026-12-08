// Akımlı (Pırıl) — Tam Proje, Dosya, Ses, Görsel ve CSS Boyut Geometrisi Denetimi
// Çalıştır: node tests/tam-kontrol.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let passed = 0;
const ok = msg => { passed++; console.log('ok ', msg); };

// 1. Tüm js/*.js modüllerinin sözdizimi ve yüklenebilirliği
const jsFiles = fs.readdirSync('js').filter(f => f.endsWith('.js')).sort();
assert.ok(jsFiles.length >= 16, `En az 16 JS modülü olmalı (bulunan: ${jsFiles.length})`);
for (const f of jsFiles) {
  const code = fs.readFileSync(path.join('js', f), 'utf8');
  new vm.Script(code, { filename: `js/${f}` });
}
ok(`Tüm js/*.js modülleri sözdizimi sağlam (${jsFiles.length} dosya)`);

// 2. index.html tüm inline <script> blokları sözdizimi
const html = fs.readFileSync('index.html', 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.ok(scripts.length >= 2, 'index.html inline scriptleri eksik');
for (let i = 0; i < scripts.length; i++) {
  new vm.Script(scripts[i][1], { filename: `index.html#script-${i + 1}` });
}
ok(`index.html tüm inline script blokları hatasız (${scripts.length} blok)`);

// 3. CSS & Boyut Geometrisi Denetimi (.sw toggle, .gopt kartları, :root & nav)
{
  const swOuter = /\.sw\{box-sizing:border-box;width:(\d+)px;height:(\d+)px;padding:(\d+)(?:px)?;border-radius:9999px\}/.exec(html);
  assert.ok(swOuter, '.sw dış kanal kuralı bulunamadı');
  const [, W, H] = swOuter.map(Number);
  assert.equal(W, 54, '.sw genişliği 54px olmalı');
  assert.equal(H, 31, '.sw yüksekliği 31px olmalı');

  const swInner = /\.sw::before\{top:(\d+)px;left:(\d+)px;width:(\d+)px;height:(\d+)px;border-radius:9999px\}/.exec(html);
  assert.ok(swInner, '.sw::before iç topuz kuralı bulunamadı');
  const [, top, left, tw, th] = swInner.map(Number);
  assert.equal(tw, 32, 'İç topuz genişliği 32px olmalı');
  assert.equal(th, 25, 'İç topuz yüksekliği 25px olmalı');

  const swOnMatches = [...html.matchAll(/\.sw:checked::before\{translate:(\d+)px 0\}/g)];
  const swOn = swOnMatches[swOnMatches.length - 1];
  assert.ok(swOn, '.sw:checked::before translate kuralı bulunamadı (transform çakışması olmamalı)');
  const tx = Number(swOn[1]);
  assert.equal(tx, 16, 'Aktif kayma 16px olmalı');

  // Matematiksel sığma kontrolü: kenar boşluğu + topuz + kayma + sağ boşluk == dış kanal
  assert.equal(left + tw + tx + left, W, `Yatay sığma hatası: ${left}+${tw}+${tx}+${left} !== ${W}`);
  assert.equal(top + th + top, H, `Dikey sığma hatası: ${top}+${th}+${top} !== ${H}`);
  assert.ok(!html.includes('.sw:checked::before{translate:none;transform:'), '.sw için çakışan transform kuralı olmamalı');
  assert.ok(html.includes('Math.min(16, (on0 ? 16 : 0) + dx)'), '.sw JS sürükleme limiti 16px ile senkron olmalı');
  ok(`Ayarlar toggle (.sw) boyut & matematiksel sığma doğrulandı (${W}x${H}, topuz ${tw}x${th}, kayma ${tx}px)`);

  // Seçenek kartları (.sec .acts .gopt)
  assert.ok(html.includes('.sec .acts .gopt{padding:10px 18px;min-height:unset;'), 'Kompakt seçenek kartı ölçüsü olmalı');
  assert.ok(html.includes('.sec .acts .gopt b{font-size:13.5px;line-height:1.25;flex:0 0 36%}'), 'Sol başlık %36 ve 13.5px olmalı');
  assert.ok(html.includes('.sec .acts .gopt small{font-size:11.5px;line-height:1.3;flex:1}'), 'Sağ açıklama 11.5px olmalı');
  // v2.4.0'dan beri sürüm etiketi sabit "v12" değil; UI Kit CHANGELOG[0].version'dan (APP_VERSION) dinamik üretilir
  assert.ok(html.includes('id="verbtn"') && html.includes('Akımlı • Sürüm ${window.APP_VERSION'), 'Ayarlar sürüm etiketi APP_VERSION ile üretilmeli');
  const UiKit = require('../js/ui-kit.js');
  assert.ok(/^\d+\.\d+\.\d+$/.test(UiKit.APP_VERSION), `APP_VERSION X.Y.Z biçiminde olmalı (gelen: ${UiKit.APP_VERSION})`);
  assert.equal(UiKit.APP_VERSION, UiKit.CHANGELOG[0].version, 'APP_VERSION en güncel CHANGELOG kaydıyla eşleşmeli');
  ok(`Seçenek kartları (.gopt) boyutları ve Ayarlar sürüm etiketi (Sürüm ${UiKit.APP_VERSION}) doğrulandı`);
}

// 4. sw.js FILES listesi eksiksiz dosya varlığı kontrolü
{
  const sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const FILES = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(m, 'sw.js FILES dizisi bulunamadı');
  const entries = [...m[1].matchAll(/'(\.\/[^']+)'/g)].map(x => x[1]);
  assert.ok(entries.length >= 20, 'sw.js önbellek listesi beklenenden kısa');
  for (const rel of entries) {
    if (rel === './') continue;
    assert.ok(fs.existsSync(rel), `sw.js içinde tanımlı ama diskte eksik dosya: ${rel}`);
  }
  ok(`sw.js önbellek listesindeki tüm dosyalar diskte mevcut (${entries.length} kayıt)`);
}

// 5. Tüm görseller ve 23 stüdyo MP3 ses dosyası
{
  for (const img of ['img/piril-3d-idle.jpg', 'img/piril-3d-talk.jpg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) {
    assert.ok(fs.existsSync(img) && fs.statSync(img).size > 2000, `Görsel eksik veya bozuk: ${img}`);
  }
  const VideoInt = require('../js/interview-video.js');
  const audioCount = Object.keys(VideoInt.AUDIO_MAP).length;
  assert.equal(audioCount, 23, `23 stüdyo ses dosyası bekleniyor (bulunan: ${audioCount})`);
  for (const url of Object.values(VideoInt.AUDIO_MAP)) {
    assert.ok(fs.existsSync(url) && fs.statSync(url).size > 20000, `Ses dosyası eksik/küçük: ${url}`);
  }
  ok(`Tüm görseller (5 dosya) ve 23 stüdyo Türkçe MP3 ses kaydı doğrulandı`);
}

// 6. Mevcut birim ve ses denetim testlerini çalıştır
execFileSync(process.execPath, ['tests/w2w3-birim.mjs'], { stdio: 'inherit' });
execFileSync(process.execPath, ['tests/v11-audio-audit.mjs'], { stdio: 'inherit' });
ok('Mevcut tüm birim testleri ve ses denetim paketi %100 geçti');

console.log(`\nTAM KONTROL BAŞARILI (${passed} ana kontrol grubu %100 geçti!)`);
