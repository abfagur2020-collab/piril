// Ortak test düzeneği: uygulama karakter (profil) tamamlanmadan açılmaz. Eski testler karakterle ilgilenmez; bu modül
// içe aktarılınca her yeni tarayıcı bağlamında, kayıtta karakter yoksa hazır bir karakter eklenir.
// Yalnız uygulamanın kendi betiği okurken (document.currentScript dolu) eklenir: testlerin kendi başlangıç betikleri
// kaydı olduğu gibi görür ("yoksa yaz" kalıbı bozulmaz). Karakter akışını sınayan testler (profil.mjs) bunu içe aktarmaz.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
export const PROF = { ad: 'Test', lakap: 'Deneme', g: 'k', ten: 1, sac: 'uzun', sr: 1, kost: 'pdevre', aks: 'yok', at: 1 };
const hook = P => {
  const get = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) {
    const v = get.call(this, k);
    if (k !== 'piril-v1' || !document.currentScript) return v;
    let s; try { s = v === null ? {} : JSON.parse(v); } catch { return v; }
    if (!s || typeof s !== 'object' || s.prof?.ad) return v;
    return JSON.stringify({ ...s, prof: P });
  };
};
if (!chromium.__prof) {
  chromium.__prof = true;
  const launch = chromium.launch.bind(chromium);
  chromium.launch = async (...a) => {
    const b = await launch(...a), nc = b.newContext.bind(b);
    b.newContext = async (...o) => { const c = await nc(...o); await c.addInitScript(hook, PROF); return c; };
    return b;
  };
}
