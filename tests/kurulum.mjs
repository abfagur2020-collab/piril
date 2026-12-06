// Firebase kurulum betiği (.github/kurulum/kur.mjs): sahte Google API'leriyle. Çalıştır: node tests/kurulum.mjs
import fs from 'node:fs';
import { kur } from '../.github/kurulum/kur.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; };
const rules = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

function google({ anon = false, cur = 'eski kural', deny = '' } = {}) {
  const st = { anon, sets: { 'projects/p/rulesets/r0': cur }, rel: 'projects/p/rulesets/r0', calls: [], n: 0 };
  const res = (status, j) => ({ ok: status < 300, status, json: async () => j });
  st.f = async (url, o) => {
    const u = new URL(url), m = o.method, b = o.body && JSON.parse(o.body); st.calls.push(m + ' ' + u.pathname);
    if (o.headers.authorization !== 'Bearer tok') return res(401, { error: { message: 'kimlik yok' } });
    if (deny && u.host.startsWith(deny)) return res(403, { error: { message: 'The caller does not have permission' } });
    if (u.host === 'identitytoolkit.googleapis.com' && u.pathname === '/admin/v2/projects/p/config') {
      if (m === 'GET') return res(200, { signIn: { anonymous: { enabled: st.anon } } });
      if (m === 'PATCH' && u.searchParams.get('updateMask') === 'signIn.anonymous.enabled') { st.anon = b.signIn.anonymous.enabled; return res(200, {}); }
    }
    if (u.host === 'firebaserules.googleapis.com') {
      if (m === 'GET' && u.pathname === '/v1/projects/p/releases/cloud.firestore') return res(200, { name: 'projects/p/releases/cloud.firestore', rulesetName: st.rel });
      if (m === 'GET' && st.sets[u.pathname.slice(4)] !== undefined) return res(200, { source: { files: [{ name: 'firestore.rules', content: st.sets[u.pathname.slice(4)] }] } });
      if (m === 'POST' && u.pathname === '/v1/projects/p/rulesets') {
        const c = b.source.files[0].content; if (!/service cloud\.firestore/.test(c)) return res(400, { error: { message: 'Syntax error' } });
        const name = 'projects/p/rulesets/r' + ++st.n; st.sets[name] = c; return res(200, { name });
      }
      if (m === 'PATCH' && u.pathname === '/v1/projects/p/releases/cloud.firestore' && b.release.name === 'projects/p/releases/cloud.firestore') { st.rel = b.release.rulesetName; return res(200, b.release); }
    }
    return res(404, { error: { message: 'yok: ' + m + ' ' + url } });
  };
  return st;
}
const run = async (g, o = {}) => { const out = []; const bad = await kur({ P: 'p', token: 'tok', rules, f: g.f, log: s => out.push(s), ...o }); return [bad, out.join('\n')]; };

{ const g = google(); const [bad, out] = await run(g);
  ok(bad === 0 && g.anon === true, 'anonim giriş açılır: ' + out.split('\n')[0]);
  ok(g.sets[g.rel] === rules && /yayınlandı/.test(out), 'kurallar yeni set olarak yayınlanır, yayın ona döner');
  const [bad2, out2] = await run(g);
  ok(bad2 === 0 && /zaten açık/.test(out2) && /zaten güncel/.test(out2) && !g.calls.slice(-4).some(c => /^(POST|PATCH)/.test(c)), 'ikinci çalıştırma hiçbir şey değiştirmez'); }
{ const g = google({ anon: true, cur: rules }); const [bad, out] = await run(g);
  ok(bad === 0 && !g.calls.some(c => /^(POST|PATCH)/.test(c)), 'zaten kurulu projede yazım yok: ' + out.replace(/\n/g, ' | ')); }
{ const g = google({ deny: 'identitytoolkit' }); const [bad, out] = await run(g);
  ok(bad === 1 && /::error::Anonim giriş: .*403/.test(out) && g.sets[g.rel] === rules, 'yetki yoksa hata görünür, kurallar yine yayınlanır'); }
{ const g = google(); const [bad, out] = await run(g, { rules: 'bozuk' });
  ok(bad === 1 && /::error::Firestore kuralları: .*400 Syntax/.test(out) && g.rel === 'projects/p/rulesets/r0', 'bozuk kural yayınlanmaz, eskisi kalır'); }
{ const g = google(); const [bad, out] = await run(g, { token: 'yanlis' });
  ok(bad === 2 && (out.match(/::error::/g) || []).length === 2, 'geçersiz belirteçte iki adım da hata verir'); }
{ const wf = fs.readFileSync(new URL('../.github/workflows/kurulum.yml', import.meta.url), 'utf8');
  ok(/branches: \[main\]/.test(wf) && /firestore\.rules/.test(wf) && /FIREBASE_SA: \$\{\{ secrets\.FIREBASE_SA \}\}/.test(wf) && /contents: read/.test(wf), 'iş akışı: main, kural değişince, FIREBASE_SA, salt okuma'); }
console.log(fail ? fail + ' hata' : 'Hepsi geçti'); process.exit(fail ? 1 : 0);
