// v7 Yeni Özellikler (Hafta 1, 2, 3) Birim ve Entegrasyon Testleri
// Çalıştır: node tests/v7-yeni-ozellikler.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const NativeAuth = require('../js/native-auth.js');
const TelemetryBridge = require('../js/telemetry-bridge.js');
const Tools = require('../js/tools.js');
const Placement = require('../js/placement.js');
const Weakness = require('../js/weakness.js');
const Interview = require('../js/interview-sim.js');
const Scope = require('../js/scope-sim.js');

// 1. Hafta 1 (P0): privacy.html, native-auth, telemetry-bridge, Android release, sw.js
{
  const priv = fs.readFileSync('privacy.html', 'utf8');
  assert.ok(priv.includes('Firebase Authentication'), 'privacy.html Firebase Auth içermeli');
  assert.ok(priv.includes('users/{uid}'), 'privacy.html Firestore şemasını belirtmeli');
  assert.ok(priv.includes('Google Play Veri Güvenliği'), 'privacy.html Data Safety bölümü içermeli');

  assert.equal(NativeAuth.isNative(), false);
  assert.equal(NativeAuth.hasNativeGoogle(), false);
  const webRes = await NativeAuth.signInGoogle();
  assert.equal(webRes.fallback, 'gis');

  // Native mock testi
  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        SocialLogin: {
          login: async () => ({ result: { idToken: 'tok_123', profile: { email: 'a@b.com', name: 'Test' } } }),
          logout: async () => ({})
        },
        FirebaseCrashlytics: {
          log: async () => {},
          recordException: async () => {}
        }
      }
    }
  };
  assert.equal(NativeAuth.isNative(), true);
  assert.equal(NativeAuth.hasNativeGoogle(), true);
  const natRes = await NativeAuth.signInGoogle();
  assert.equal(natRes.idToken, 'tok_123');
  assert.equal(natRes.provider, 'google');

  const diag = TelemetryBridge.buildDiagnosticReport(
    { getSnapshot: () => ({ errors: [{ ts: 1, src: 'app', msg: 'err user@test.com users/abc123456' }], events: [] }) },
    { xp: 120, done: { '1-1': 6 }, box: {}, streak: 3, tel: { ob: 1, ls: 4, lc: 3 } }
  );
  assert.equal(diag.schema, 'akimli-diag-v1');
  assert.ok(!JSON.stringify(diag).includes('user@test.com'), 'PII e-posta maskelenmeli');
  assert.ok(!JSON.stringify(diag).includes('abc123456'), 'PII uid maskelenmeli');
  const crRes = await TelemetryBridge.recordError(new Error('test hatasi'));
  assert.equal(crRes.sent, true);

  delete globalThis.window;

  const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
  assert.ok(gradle.includes('minifyEnabled true'), 'Android release minifyEnabled true olmalı');

  const sw = fs.readFileSync('sw.js', 'utf8');
  // Önbellek adı her sürümde artar (v7: 'piril-v7-all' → bugün 'piril-vX.Y.Z'); sabit sürüm yerine biçim doğrulanır
  assert.ok(/const CACHE = 'piril-v\d+\.\d+\.\d+'/.test(sw), 'sw.js önbellek sürümü piril-vX.Y.Z biçiminde olmalı');
  assert.ok(sw.includes('./privacy.html') && sw.includes('./js/scope-sim.js'), 'sw.js yeni dosyaları önbelleklemeli');
  console.log('ok  Hafta 1 (P0) native-auth, telemetry-bridge, privacy, gradle & sw testleri');
}

