// Firebase kurulumu: firestore.rules'u yayınlar ve Anonymous (kimliksiz) girişi açar. Elle konsola girmek gerekmez.
// GitHub Actions çalıştırır (.github/workflows/kurulum.yml): firestore.rules ya da bu dosya main'e her geldiğinde.
// Yetki: FIREBASE_SA (Firebase Admin SDK hizmet hesabı). Rolü roles/firebase.sdkAdminServiceAgent; içinde
// firebaserules.rulesets.create, firebaserules.releases.update ve firebaseauth.configs.update var
// (https://cloud.google.com/iam/docs/roles-permissions/firebase). İkisi de tekrar çalıştırılınca aynı sonucu verir.
import fs from 'node:fs';

// P: proje kimliği, token: erişim belirteci, rules: kural metni, f: fetch. Dönüş: hata sayısı.
export async function kur({ P, token, rules, f = fetch, log = console.log }) {
async function api(method, url, body) {
  const r = await f(url, { method, headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${url.split('?')[0]} → ${r.status} ${j.error?.message || ''}`);
  return j;
}
let bad = 0;
const step = async (ad, fn) => { try { log(`::notice::${ad}: ${await fn()}`); } catch (e) { bad++; log(`::error::${ad}: ${e.message}`); } };

// 1. Anonim giriş (Authentication → Sign-in method → Anonymous). Identity Toolkit yönetim API'si.
await step('Anonim giriş', async () => {
  const cfg = `https://identitytoolkit.googleapis.com/admin/v2/projects/${P}/config`;
  if ((await api('GET', cfg)).signIn?.anonymous?.enabled) return 'zaten açık';
  await api('PATCH', cfg + '?updateMask=signIn.anonymous.enabled', { signIn: { anonymous: { enabled: true } } });
  if (!(await api('GET', cfg)).signIn?.anonymous?.enabled) throw new Error('açıldı denildi ama kapalı görünüyor');
  return 'açıldı';
});

// 2. Firestore kuralları: yeni kural seti oluşturulur (sözdizimi burada denetlenir), cloud.firestore yayını ona çevrilir.
await step('Firestore kuralları', async () => {
  const base = `https://firebaserules.googleapis.com/v1/projects/${P}`, rel = `projects/${P}/releases/cloud.firestore`;
  const cur = await api('GET', `${base}/releases/cloud.firestore`).catch(() => null);
  if (cur?.rulesetName) {
    const old = await api('GET', `https://firebaserules.googleapis.com/v1/${cur.rulesetName}`);
    if (old.source?.files?.[0]?.content === rules) return 'zaten güncel';
  }
  const rs = await api('POST', `${base}/rulesets`, { source: { files: [{ name: 'firestore.rules', content: rules }] } });
  await api('PATCH', `${base}/releases/cloud.firestore`, { release: { name: rel, rulesetName: rs.name } });
  const now = await api('GET', `${base}/releases/cloud.firestore`);
  if (now.rulesetName !== rs.name) throw new Error('yayın yeni kural setini göstermiyor');
  return 'yayınlandı (' + rs.name.split('/').pop() + ')';
});
return bad;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sa = JSON.parse(process.env.FIREBASE_SA || 'null');
  if (!sa?.project_id) { console.log('::error::FIREBASE_SA gizli değeri yok ya da bozuk'); process.exit(1); }
  const { default: admin } = await import('firebase-admin');
  const { access_token } = await admin.credential.cert(sa).getAccessToken();
  const rules = fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  process.exit(await kur({ P: sa.project_id, token: access_token, rules }) ? 1 : 0);
}
