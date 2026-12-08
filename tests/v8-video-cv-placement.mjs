// v8 Birim ve Entegrasyon Testleri: Detaylı Seviye Tespit, CV Mülakat, Görüntülü Mülakat & Stüdyo Sesler
// Çalıştır: node tests/v8-video-cv-placement.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Placement = require('../js/placement.js');
const CV = require('../js/cv-interview.js');
const VideoInt = require('../js/interview-video.js');

// 1. Detaylı Seviye Tespit v2
{
  assert.equal(Placement.GOALS.length, 4);
  const units = Array.from({ length: 12 }, (_, i) => ({ name: 'U' + (i + 1) }));
  const qs = Placement.buildDetailedQuiz(units, [], 'guc');
  assert.equal(qs.length, 8, 'Detaylı seviye testi 4 alandan 8 soru üretmeli');
  const rep = Placement.evaluateDetailed(qs, qs.map((q, i) => (i < 6 ? q.a : -1)), units);
  assert.equal(rep.domains.length, 4);
  assert.equal(rep.scorePct, 75);
  assert.equal(rep.level.id, 'guc');
  console.log('ok  Detaylı Seviye Tespit v2 testleri');
}

// 2. Çevrimdışı CV Analizi ve Kişiselleştirilmiş Mülakat
{
  const sampleCv = 'Elektrik-Elektronik Mühendisi. Projeler: STM32F4 ile 48V BLDC FOC motor sürücü, KiCad 4 katmanlı Buck dönüştürücü, BMS ön şarj devresi, CAN Bus ve EMI filtresi.';
  const buf = new TextEncoder().encode(sampleCv);
  const ex = CV.extractTextFromBuffer(buf, 'ozgecmis.txt');
  assert.equal(ex.ok, true);

  const an = CV.analyzeCV(ex.text);
  assert.ok(an.skills.includes('STM32'), 'STM32 tespit edilmeli');
  assert.ok(an.skills.includes('KiCad'), 'KiCad tespit edilmeli');
  assert.ok(an.skills.includes('BLDC Motor'), 'BLDC tespit edilmeli');
  assert.ok(an.skills.includes('Buck Dönüştürücü'), 'Buck tespit edilmeli');

  const built = CV.buildCVQuestions(ex.text, 6);
  assert.equal(built.questions.length, 6);
  assert.ok(built.questions[0].q.includes("CV'nde"), 'Sorular CV kişiselleştirmesi taşımalı');

  const evGood = CV.evaluateTextAnswer(built.questions[0], 'Donanımsal BKIN pini CPU gecikmesi olmadan nanosaniyeler içinde kısa devrede PWM keser MOSFET yanmaz');
  assert.ok(evGood.score >= 75, 'Doğru teknik cevap yüksek puan almalı');
  console.log('ok  CV Analizi & Kişiselleştirilmiş Mülakat testleri');
}

// 3. Görüntülü Mülakat Odası, 3+1 Paket, Çoklu Dil & Stüdyo Türkçe MP3 Dosyaları
{
  assert.equal(VideoInt.LANGUAGES.length, 3);
  assert.equal(VideoInt.LANGUAGES[0].id, 'tr');
  assert.equal(VideoInt.LANGUAGES[0].active, true);
  assert.equal(VideoInt.LANGUAGES[1].active, false);
  assert.equal(VideoInt.LANGUAGES[2].active, false);

  assert.equal(VideoInt.TRACKS.length, 4);
  assert.ok(VideoInt.TRACKS.every(t => t.free === true && t.proReady === true), 'Tüm paketler şimdilik ücretsiz ve proReady olmalı');

  assert.equal(VideoInt.getTrackQuestions('guc', 8).length, 8);
  assert.equal(VideoInt.getTrackQuestions('motor', 6).length, 6);
  assert.equal(VideoInt.getTrackQuestions('savunma', 6).length, 6);

  for (const [k, relPath] of Object.entries(VideoInt.AUDIO_MAP)) {
    assert.ok(fs.existsSync(relPath), `Stüdyo ses dosyası eksik: ${k} -> ${relPath}`);
    assert.ok(fs.statSync(relPath).size > 10000, `Ses dosyası çok küçük: ${relPath}`);
  }

  const sw = fs.readFileSync('sw.js', 'utf8');
  // Önbellek adı her sürümde artar (v8: 'piril-v8-video' → bugün 'piril-vX.Y.Z'); biçim + v8 dosyalarının önbellekte olması doğrulanır
  assert.ok(/const CACHE = 'piril-v\d+\.\d+\.\d+'/.test(sw), 'sw.js önbellek sürümü piril-vX.Y.Z biçiminde olmalı');
  for (const f of ['./js/cv-interview.js', './js/interview-video.js', './audio/tr/piril_intro.mp3', './audio/tr/piril_outro.mp3']) {
    assert.ok(sw.includes(`'${f}'`), `sw.js v8 dosyasını önbelleklemeli: ${f}`);
  }

  const html = fs.readFileSync('index.html', 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  for (const [, code] of scripts) new vm.Script(code);
  console.log('ok  Görüntülü Mülakat, Stüdyo MP3 & index.html sözdizimi testleri');
}

console.log('v8 tüm yeni testler geçti!');