// 2. Hafta 2 (P1): tools.js, placement.js, weakness.js
{
  const c4 = Tools.decodeColorBands(['sari', 'mor', 'kirmizi', 'altin']);
  assert.equal(c4.ok, true);
  assert.equal(c4.ohm, 4700);
  assert.equal(c4.tolerancePct, 5);

  const smd1 = Tools.decodeSMD('103');
  assert.equal(smd1.ok, true);
  assert.equal(smd1.ohm, 10000);
  const smd2 = Tools.decodeSMD('4R7');
  assert.equal(smd2.ohm, 4.7);
  const smd3 = Tools.decodeSMD('01C');
  assert.equal(smd3.ohm, 10000);

  const led = Tools.calcLedResistor(5, 2, 15);
  assert.equal(led.ok, true);
  assert.equal(led.rExact, 200);
  assert.equal(led.rE24, 200);

  const div = Tools.calcVoltageDivider(12, 3.3, null, null);
  assert.equal(div.ok, true);
  assert.equal(div.mode, 'design');
  assert.ok(Math.abs(div.errorPct) < 2, 'E24 gerilim bölücü hatası %2 altında olmalı');

  const rc = Tools.calcRC(10000, 1e-7);
  assert.equal(rc.ok, true);
  assert.ok(Math.abs(rc.fc - 159.155) < 1);

  const mockUnits = Array.from({ length: 12 }, (_, i) => ({ name: 'Ünite ' + (i + 1) }));
  const mockLessons = Array.from({ length: 24 }, (_, i) => ({
    id: `${Math.floor(i / 2) + 1}-${(i % 2) + 1}`,
    unit: Math.floor(i / 2),
    name: 'Ders ' + (i + 1),
    qs: [{ t: 'mc', q: 'Soru', a: 0 }, { t: 'num', q: 'Sayi', a: 5 }]
  }));

  const pq = Placement.buildPlacementQuiz(mockUnits, mockLessons);
  assert.equal(pq.length, 6);
  const ev = Placement.evaluatePlacement([true, true, true, true, false, false], mockUnits);
  assert.equal(ev.level.id, 'guc');

  const st = { done: {}, box: { '1-1-1': [0, 100] }, sr: { '1-1-1': { ef: 1.5, lapses: 3 } } };
  const unlockedCount = Placement.applyUnitUnlock(st, mockLessons, 5);
  assert.equal(unlockedCount, 10);

  const wMap = Weakness.analyzeUnits(mockUnits, mockLessons, st, 105);
  assert.equal(wMap.length, 12);
  const drill = Weakness.pickWeakDrill(mockUnits, mockLessons, st, 6, 105);
  assert.ok(drill.includes('1-1-1'), 'Zayıf soru antrenmana dahil edilmeli');
  console.log('ok  Hafta 2 (P1) tools, placement & weakness testleri');
}

// 3. Hafta 3 (P1/P2): interview-sim.js, scope-sim.js & index.html sözdizimi
{
  assert.equal(Interview.classifyQuestion({ q: 'Buck dönüştürücüde görev çevrimi nedir?' }), 'guc');
  assert.equal(Interview.classifyQuestion({ q: 'EMI ortak mod bobini ne işe yarar?' }), 'emi');
  assert.equal(Interview.classifyQuestion({ q: 'BLDC motor komutasyonu nasıl yapılır?' }), 'motor');
  assert.equal(Interview.classifyQuestion({ q: 'I²C hattında pull-up direnci neden gerekir?' }), 'sayisal');

  const units = [{ name: 'Temel' }, { name: 'Savunma Sanayi Mülakat' }];
  const lessons = [
    { id: '1-1', unit: 0, qs: [{ t: 'mc', q: 'Ohm', a: 0 }] },
    { id: '2-1', unit: 1, qs: [
      { t: 'mc', q: 'Buck dönüştürücü verimi?', o: ['A', 'B'], a: 0 },
      { t: 'mc', q: 'EMI bobini ne süzer?', o: ['A', 'B'], a: 1 }
    ] }
  ];
  const qs = Interview.getInterviewQuestions(units, lessons, 'tumu', 5, () => 0.1);
  assert.equal(qs.length, 2);
  const ses = Interview.createSession(qs, 300);
  assert.equal(ses.hintsDisabled, true);
  ses.recordAnswer(0, qs[0].a);
  ses.recordAnswer(1, 99);
  ses.finish();
  const rep = Interview.gradeSession(ses);
  assert.equal(rep.correct, 1);
  assert.equal(rep.total, 2);
  assert.equal(rep.scorePct, 50);
  assert.equal(rep.verdict, 'Tekrar Gerekli');

  const buck = Scope.calcBuck(12, 50, 100, 47, 1.0);
  assert.equal(buck.vout, 6);
  assert.equal(buck.mode, 'CCM');
  assert.ok(buck.points.length > 50);

  const rcS = Scope.calcRcStep(5, 10000, 1);
  assert.equal(rcS.tauMs, 10);
  assert.equal(rcS.fiveTauMs, 50);

  const op = Scope.calcOpAmpClip(2, 10, 12);
  assert.equal(op.clipped, true);
  assert.equal(op.voutPeak, 12);

  // index.html içindeki tüm inline <script> bloklarını sözdizimi açısından doğrula
  const html = fs.readFileSync('index.html', 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length >= 2, 'index.html inline scriptleri bulunmalı');
  for (const [, code] of scripts) {
    new vm.Script(code);
  }
  console.log('ok  Hafta 3 (P1/P2) interview-sim, scope-sim & index.html sözdizimi testleri');
}

console.log('v7 tüm yeni testler geçti!');
