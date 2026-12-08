// v10 Testleri: Gerçek 3D Uçan Ateş Böceği Pırıl, Konuşmaya Bağlı Ağız & Bug'sız Mikrofon Gönderimi
// Çalıştır: node tests/v10-3d-mic-fix.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const VideoInt = require('../js/interview-video.js');

// 1. 3D Pırıl görselleri & fly-in HTML
{
  assert.ok(fs.existsSync('img/piril-3d-idle.jpg') && fs.statSync('img/piril-3d-idle.jpg').size > 10000);
  assert.ok(fs.existsSync('img/piril-3d-talk.jpg') && fs.statSync('img/piril-3d-talk.jpg').size > 10000);
  const stageHtml = VideoInt.renderPiril3DSVG(true);
  assert.ok(stageHtml.includes('img/piril-3d-idle.jpg'), '3D idle görseli kullanılmalı');
  assert.ok(stageHtml.includes('img/piril-3d-talk.jpg'), '3D talk görseli kullanılmalı');
  assert.ok(stageHtml.includes('vc-flyin'), 'Uçarak giriş animasyonu olmalı');
  console.log('ok  3D uçan ateş böceği Pırıl görselleri ve sahne testleri');
}

// 2. sw.js v10, spokenIdx=-1 düzeltmesi, in-place mikrofon UI ve sözdizimi
{
  const sw = fs.readFileSync('sw.js', 'utf8');
  // Önbellek adı her sürümde artar (v10/v11: 'piril-v11-cute' → bugün 'piril-vX.Y.Z'); biçim doğrulanır
  assert.ok(/const CACHE = 'piril-v\d+\.\d+\.\d+'/.test(sw), 'sw.js önbellek sürümü piril-vX.Y.Z biçiminde olmalı');
  assert.ok(sw.includes('./img/piril-3d-idle.jpg') && sw.includes('./img/piril-3d-talk.jpg'));

  const html = fs.readFileSync('index.html', 'utf8');
  assert.ok(html.includes('spokenIdx: -1'), 'spokenIdx -1 başlamalı (0 falsy bug engeli)');
  assert.ok(html.includes('function startLipSync()') && html.includes('function stopLipSync()'));
  // d2af0f2'de setMicUI yardımcı fonksiyonu kaldırıldı; buton artık doğrudan ptt.onclick içinde yerinde güncelleniyor.
  // Asıl kural korunur: mikrofon açılırken (1. aşama) ekran yeniden çizilmemeli (SpeechRecognition kırılmasın).
  const pttM = /if \(ptt\) ptt\.onclick = \(\) => \{([\s\S]*?)\n    \} else \{/.exec(html);
  assert.ok(pttM, 'Mikrofon (ptt) tıklama işleyicisi bulunmalı');
  const startBranch = pttM[1];
  assert.ok(startBranch.includes("ptt.classList.add('rec')") && startBranch.includes('ptt.innerHTML ='), 'Mikrofon açılırken buton yerinde güncellenmeli');
  assert.ok(!/renderVideoCallRoom\(|app\.innerHTML\s*=/.test(startBranch), 'Mikrofon açılırken DOM silinmeden yerinde güncellenmeli');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  for (const [, code] of scripts) new vm.Script(code);
  console.log('ok  v10 ağız senkronizasyonu, mikrofon akışı & index.html sözdizimi testleri');
}

console.log('v10 tüm testler geçti!');
