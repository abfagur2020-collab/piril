// v11 Programatik Ses Denetimi & Altyazılı Görüntülü Mülakat Testi
// Çalıştır: node tests/v11-audio-audit.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const VideoInt = require('../js/interview-video.js');

// 1. Tüm 3 paketin 1., 2., 3., 4., 5., 6. soruları için stüdyo MP3 eşleşmesini ve ses dosyası sağlamlığını doğrula
const tracks = ['guc', 'motor', 'savunma'];
let checked = 0;
for (const tr of tracks) {
  const qs = VideoInt.getTrackQuestions(tr, 6, 'tr');
  assert.equal(qs.length, 6, `${tr} paketi 6 soru döndürmeli`);
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i];
    const url = VideoInt.AUDIO_MAP[q.audioKey];
    assert.ok(url, `${tr} Soru ${i + 1} (${q.audioKey}) için stüdyo MP3 eşleşmesi eksik!`);
    assert.ok(fs.existsSync(url), `MP3 dosyası bulunamadı: ${url}`);
    const size = fs.statSync(url).size;
    assert.ok(size > 20000, `MP3 dosyası beklenenden küçük (${size}B): ${url}`);
    checked++;
  }
}

// 2. Intro, outro ve 3 geri bildirim (fb_good, fb_mid, fb_low) ses dosyalarını doğrula
for (const key of ['intro', 'outro', 'fb_good', 'fb_mid', 'fb_low']) {
  const url = VideoInt.AUDIO_MAP[key];
  assert.ok(url && fs.existsSync(url), `Zorunlu ses kaydı eksik: ${key}`);
  assert.ok(fs.statSync(url).size > 20000, `Ses kaydı çok küçük: ${url}`);
  checked++;
}

// 3. MP3 akış bütünlüğü kontrolü (ffprobe varsa her dosyayı doğrula)
try {
  for (const url of Object.values(VideoInt.AUDIO_MAP)) {
    const out = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate,duration', '-of', 'default=nw=1:nk=1', url], { encoding: 'utf8' }).trim().split(/\r?\n/);
    assert.equal(out[0], 'mp3', `${url} geçerli mp3 olmalı`);
    assert.ok(Number(out[2]) > 3.5, `${url} süresi 3.5 sn üstünde olmalı (gelen: ${out[2]})`);
  }
  console.log(`ok  ffprobe ses bütünlüğü denetimi (${checked} stüdyo MP3 doğrulandı)`);
} catch (e) {
  if (e && e.code === 'ENOENT') console.log(`ok  dosya boyut & eşleşme denetimi (${checked} stüdyo MP3 doğrulandı)`);
  else throw e;
}

// 4. Sadece konuşurken ağız hareketi (onplaying + onpause + onended) & index.html sözdizimi
const ivCode = fs.readFileSync('js/interview-video.js', 'utf8');
assert.ok(ivCode.includes('a.onplaying =') && ivCode.includes('a.onpause ='), 'Ağız hareketi sadece gerçek ses çalarken tetiklenmeli');
const sw = fs.readFileSync('sw.js', 'utf8');
assert.ok(/const CACHE = 'piril-v\d+\.\d+\.\d+'/.test(sw), 'sw.js önbellek sürümü piril-vX.Y.Z biçiminde olmalı');
const html = fs.readFileSync('index.html', 'utf8');
assert.ok(html.includes('feedbackSpokenIdx'), 'Pırıl geri bildirimi sesli söylemeli');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
for (const [, code] of scripts) new vm.Script(code);

console.log('v11 programatik ses & altyazı denetimi %100 geçti!');
