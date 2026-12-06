// Ortak test düzeneği: uygulama karakter (profil) tamamlanmadan açılmaz. Eski testler karakterle ilgilenmez; bu modül
// içe aktarılınca her yeni tarayıcı bağlamında, kayıtta karakter yoksa hazır bir karakter eklenir ve tanıtım görülmüş sayılır.
// Yalnız uygulamanın kendi betiği okurken (document.currentScript dolu) eklenir: testlerin kendi başlangıç betikleri
// kaydı olduğu gibi görür ("yoksa yaz" kalıbı bozulmaz).
// Belge başında localStorage'a YAZILMAZ: Chromium'da başlangıç betiğinin erken erişimi, hemen önceki sayfanın yazdıklarını
// yeniden yüklemede ara sıra kaybettiriyordu (bulut.mjs). Yalnız okuma sonucu değiştirilir. Karakter akışını sınayan testler (profil.mjs) bunu içe aktarmaz.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
export const PROF = { ad: 'Test', lakap: 'Deneme', g: 'k', ten: 1, sac: 'uzun', sr: 1, kost: 'pdevre', aks: 'yok', at: 1 };
const hook = P => {
  const get = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) {
    const v = get.call(this, k);
    if (k === 'piril-tanit') return v ?? '1'; // tanıtım görülmüş sayılır (tanıtım profil.mjs'de sınanır)
    if (k !== 'piril-v1' || !document.currentScript) return v;
    let s; try { s = v === null ? {} : JSON.parse(v); } catch { return v; }
    if (!s || typeof s !== 'object' || s.prof?.ad) return v;
    return JSON.stringify({ ...s, prof: P });
  };
};
const FAKE = {
  app: 'export const initializeApp = c => ({ c });',
  auth: `export const getAuth = () => ({ currentUser: null }); export function onAuthStateChanged(a, cb) { setTimeout(() => cb(null)); }
    export class GoogleAuthProvider { static credential(t) { return t; } }
    export async function signInAnonymously() { const e = new Error('x'); e.code = 'auth/admin-restricted-operation'; throw e; }
    export async function signInWithCredential() { throw new Error('x'); } export async function linkWithCredential() { throw new Error('x'); }
    export async function signOut() {} export async function deleteUser() {} export async function reauthenticateWithPopup() {}`,
  firestore: 'export const getFirestore = () => ({}); export const doc = (d, c, id) => c + "/" + id; export async function getDoc() { return { exists: () => false }; } export async function setDoc() {} export async function deleteDoc() {}'
};
if (!chromium.__prof) {
  chromium.__prof = true;
  const launch = chromium.launch.bind(chromium);
  chromium.launch = async (...a) => {
    const b = await launch(...a), nc = b.newContext.bind(b);
    b.newContext = async (...o) => {
      const c = await nc(...o); await c.addInitScript(hook, PROF);
      // Uygulama açılışta anonim girişe çalışır: testler gerçek Firebase'e gitmesin. Sahte Firebase: kimse girişli değil,
      // anonim giriş kapalı (konsolda Anonymous kapalıymış gibi). Kendi sahtesini kuran test (bulut.mjs) sonra kurduğu için onunki geçerli.
      await c.route('https://www.gstatic.com/firebasejs/**', r => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: FAKE[/firebase-(\w+)\.js/.exec(r.request().url())[1]] || '' }));
      return c;
    };
    return b;
  };
}
