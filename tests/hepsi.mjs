// Bütün testler tek komutla: tests/ içindeki her test dosyası paralel çalışır, sonunda özet ve düşenlerin çıktısı.
// Çalıştır: node tests/hepsi.mjs            (aynı anda en çok 6 test; HIZ=3 node tests/hepsi.mjs ile değiştirilir)
//           node tests/hepsi.mjs profil anonim   (yalnız adı geçenler)
// Bir test düşerse yeniden denenmez: ara sıra düşen test de hatadır, gizlenmez.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const dir = fileURLToPath(new URL('.', import.meta.url)), want = process.argv.slice(2);
const files = readdirSync(dir).filter(f => f.endsWith('.mjs') && !f.startsWith('_') && f !== 'hepsi.mjs' && (!want.length || want.includes(f.replace('.mjs', '')))).sort();
const N = Math.max(1, +process.env.HIZ || Math.min(6, os.cpus().length)), LIMIT = 15 * 60e3, t0 = Date.now();

function run(f) {
  return new Promise(res => {
    const ch = spawn(process.execPath, [dir + f], { cwd: dir + '..' }); let out = '';
    ch.stdout.on('data', d => out += d); ch.stderr.on('data', d => out += d);
    const kill = setTimeout(() => { out += `\nZAMAN AŞIMI (${LIMIT / 60e3} dk)`; ch.kill('SIGKILL'); }, LIMIT);
    ch.on('close', code => { clearTimeout(kill); const ok = code === 0 && !/^(HATA|BAŞARISIZ)/m.test(out); console.log(`${ok ? 'GEÇTİ ' : 'DÜŞTÜ '} ${f}`); res({ f, ok, out }); });
  });
}
const queue = [...files], results = [];
await Promise.all(Array.from({ length: N }, async () => { while (queue.length) results.push(await run(queue.shift())); }));
const bad = results.filter(r => !r.ok);
for (const r of bad) console.log(`\n── ${r.f} ──\n` + r.out.split('\n').filter(l => !/^ok\b/.test(l)).slice(-25).join('\n'));
console.log(`\n${results.length - bad.length}/${results.length} test dosyası geçti (${Math.round((Date.now() - t0) / 1000)} sn).` + (bad.length ? ' Düşenler: ' + bad.map(r => r.f).join(', ') : ' Hata yok.'));
process.exit(bad.length ? 1 : 0);
