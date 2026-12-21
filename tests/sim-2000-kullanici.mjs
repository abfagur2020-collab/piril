#!/usr/bin/env node
/**
 * Akımlı (Pırıl) v2.4.4 — 2.000 Gerçekçi Kullanıcı Simülasyonu & Stres Testi
 * Kohort A: 1.000 Elektrik-Elektronik Mühendisliği (EEM) Öğrencisi (1.-4. sınıf + mülakat adayı)
 * Kohort B: 1.000 Düz Lisans / Temel Başlangıç Öğrencisi
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Gerçek tarayıcı sırasıyla circuits.js + units.js yükle
const browserCtx = {
  console, Math, Number, String, Array, Object, Boolean, RegExp, Date, JSON, parseInt, parseFloat, isNaN, isFinite
};
browserCtx.window = browserCtx;
browserCtx.globalThis = browserCtx;
vm.createContext(browserCtx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/circuits.js'), 'utf8'), browserCtx, { filename: 'js/circuits.js' });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/units.js'), 'utf8'), browserCtx, { filename: 'js/units.js' });

const UNITS = browserCtx.UNITS;
if (!Array.isArray(UNITS) || UNITS.length === 0) throw new Error('UNITS yüklenemedi!');

const SR = require(path.join(ROOT, 'js/spaced-rep.js'));
const Placement = require(path.join(ROOT, 'js/placement.js'));
const Weakness = require(path.join(ROOT, 'js/weakness.js'));
const Tools = require(path.join(ROOT, 'js/tools.js'));
const CV = require(path.join(ROOT, 'js/cv-interview.js'));
const Video = require(path.join(ROOT, 'js/interview-video.js'));

// Gerçek 6 ana mülakat sorusu (guc_03, guc_02, guc_01, motor_02, motor_01, savunma_01)
const byId = id => ['guc', 'motor', 'savunma'].flatMap(t => Video.getTrackQuestions(t, 'tr')).find(q => q.id === id);
const TOPIC_QS = [
  byId('guc_03'),     // 0: Gate direnci Rg / EMI / anahtarlama kaybı / dv/dt
  byId('guc_02'),     // 1: Bootstrap / high-side / %100 duty / UVLO
  byId('guc_01'),     // 2: Buck CCM / DCM / hafif yük / bobin akımı
  byId('motor_02'),   // 3: Back-EMF / düşük hız / rampa / açık çevrim
  byId('motor_01'),   // 4: BLDC trapez vs FOC / tork dalgalanması / verim
  byId('savunma_01')  // 5: Derating / MTBF / güvenilirlik / sıcaklık / stres
].filter(Boolean);

// Gerçekçi Türkçe konuşma dili & teknik cevap havuzu (6 konuya birebir hizalı)
const SPOKEN_RESPONSES = {
  eemStrong: [
    'Gate direncini artirirsak mosfet daha yavas acilir, bu yuzden dv/dt ve emi gurultusu azalir ama anahtarlama kaybi artar ve isinma olur.',
    'Bootstrap kapasitoru yalnizca alt mosfet iletime gectiginde sarj olur, cunku sw dugumu topraga iner; yuzde yuz duty durumunda dolmaz ve uvlo korumasi ust mosfeti kapatir.',
    'Buck donusturucude yuk cok hafiflediginde bobin akimi sifira iner ve devre ccm modundan dcm moduna gecer, bu yuzden kontrol dongusu tepkisi degisir.',
    'Back-emf motor hiziyla orantili oldugu icin dururken ve dusuk hizda sifir gecis okunamaz, bu yuzden once acik cevrim rampa ile hizlandirip sonra kapali cevrim okumasina geceriz.',
    'Trapez suruste tork dalgalanmasi ve gurultu fazladir, oysa foc algoritmasinda clarke ve park donusumleriyle akim sinus seklinde kontrol edilir ve verim artar.',
    'Savunma sanayinde derating uygulanir cunku bilesenleri gerilim ve sicaklik sinirinin altinda calistirarak stresi azaltir ve guvenilirlik ile mtbf omrunu artiririz.'
  ],
  eemColloquial: [
    'Direnc buyurse mosfet yavas acilir, parazit ve gurultu azalir ama gecis uzadigi icin daha cok isinir ve verim duser.',
    'Ust mosfetin kapasitoru alt mosfet acilmadan dolmaz, surekli acik kalirsa voltaj duser ve koruma kapatir.',
    'Dusurucu devrede yuk azalinca bobin akimi sifira dusuyor ve sureksiz moda geciyor, kontrol zorlasiyor.',
    'Motor dururken ters gerilim uretmez, hizlandikca ortaya cikar o yuzden basta acik cevrimle hizlandirip sonra okuruz.',
    'Sinus seklinde puruzsuz ve sessiz surdugu icin tork dalgalanmasi azalir, motor daha verimli calisir.',
    'Parcalari tam kapasite kullanmadan guvenlik marji birakarak calistiririz ki sicaklik ve gerilim stresi azalsin, omru uzun olsun.'
  ],
  partial: [
    'Bence gurultu biraz azalir ama tam detayini hatirlamiyorum.',
    'Kapasitor sarj olmuyor gibi bir durum vardi.',
    'Hafif yukte bobin akimi sifira dusuyordu sanki.',
    'Motor dururken hiz dusuk oldugu icin olculemiyor.',
    'Vektor kontrolu daha sessiz ve puruzsuz calistiriyor.',
    'Dayaniklilik ve omur icin guvenlik marji birakilir.'
  ],
  irrelevant: [
    'Emin degilim, bu konuyu henuz gormedim.',
    'Kablo kalinligi ile alakali olabilir diye dusunuyorum.',
    'Pil bitince cihaz kapanir herhalde.',
    ''
  ]
};

const CV_SAMPLES_EEM = [
  'STM32F407 ile 3 fazli BLDC motor surucu ve FOC algoritmasi gelistirdim. KiCad uzerinde 4 katmanli PCB tasarladim. Buck donusturucu ve MOSFET gate driver devresi kurdum.',
  'Altium Designer ile 24V-5V Buck ve Flyback SMPS tasarimi. BMS kartinda CAN Bus haberlesmesi, I2C sensor okuma, Op-Amp akim olcumu ve EMI/EMC filtreleme yaptim.',
  'FreeRTOS ve STM32 kullanarak PID kontrollu robot kol. FPGA uzerinde VHDL ile PWM ureteci, MATLAB Simulink modelleme ve osiloskop ile dogrulama.',
  'H-koprusu inverter ve bootstrap gate driver tasarimi, LDO regulator secimi, UART RS-485 haberlesme ve PCB uretimi.'
];

const CV_SAMPLES_NON_EE = [
  'Isletme 3. sinif ogrencisiyim. Excel, PowerPoint ve pazarlama analizi uzerine projeler yaptim.',
  'Makine muhendisligi ogrencisiyim. SolidWorks, AutoCAD ve temel Arduino projeleri gelistirdim.',
  'Bilgisayar ogretmenligi ogrencisiyim. Python ve web tasarimi biliyorum, elektrige yeni basliyorum.'
];

function simulateCohort(name, count, isEEM, seed) {
  const rng = makeRng(seed);
  const stats = {
    name,
    users: count,
    placementCompleted: 0,
    placementLevels: {},
    avgPlacementScore: 0,
    totalAnswers: 0,
    correctAnswers: 0,
    unitErrors: {},
    qtypeStats: {},
    dropOffByUnit: {},
    completedFirstUnit: 0,
    reachedUnit5: 0,
    sm2QueueSizes: [],
    maxDocBytes: 0,
    over200KB: 0,
    streakAvg: 0,
    toolsTried: 0,
    toolsEdgeErrors: 0,
    voiceAttempts: 0,
    voiceScores: [],
    voicePass55: 0,
    voiceByTier: { strong: [], colloquial: [], partial: [], irrelevant: [] },
    cvTested: 0,
    cvSkillsDetectedAvg: 0,
    cvFallbackCount: 0,
    weaknessDrillsRun: 0,
    crashes: 0
  };

  for (let u = 0; u < count; u++) {
    try {
      const year = isEEM ? (1 + Math.floor(rng() * 4)) : 0;
      const baseSkill = isEEM
        ? clamp(0.45 + year * 0.12 + (rng() - 0.5) * 0.16, 0.32, 0.96)
        : clamp(0.24 + (rng() - 0.5) * 0.20, 0.10, 0.54);

      // 1) Seviye Tespit (Placement)
      const goal = isEEM
        ? pick(rng, ['guc', 'motor', 'devre', 'temel'])
        : pick(rng, ['temel', 'temel', 'devre']);
      const quiz = Placement.buildDetailedQuiz(goal);
      const ans = quiz.map(q => {
        const optsLen = Array.isArray(q.o) ? q.o.length : 4;
        const domainBonus = (q.domain === 'Temel & Devre') ? 0.12 : (isEEM ? 0.05 : -0.15);
        const pCorrect = clamp(baseSkill + domainBonus, 0.08, 0.96);
        return rng() < pCorrect ? q.a : ((q.a + 1) % optsLen);
      });
      const plRes = Placement.evaluateDetailed(quiz, ans, goal);
      stats.placementCompleted++;
      const plPct = typeof plRes.scorePct === 'number' ? plRes.scorePct : 0;
      stats.avgPlacementScore += plPct;
      const lvlKey = plRes.level ? plRes.level.id : 'unknown';
      stats.placementLevels[lvlKey] = (stats.placementLevels[lvlKey] || 0) + 1;

      // 2) Ders Akışı & Sorular + SM-2 + Streak + Firestore Boyut Kontrolü
      const done = {};
      const srMap = {};
      const hist = {};
      let streak = 0;
      let consecutiveWrong = 0;
      let droppedAtUnit = null;
      const maxLessonsToTry = isEEM ? (8 + Math.floor(rng() * 16)) : (3 + Math.floor(rng() * 10));
      let lessonsDone = 0;

      for (let ui = 0; ui < UNITS.length && lessonsDone < maxLessonsToTry; ui++) {
        const unit = UNITS[ui];
        const unitLabel = `Ü${ui + 1}: ${unit.name}`;
        const lessons = unit.lessons || [];
        const unitDifficulty = ui * 0.03;
        for (let li = 0; li < lessons.length; li++) {
          if (lessonsDone >= maxLessonsToTry) break;
          const lesson = lessons[li];
          const qs = lesson.qs || [];
          let lessonCorrect = 0;
          for (let qi = 0; qi < qs.length; qi++) {
            const q = qs[qi];
            const qtype = q.t || 'mc';
            if (!stats.qtypeStats[qtype]) stats.qtypeStats[qtype] = { total: 0, correct: 0 };
            const typePenalty = (!isEEM && (qtype === 'num' || qtype === 'sira' || qtype === 'devre')) ? 0.14 : 0;
            const pOk = clamp(baseSkill - unitDifficulty - typePenalty, 0.10, 0.96);
            const ok = rng() < pOk;
            stats.totalAnswers++;
            stats.qtypeStats[qtype].total++;
            if (ok) {
              stats.correctAnswers++;
              stats.qtypeStats[qtype].correct++;
              lessonCorrect++;
              consecutiveWrong = 0;
            } else {
              stats.unitErrors[unitLabel] = (stats.unitErrors[unitLabel] || 0) + 1;
              consecutiveWrong++;
            }
            const qid = `u${ui}l${li}#${qi}`;
            const quality = SR.qualityFromAttempt(ok, ok ? 4500 : 12000, false);
            srMap[qid] = SR.updateSM2(srMap[qid], quality, 20400 + lessonsDone);
            hist[qid] = { c: (hist[qid]?.c || 0) + (ok ? 1 : 0), w: (hist[qid]?.w || 0) + (ok ? 0 : 1) };

            const patience = isEEM ? 7 : 5;
            if (consecutiveWrong >= patience) {
              droppedAtUnit = unitLabel;
              break;
            }
          }
          if (droppedAtUnit) break;
          done[`u${ui}l${li}`] = { s: lessonCorrect, t: qs.length };
          lessonsDone++;
          streak = Math.min(30, streak + (rng() < 0.72 ? 1 : 0));
        }
        if (droppedAtUnit) break;
      }

      if (droppedAtUnit) stats.dropOffByUnit[droppedAtUnit] = (stats.dropOffByUnit[droppedAtUnit] || 0) + 1;
      if (lessonsDone >= (UNITS[0].lessons || []).length) stats.completedFirstUnit++;
      if (lessonsDone >= 12) stats.reachedUnit5++;
      stats.streakAvg += streak;

      const due = SR.prioritizeDue(srMap, 20420);
      stats.sm2QueueSizes.push(due.length);
      const fakeDoc = JSON.stringify({ done, sr: srMap, hist, xp: lessonsDone * 40, streak, pl: lvlKey });
      const docBytes = Buffer.byteLength(fakeDoc, 'utf8');
      if (docBytes > stats.maxDocBytes) stats.maxDocBytes = docBytes;
      if (docBytes >= 200000) stats.over200KB++;

      // 3) Zayıf Nokta Analizi
      if (rng() < (isEEM ? 0.55 : 0.30)) {
        const wa = Weakness.analyzeUnits(UNITS, done, srMap, 20420);
        if (Array.isArray(wa)) stats.weaknessDrillsRun++;
      }

      // 4) Cep Araçları (Tools)
      if (rng() < (isEEM ? 0.72 : 0.28)) {
        stats.toolsTried++;
        const led = Tools.calcLedResistor(12, 2.0, 20);
        const div = Tools.calcVoltageDivider(12, 5.0, 10000);
        const rc = Tools.calcRC(1000, 100e-9);
        const smd = Tools.decodeSMD('472');
        const col = Tools.decodeColorBands(['brown', 'black', 'red', 'gold']);
        if (!led?.ok || !div?.ok || !rc?.ok || !smd?.ok || !col?.ok) {
          stats.toolsEdgeErrors++;
        }
      }

      // 5) Görüntülü Sesli Mülakat & Nazik Puanlama Testi
      if (rng() < (isEEM ? 0.75 : 0.25) && TOPIC_QS.length > 0) {
        const tIdx = Math.floor(rng() * TOPIC_QS.length);
        const chosenQ = TOPIC_QS[tIdx];
        let tier, ansText;
        if (isEEM) {
          const r = rng();
          if (year >= 3 && r < 0.42) { tier = 'strong'; ansText = SPOKEN_RESPONSES.eemStrong[tIdx]; }
          else if (r < 0.80) { tier = 'colloquial'; ansText = SPOKEN_RESPONSES.eemColloquial[tIdx]; }
          else if (r < 0.94) { tier = 'partial'; ansText = SPOKEN_RESPONSES.partial[tIdx]; }
          else { tier = 'irrelevant'; ansText = pick(rng, SPOKEN_RESPONSES.irrelevant); }
        } else {
          const r = rng();
          if (r < 0.15) { tier = 'colloquial'; ansText = SPOKEN_RESPONSES.eemColloquial[tIdx]; }
          else if (r < 0.45) { tier = 'partial'; ansText = SPOKEN_RESPONSES.partial[tIdx]; }
          else { tier = 'irrelevant'; ansText = pick(rng, SPOKEN_RESPONSES.irrelevant); }
        }
        const ev = CV.evaluateTextAnswer(chosenQ, ansText);
        stats.voiceAttempts++;
        stats.voiceScores.push(ev.score);
        stats.voiceByTier[tier].push(ev.score);
        if (ev.score >= 55) stats.voicePass55++;
      }

      // 6) CV Mülakat Analizi
      if (rng() < (isEEM ? 0.50 : 0.15)) {
        stats.cvTested++;
        const cvTxt = isEEM ? pick(rng, CV_SAMPLES_EEM) : pick(rng, CV_SAMPLES_NON_EE);
        const res = CV.buildCVQuestions(cvTxt, 6);
        stats.cvSkillsDetectedAvg += res.analysis.skills.length;
        if (res.analysis.skills.length === 0) stats.cvFallbackCount++;
      }
    } catch (err) {
      stats.crashes++;
      if (stats.crashes <= 3) console.error(`[${name}] Kullanıcı #${u} hatası:`, err.message);
    }
  }

  stats.avgPlacementScore = +(stats.avgPlacementScore / Math.max(1, stats.placementCompleted)).toFixed(1);
  stats.accuracyPct = +((stats.correctAnswers / Math.max(1, stats.totalAnswers)) * 100).toFixed(1);
  stats.streakAvg = +(stats.streakAvg / count).toFixed(1);
  stats.avgSm2Due = +(stats.sm2QueueSizes.reduce((a, b) => a + b, 0) / Math.max(1, stats.sm2QueueSizes.length)).toFixed(1);
  stats.voiceAvg = stats.voiceScores.length ? +(stats.voiceScores.reduce((a, b) => a + b, 0) / stats.voiceScores.length).toFixed(1) : 0;
  stats.voicePassPct = stats.voiceAttempts ? +((stats.voicePass55 / stats.voiceAttempts) * 100).toFixed(1) : 0;
  stats.cvSkillsDetectedAvg = stats.cvTested ? +(stats.cvSkillsDetectedAvg / stats.cvTested).toFixed(2) : 0;

  return stats;
}

function auditUX() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  return [
    { name: 'Dokunma gecikmesi yok (touch-action:manipulation)', ok: /button,input\{[^}]*touch-action:manipulation/.test(html) },
    { name: 'Soru şıkları hızlı tepki (.opt <= 90ms, tap-highlight yok)', ok: /\.opt\{[^}]*-webkit-tap-highlight-color:transparent[^}]*transition:transform \.09s/.test(html) },
    { name: 'Cam buton basış hızı 100ms', ok: /\.ak-btn:not\(:disabled\)\.is-pressed\{[^}]*transition:transform 100ms var\(--e-out\)/.test(html) },
    { name: 'Glass alt bar boşluğu >= 112px', ok: /padding-bottom:calc\(env\(safe-area-inset-bottom,0px\) \+ 112px\)/.test(html) },
    { name: 'Yatay sekme kilidi (|dx|>14 ve |dx|>|dy|*1.45)', ok: /Math\.abs\(dx\) > 14 && Math\.abs\(dx\) > Math\.abs\(dy\) \* 1\.45/.test(html) },
    { name: 'Nazik sesli geçiş eşiği (>=55) & sesli geri bildirim (>=70 / >=45)', ok: /ev\.score >= 55/.test(html) && /fbScore >= 70 \? 'fb_good' : \(fbScore >= 45/.test(html) },
    { name: 'TR_SYNONYMS 40+ teknik terim', ok: Object.keys(CV.TR_SYNONYMS || {}).length >= 40 }
  ];
}

const t0 = Date.now();
const cohortA = simulateCohort('Kohort A — 1.000 EEM Öğrencisi', 1000, true, 20260401);
const cohortB = simulateCohort('Kohort B — 1.000 Düz Lisans Öğrencisi', 1000, false, 20260402);
const uxChecks = auditUX();
const elapsed = Date.now() - t0;

const avg = arr => arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : 0;
const topEntries = (obj, n = 3) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n);

console.log('===================================================================');
console.log(`AKIMLI v2.4.4 — 2.000 KULLANICI SİMÜLASYON RAPORU (${elapsed} ms)`);
console.log('===================================================================');
for (const c of [cohortA, cohortB]) {
  console.log(`\n[${c.name}]`);
  console.log(`  Çökme / Exception       : ${c.crashes}`);
  console.log(`  Seviye Tespit Ort.      : %${c.avgPlacementScore} | Dağılım: ${JSON.stringify(c.placementLevels)}`);
  console.log(`  Toplam Soru / Doğruluk  : ${c.totalAnswers} soru | %${c.accuracyPct} doğru`);
  console.log(`  Soru Tipi Doğrulukları  : ${Object.entries(c.qtypeStats).map(([k, v]) => `${k}:%${((v.correct/v.total)*100).toFixed(1)}`).join(' | ')}`);
  console.log(`  1. Ünite Bitirme        : %${(c.completedFirstUnit / 10).toFixed(1)} (${c.completedFirstUnit}/1000)`);
  console.log(`  En Çok Zorlanılan Ünite : ${topEntries(c.unitErrors).map(([k, v]) => `${k}(${v} hata)`).join(', ')}`);
  console.log(`  Terk (Drop-off) Noktası : ${topEntries(c.dropOffByUnit).map(([k, v]) => `${k}(${v} kişi)`).join(', ') || 'Yok'}`);
  console.log(`  SM-2 Ort. Tekrar Kuyruğu: ${c.avgSm2Due} kart | Max Firestore Kaydı: ${c.maxDocBytes} B (200KB aşım: ${c.over200KB})`);
  console.log(`  Cep Araçları Kullanımı  : ${c.toolsTried}/1000 | Hesap Hatası: ${c.toolsEdgeErrors}`);
  console.log(`  CV Analizi              : ${c.cvTested} kişi | Ort. Yakalanan Beceri: ${c.cvSkillsDetectedAvg} | Fallback: ${c.cvFallbackCount}`);
  console.log(`  Sesli Mülakat (${c.voiceAttempts} kişi): Ort. %${c.voiceAvg} | Başarı (>=55): %${c.voicePassPct}`);
  console.log(`    • Teknik+Neden-Sonuç  : %${avg(c.voiceByTier.strong)} (n=${c.voiceByTier.strong.length})`);
  console.log(`    • Günlük Konuşma Dili : %${avg(c.voiceByTier.colloquial)} (n=${c.voiceByTier.colloquial.length})`);
  console.log(`    • 1 Kavram (Kısmi)    : %${avg(c.voiceByTier.partial)} (n=${c.voiceByTier.partial.length})`);
  console.log(`    • Alakasız / Boş      : %${avg(c.voiceByTier.irrelevant)} (n=${c.voiceByTier.irrelevant.length})`);
}

console.log('\n[UX / Dokunma / Kaydırma / Sesli Puanlama Kontrolleri]');
let uxFail = 0;
for (const ck of uxChecks) {
  console.log(`  ${ck.ok ? 'OK  ' : 'FAIL'} ${ck.name}`);
  if (!ck.ok) uxFail++;
}

if (cohortA.crashes > 0 || cohortB.crashes > 0 || cohortA.over200KB > 0 || cohortB.over200KB > 0 || cohortA.toolsEdgeErrors > 0 || cohortB.toolsEdgeErrors > 0 || uxFail > 0) {
  process.exit(1);
}
console.log('\n2.000 kullanıcı simülasyonu ve UX denetimi sıfır çökme ile tamamlandı!');
