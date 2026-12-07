// v9 Testleri: 3D Pırıl + Ağız Hareketi, WhatsApp Çalma Ekranı, 2 Aşamalı Sesli Cevap & Yakınlık Puanlama
// Çalıştır: node tests/v9-call-similarity.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CV = require('../js/cv-interview.js');
const VideoInt = require('../js/interview-video.js');

// 1. 3D Pırıl SVG & Lip-Sync elementleri
{
  const svg = VideoInt.renderPiril3DSVG();
  assert.ok(svg.includes('p3dHead') && svg.includes('p3dFace'), '3D hacimsel radialGradient tanımlı olmalı');
  assert.ok(svg.includes('id="vcmouth"') && svg.includes('vc-mouth-talk'), 'Canlı ağız hareketi katmanı olmalı');
  assert.ok(svg.includes('vc-eyes'), 'Göz kırpma katmanı olmalı');
  assert.equal(typeof VideoInt.playRingtone, 'function');
  assert.equal(typeof VideoInt.startContinuousListening, 'function');
  console.log('ok  3D Pırıl SVG, ağız hareketi & arama yardımcıları testleri');
}

// 2. Konuşma Cevabı -> Ana Cevap Yakınlık Puanlama (Oran-Orantı)
{
  const q = VideoInt.QUESTIONS.guc[0]; // MOSFET gate direnci Rg vs EMI & anahtarlama kaybı
  const strong = CV.evaluateTextAnswer(q, 'Gate direnci Rg büyürse MOSFET anahtarlama yavaşlar, dv/dt düştüğü için EMI gürültüsü azalır ancak geçiş süresi uzadığı için anahtarlama kayıpları artar.');
  const partial = CV.evaluateTextAnswer(q, 'Direnç büyüyünce EMI biraz azalır.');
  const wrong = CV.evaluateTextAnswer(q, 'Hava bugün çok güzel, direnç renkleri sarı mor.');

  assert.ok(strong.score >= 75, `Güçlü konuşma cevabı yüksek puan almalı (gelen: ${strong.score})`);
  assert.ok(partial.score > wrong.score && partial.score < strong.score, `Kısmi cevap orta puan almalı (strong=${strong.score}, partial=${partial.score}, wrong=${wrong.score})`);
  assert.ok(wrong.score < 25, `Alakasız cevap düşük puan almalı (gelen: ${wrong.score})`);
  assert.equal(typeof strong.keywordScore, 'number');
  assert.equal(typeof strong.modelOverlapScore, 'number');
  assert.equal(typeof strong.depthScore, 'number');
  console.log(`ok  Ana cevaba yakınlık puanlama testleri (güçlü=%${strong.score}, kısmi=%${partial.score}, alakasız=%${wrong.score})`);
}

// 3. sw.js v9 & index.html sözdizimi
{
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.ok(sw.includes("const CACHE = 'piril-v9-call'"), 'sw.js v9 sürümünde olmalı');
  const html = fs.readFileSync('index.html', 'utf8');
  assert.ok(html.includes('renderVideoCallRinging'), 'WhatsApp çalma ekranı olmalı');
  assert.ok(html.includes('Konuşmak için bas') && html.includes('Cevabı göndermek için bas'), '2 aşamalı kullanıcı kontrollü sesli cevap butonları olmalı');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  for (const [, code] of scripts) new vm.Script(code);
  console.log('ok  v9 sw.js & index.html sözdizimi testleri');
}

console.log('v9 tüm testler geçti!');
