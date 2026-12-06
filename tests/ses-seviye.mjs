// Ses seviyesi: her ses gerçek Web Audio ile çevrimdışı çizilir; tepe −10 dBFS'ten yüksek (duyulur) ve 0 dBFS'in altında (patlamaz) olmalı.
// Önceki sürümde sesler −19 dBFS'teydi ve hoparlörde duyulmuyordu. Hesap makinesi tuşları (tus, esit) bilerek daha kısık: −20…−9 dBFS. Çalıştır: node tests/ses-seviye.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href;
const b = await chromium.launch(), p = await b.newPage();
await p.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); localStorage.setItem('piril-hos', '1'); });
await p.goto(url);
const out = await p.evaluate(async () => { const r = {};
  for (const n of Object.keys(SND)) { actx = new OfflineAudioContext(1, 44100, 44100); snd(n); const d = (await actx.startRendering()).getChannelData(0); let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v)); r[n] = +(20 * Math.log10(pk)).toFixed(1); }
  return r; });
await b.close();
let fail = 0;
// Hesap makinesi tuş sesleri bilerek daha kısık: her basışta çaldığı için ders seslerinin altında kalmalı ama duyulmalı.
const RANGE = { tus: [-20, -9], esit: [-20, -8] };
for (const [n, db] of Object.entries(out)) { const [lo, hi] = RANGE[n] || [-10, 0], ok = db > lo && db < hi; if (!ok) fail++; console.log(`${ok ? 'ok  ' : 'HATA'} ${n}: ${db} dBFS`); }
console.log(fail ? `${fail} hata` : 'Hepsi geçti'); process.exit(fail ? 1 : 0);
