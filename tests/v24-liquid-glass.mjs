// Sürüm 2.4.0 (v11 + iOS 26 Liquid Glass) Kapsamlı Doğrulama Testleri
// Çalıştır: node tests/v24-liquid-glass.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const UI = require('../js/ui-v24.js');

// 0. Adım: Yedekleme doğrulaması
assert.ok(fs.existsSync('backups/v2.3.0/index.html'), 'backups/v2.3.0/index.html mevcut olmalı');
assert.ok(fs.existsSync('backups/v2.3.0/sw.js'), 'backups/v2.3.0/sw.js mevcut olmalı');
assert.ok(fs.existsSync('backups/v2.3.0/manifest.webmanifest'), 'backups/v2.3.0/manifest.webmanifest mevcut olmalı');
assert.ok(fs.existsSync('backups/v2.3.0/js/interview-video.js'), 'backups/v2.3.0/js/ yedeği mevcut olmalı');
assert.ok(fs.readFileSync('.gitignore', 'utf8').includes('backups/'), '.gitignore backups/ içermeli');

// 1. CHANGELOG & APP_VERSION
assert.equal(UI.APP_VERSION, '2.4.0');
assert.equal(UI.CHANGELOG.length, 5);
assert.deepEqual(UI.CHANGELOG.map(x => x.version), ['2.4.0', '2.3.0', '2.2.0', '2.1.0', '2.0.0']);
assert.equal(UI.CHANGELOG[0].items.length, 9);

// 2. .ak-btn bileşen oluşturucu
const btnHtml = UI.renderBtn({ label: 'Hedefi bırak', variant: 'danger', size: 'md', block: true });
assert.ok(btnHtml.includes('ak-btn') && btnHtml.includes('ak-btn--danger') && btnHtml.includes('ak-btn--md') && btnHtml.includes('ak-btn--block'));

// 3. Rozetler alt sayfası & Sürüm Notları alt sayfası HTML
const bdgHtml = UI.renderBadgesSubPageHTML(
  [['İlk Adım', '1 ders bitir', () => true], ['Usta', '10 ders bitir', () => false]],
  { xp: 50 },
  () => '<svg></svg>'
);
assert.ok(bdgHtml.includes('1 / 2 Rozet Kazanıldı') && bdgHtml.includes('ak-bdg-grid') && bdgHtml.includes('data-ak-fill="100%"'));
const relHtml = UI.renderChangelogSubPageHTML();
assert.ok(relHtml.includes('Sürüm 2.4.0') && relHtml.includes('Sürüm 2.0.0'));

// 4. sw.js v2.4.0 + skipWaiting + clients.claim
const sw = fs.readFileSync('sw.js', 'utf8');
assert.ok(sw.includes("const CACHE = 'piril-v2.4.0'"), 'sw.js v2.4.0 olmalı');
assert.ok(sw.includes('./js/ui-v24.js'), 'sw.js ui-v24.js önbelleklemeli');
assert.ok(sw.includes('skipWaiting()') && sw.includes('clients.claim()'));

// 5. index.html CSS, mimari ve sözdizimi doğrulaması
const html = fs.readFileSync('index.html', 'utf8');
for (const token of [
  'calc(env(safe-area-inset-top,0px) + 34px)',
  'max-height:40vh',
  'rgba(20,35,32,0.22)',
  'rgba(255,255,255,0.24)',
  'scale(1.10)',
  'scale(1.22,1.15)',
  'openConfirmSheet',
  'openMorphMenu',
  'openSubPage',
  'mountMainTabsV24',
  'Akımlı • Sürüm'
]) {
  assert.ok(html.includes(token), `index.html içinde eksik v2.4.0 kuralı: ${token}`);
}

const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
for (const [, code] of scripts) new vm.Script(code);

console.log('ok  Sürüm 2.4.0 (8 madde + 0. adım yedekleme + sözdizimi) %100 geçti!');
