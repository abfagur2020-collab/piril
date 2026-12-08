// v9 Testleri: 3D Pırıl + Ağız Hareketi, WhatsApp Çalma Ekranı, 2 Aşamalı Sesli Cevap & Yakınlık Puanlama
// Çalıştır: node tests/v9-call-similarity.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CV = require('../js/cv-interview.js');
const VideoInt = require('../js/interview-video.js');

// 1. 3D Pırıl & Lip-Sync elementleri
// v10'da (7d76773) çizim SVG'si (radialGradient p3dHead/p3dFace, #vcmouth, .vc-eyes) bilerek
// img/piril-3d-idle.jpg + img/piril-3d-talk.jpg 3D görselleriyle değiştirildi; ağız hareketi artık
// #vc3dframe üzerinde .mouth-open sınıfı ile konuşan kareye geçerek yapılır. Göz kırpma katmanı SVG'ye özgüydü.
{
  const svg = VideoInt.renderPiril3DSVG();
  for (const img of ['img/piril-3d-idle.jpg', 'img/piril-3d-talk.jpg']) {
    assert.ok(svg.includes(img), `3D Pırıl görseli kullanılmalı: ${img}`);
    assert.ok(fs.existsSync(img) && fs.statSync(img).size > 10000, `3D Pırıl görseli eksik/bozuk: ${img}`);
  }
  const html0 = fs.readFileSync('index.html', 'utf8');
  assert.ok(svg.includes('id="vc3dframe"') && svg.includes('vc-3d-talk'), 'Canlı ağız hareketi katmanı (konuşan kare) olmalı');
  assert.ok(html0.includes('.vc-3d-frame.mouth-open .vc-3d-talk{opacity:1}'), 'mouth-open sınıfı konuşan kareyi göstermeli');
  assert.ok(/function startLipSync\(\)[\s\S]{0,400}classList\.toggle\('mouth-open'/.test(html0), 'startLipSync ağzı açıp kapatmalı');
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
  // Önbellek adı her sürümde artar (v9: 'piril-v9-call' → bugün 'piril-vX.Y.Z'); biçim doğrulanır
  assert.ok(/const CACHE = 'piril-v\d+\.\d+\.\d+'/.test(sw), 'sw.js önbellek sürümü piril-vX.Y.Z biçiminde olmalı');
  const html = fs.readFileSync('index.html', 'utf8');
  assert.ok(html.includes('renderVideoCallRinging'), 'WhatsApp çalma ekranı olmalı');
  // d2af0f2'deki duo-call yeniden tasarımında metinler 'KONUŞMAK İÇİN DOKUN' / 'GÖNDERMEK İÇİN DOKUN' oldu
  assert.ok(html.includes('KONUŞMAK İÇİN DOKUN') && html.includes('GÖNDERMEK İÇİN DOKUN') && html.includes('DEĞERLENDİRİLİYOR'), '2 aşamalı kullanıcı kontrollü sesli cevap butonları olmalı');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  for (const [, code] of scripts) new vm.Script(code);
  console.log('ok  v9 sw.js & index.html sözdizimi testleri');
}

console.log('v9 tüm testler geçti!');
