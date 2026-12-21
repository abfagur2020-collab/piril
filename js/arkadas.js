/* Arkadaşlar: davet, dürtme, haftalık sıralama, ortak seri.
   Üstte saf hesaplar (node testi: tests/arkadas.mjs), altta Firestore ve ekran. Uygulamaya kur(c) ile bağlanır; index.html yalnız kancaları çağırır.
   Belgeler (firestore.rules): pub/{uid}, davet/{kod}, dost/{cift}, durt/{gönderen}_{alıcı}. Serbest metin yok: dürtme, MESAJ listesinden numaradır. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilArkadas = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';

  /* ---------- Saf hesaplar ---------- */
  const HARF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 harf: rastgele baytın alt 5 biti eşit dağılır (artan kalmaz)
  const EN_COK = 20, DAVET_MS = 30 * 864e5, MASKE_N = 30, ARALIK = 60e3, BEKLE = 12e3;
  // Sıra değişmez: Firestore'da numara durur, bildirimi yazan sunucu da aynı listeyi kullanır.
  const MESAJ = Object.freeze(['Hadi bugünü de yap!', 'Seni bekliyorum, tek ders yeter.', 'Serini bozma, 3 dakikan var mı?', 'Bu hafta beni geçebilir misin?', 'Devreyi birlikte tamamlayalım!']);
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const sinir = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? Math.trunc(v) : lo));
  // Başkasının yazdığı ad: denetim, yön değiştirme ve görünmez karakterler ile < > atılır; ekrana ayrıca esc ile basılır.
  const temiz = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n).replace(/[\ud800-\udbff]$/, '') : '';
  const trGun = ms => Math.floor((ms + 10800000) / 86400000);
  const haftaNo = d => Math.floor((d + 3) / 7);
  const cift = (a, b) => a < b ? `${a}_${b}` : `${b}_${a}`;
  const kodUret = () => [...root.crypto.getRandomValues(new Uint8Array(10))].map(b => HARF[b & 31]).join('');
  const kodMu = k => typeof k === 'string' && /^[A-HJ-NP-Z2-9]{10}$/.test(k);
  // Elle yazılan kod ya da yapıştırılan bağlantı; geçersizse boş metin.
  const kodCoz = v => { const k = String(v ?? '').replace(/^.*#davet=/, '').replace(/[\s-]/g, '').toUpperCase(); return kodMu(k) ? k : ''; };

  // Arkadaşların göreceği özet. mask: bit0 = gun (son etkin gün), bit1 = bir önceki gün… Toplama ile kurulur, << işareti çevirmesin.
  function pub(S, bugun) {
    const ak = [...new Set(S.ak || [])], gun = Math.max(0, ...ak), h = haftaNo(bugun);
    let mask = 0;
    for (const d of ak) if (int(gun - d, 0, MASKE_N - 1)) mask += 2 ** (gun - d);
    return { ad: temiz(S.prof?.ad, 20) || 'Arkadaş', lakap: temiz(S.prof?.lakap, 16), seri: sinir(S.streak, 0, 5000), gun, mask, hafta: h, hx: S.hf?.[0] === h ? sinir(S.hf[1], 0, 20000) : 0 };
  }
  function pubOku(d, bugun) {
    if (!d || typeof d !== 'object') return null;
    const g = int(d.gun, 0, bugun + 1), m = g && int(d.mask, 1, 2 ** MASKE_N - 1); // saati bir gün ileride olan arkadaş sayılır, daha ilerisi uydurmadır
    return { ad: temiz(d.ad, 20) || 'Arkadaş', lakap: temiz(d.lakap, 16), seri: int(d.seri, 0, 5000) ? d.seri : 0, gun: m ? d.gun : -1, mask: m ? d.mask : 0,
      hafta: int(d.hafta, 0, haftaNo(bugun + 1)) ? d.hafta : -1, hx: int(d.hx, 0, 20000) ? d.hx : 0 };
  }
  const etkin = (f, d) => int(f.gun - d, 0, MASKE_N - 1) && (f.mask >>> (f.gun - d)) % 2 === 1;
  const yapti = (f, bugun) => f.gun >= bugun;
  const canliSeri = (f, bugun) => f.gun >= 0 && bugun - f.gun <= 2 ? f.seri : 0; // dün ya da en çok bir kaçırma günü
  const haftaXp = (f, h) => f.hafta === h ? f.hx : 0;
  function ortakSeri(a, b, bugun) {
    let d = etkin(a, bugun) && etkin(b, bugun) ? bugun : bugun - 1, n = 0;
    while (etkin(a, d) && etkin(b, d)) { n++; d--; }
    return n;
  }
  const sirala = (l, h) => l.map(f => ({ ...f, xp: haftaXp(f, h) })).sort((a, b) => b.xp - a.xp || a.ad.localeCompare(b.ad, 'tr'));
  const sahipAdi = (ark, gelen) => { const ad = ark.find(f => f.id === gelen[0].f)?.ad || 'Arkadaşın'; return gelen.length > 1 ? `${ad} ve ${gelen.length - 1} arkadaşın seni dürttü` : `${ad} seni dürttü`; };

  // Cihazdaki kopya (çevrimdışı görünüm). gun: gelen/giden dürtmelerin TR günü; yay: son yayımlanan pub; kapat: gelen kartın kapatıldığı gün.
  const uidMi = v => typeof v === 'string' && /^[\w-]{1,128}$/.test(v);
  const bos = uid => ({ uid, t: 0, ark: [], gelen: [], giden: [], gun: -1, kod: '', kt: 0, yay: '', kapat: -1 });
  function oku(raw, uid, bugun) {
    const v = bos(uid); let p;
    try { p = JSON.parse(raw); } catch { return v; }
    if (!p || typeof p !== 'object' || p.uid !== uid) return v;
    const dizi = x => Array.isArray(x) ? x.slice(0, 60) : [];
    v.ark = dizi(p.ark).filter(f => f && uidMi(f.id)).map(f => ({ id: f.id, ...pubOku(f, bugun), ...(f.yok === true && { yok: true }) }));
    v.gelen = dizi(p.gelen).filter(x => x && uidMi(x.f) && int(x.m, 0, 4)).map(x => ({ f: x.f, m: x.m }));
    v.giden = dizi(p.giden).filter(uidMi);
    if (kodMu(p.kod) && int(p.kt, 1, 9e15)) { v.kod = p.kod; v.kt = p.kt; }
    if (typeof p.yay === 'string') v.yay = p.yay;
    for (const k of ['gun', 'kapat']) if (int(p[k], 0, 1e6)) v[k] = p[k];
    if (int(p.t, 0, 9e15)) v.t = p.t;
    return v;
  }

  /* ---------- Bağlantı ve bulut ---------- */
  const YER = 'piril-ark', BEKLEYEN = 'piril-davet';
  // c: index.html'in verdiği köprü { S, user, uid, cloud, hazir, gun, save, esc, escA, UI, basla, git, buzz }
  let c = null, D = null, son = 0, yukP = null, yayP = Promise.resolve(), sorP = null, cizim = 0;
  const silinen = new Set(); // silinen hesaplar: süren yayın silinen belgeyi geri yazmasın
  const bugun = () => c.gun(), simdi = () => trGun(Date.now());
  function veri() {
    const uid = c.uid() || '';
    if (!D || D.uid !== uid) { let r = null; try { r = localStorage.getItem(YER); } catch {} D = oku(r, uid, bugun()); son = 0; }
    if (D.gun !== simdi()) { D.gun = simdi(); D.gelen = []; D.giden = []; } // dünkü dürtmeler bugün gösterilmez
    return D;
  }
  const yaz = () => { try { localStorage.setItem(YER, JSON.stringify(D)); } catch {} };
  const yol = (...p) => { const { fs, db } = c.cloud(); return fs.doc(db, ...p); };
  const sorgu = async (kol, ...kosul) => { const { fs, db } = c.cloud(); return (await sure(fs.getDocs(fs.query(fs.collection(db, kol), ...kosul.map(k => fs.where(...k)))))).docs; };
  // Çevrimdışıyken Firestore yazımı hiç sonuçlanmaz: düğme sonsuza dek beklemesin.
  const sure = p => Promise.race([p, new Promise((_, no) => setTimeout(no, BEKLE, new Error('sure')))]);
  const izinsiz = e => e?.code === 'permission-denied';
  const ms = t => t?.toMillis?.() ?? NaN;
  const kodCanli = v => !!v.kod && Date.now() - v.kt < DAVET_MS;
  const HATA = {
    cevrimdisi: 'İnternet yok. Bağlantı gelince yeniden dene.',
    giris: 'Arkadaş eklemek için hesap gerekiyor. Ayarlar › Hesap bölümünden Google ile giriş yap.',
    gecersiz: 'Bu davet geçersiz ya da yenilenmiş. Arkadaşından yeni bir bağlantı iste.',
    bicim: 'Kod 10 harf ve rakamdan oluşur. Bir daha kontrol et.',
    eski: 'Bu davetin süresi dolmuş (30 gün). Arkadaşından yeni bir bağlantı iste.',
    kendin: 'Bu senin davetin. Bağlantıyı arkadaşına gönder.',
    dolu: `En çok ${EN_COK} arkadaş ekleyebilirsin. Önce birini çıkar.`
  };
  const hata = k => Object.assign(new Error(k), { ark: HATA[k] });
  const metin = (e, yedek) => e?.ark || (root.navigator.onLine ? yedek : HATA.cevrimdisi);
  async function kullanici() {
    if (!root.navigator.onLine) throw hata('cevrimdisi');
    const u = c.user() || await c.hazir(); // sunucuya ulaşılamazsa hata: "hesap gerekiyor" denmez
    if (!u) throw hata(root.navigator.onLine ? 'giris' : 'cevrimdisi');
    return u;
  }

  /* Arkadaşları ve bugünkü dürtmeleri okur (N arkadaşta ~2N+3 okuma). Açılışta ve sekmeye girince çağrılır; 60 sn'den sık okumaz. */
  function yukle(zorla) {
    if (!c.user() || !root.navigator.onLine || (!zorla && Date.now() - son < ARALIK)) return Promise.resolve(false);
    if (yukP) return zorla ? yukP.then(() => yukle(true)) : yukP;
    son = Date.now();
    return yukP = yukle1().then(() => true, () => false).finally(() => { yukP = null; ciz(); });
  }
  async function yukle1() {
    const u = c.user(), v = veri(), ilk = !v.t, g = simdi();
    const [dost, gelen, giden, kod] = await Promise.all([sorgu('dost', ['u', 'array-contains', u.uid]), sorgu('durt', ['k', '==', u.uid], ['gun', '==', g]), sorgu('durt', ['f', '==', u.uid], ['gun', '==', g]), kodBul(u.uid)]);
    const ids = dost.map(d => d.data().u?.find(x => x !== u.uid)).filter(uidMi);
    const ark = await Promise.all(ids.map(async id => {
      const eski = v.ark.find(f => f.id === id);
      const s = await sure(c.cloud().fs.getDoc(yol('pub', id))).catch(e => { if (izinsiz(e)) return null; throw e; });
      const p = s?.exists() && pubOku(s.data(), bugun());
      return p ? { id, ...p } : { id, ...pubOku({ ad: eski?.ad }, bugun()), yok: true }; // hesabını silmiş ya da henüz yayımlamamış
    }));
    if (c.user() !== u || veri() !== v) return; // bu arada hesap değişti
    const yeni = ilk ? [] : ark.filter(f => !v.ark.some(x => x.id === f.id)).map(f => f.ad);
    Object.assign(v, { t: Date.now(), ark, ...kod });
    if (v.gun === g) { v.gelen = gelen.map(d => d.data()).filter(x => ids.includes(x.f) && int(x.m, 0, 4)).map(x => ({ f: x.f, m: x.m })); v.giden = giden.map(d => d.data().k).filter(uidMi); }
    yaz();
    if (yeni.length) duyur(`${yeni.join(', ')} artık arkadaşın.`);
    await yayinla();
  }
  // Kendi kodlarım S.dk'de durur (davet listelenemez; silerken ve başka cihazda bulunabilsin). Buluttaki belge benimse geçerlidir.
  async function kodBul(uid) {
    for (const [k] of [...c.S().dk].sort((a, b) => b[1] - a[1])) {
      const s = await sure(c.cloud().fs.getDoc(yol('davet', k)));
      if (s.exists() && s.data().uid === uid) return Date.now() - ms(s.data().t) < DAVET_MS ? { kod: k, kt: ms(s.data().t) } : { kod: '', kt: 0 };
    }
    return { kod: '', kt: 0 };
  }
  async function kodSil(uid) {
    const S = c.S(), dk = S.dk;
    for (const [k] of dk) { const s = await sure(c.cloud().fs.getDoc(yol('davet', k))); if (s.exists() && s.data().uid === uid) await sure(c.cloud().fs.deleteDoc(yol('davet', k))); }
    if (dk.length) { c.S().dk = c.S().dk.filter(x => !dk.some(y => y[0] === x[0])); c.save(); }
    Object.assign(veri(), { kod: '', kt: 0 }); yaz();
  }
  async function kodYeni(u) {
    const k = kodUret(), S = c.S();
    S.dk = [...S.dk, [k, Date.now()]].slice(-10); c.save(); // önce kaydet: yazım yarıda kalsa da silerken bulunur
    await sure(c.cloud().fs.setDoc(yol('davet', k), { uid: u.uid, ad: pub(S, bugun()).ad, t: c.cloud().fs.serverTimestamp() }));
    Object.assign(veri(), { kod: k, kt: Date.now() }); yaz(); ciz(); await yayinla();
    return k;
  }
  /* Özet yalnız arkadaşı ya da açık daveti olan için yayımlanır, değişmediyse yazılmaz; ikisi de kalmayınca silinir. Yedek yazımından sonra da çağrılır. */
  const yayinla = () => (yayP = yayP.then(yayinla1).catch(() => {}));
  async function yayinla1() {
    const u = c?.user(), v = c && veri();
    if (!u || !v.t || silinen.has(u.uid)) return;
    const p = pub(c.S(), bugun()), j = v.ark.length || kodCanli(v) ? JSON.stringify(p) : '';
    if (j === v.yay) return;
    const { fs } = c.cloud();
    await sure(j ? fs.setDoc(yol('pub', u.uid), { ...p, t: Date.now() }) : fs.deleteDoc(yol('pub', u.uid)));
    v.yay = j; if (veri() === v) yaz();
  }

  /* ---------- Davet ---------- */
  async function davetEt() {
    const u = await kullanici();
    if (!veri().t && !await yukle(true)) throw new Error('yuklenemedi');
    const v = veri(), k = kodCanli(v) && Date.now() - v.kt < DAVET_MS - 864e5 ? v.kod : await kodYeni(u);
    const url = `${c.adres()}#davet=${k}`, text = 'Akımlı’da arkadaşım ol, serimizi birlikte sürdürelim.';
    if (root.navigator.share) try { await root.navigator.share({ title: 'Akımlı daveti', text, url }); return ''; } catch (e) { if (e?.name === 'AbortError') return ''; }
    try { await root.navigator.clipboard.writeText(`${text} ${url}`); return 'Davet bağlantısı kopyalandı. Arkadaşına yapıştırıp gönder.'; }
    catch { return `Bağlantı kopyalanamadı. Arkadaşına bu kodu söyle: ${k}`; }
  }
  // Kod → davetin sahibi ve kabul edilebilir mi? Kabul etmez.
  async function davetBak(kod) {
    if (!kodMu(kod)) throw hata('gecersiz');
    const u = await kullanici(), s = await sure(c.cloud().fs.getDoc(yol('davet', kod)));
    const d = s.exists() ? s.data() : null;
    if (!d || !uidMi(d.uid)) throw hata('gecersiz');
    if (d.uid === u.uid) throw hata('kendin');
    if (!(Date.now() - ms(d.t) < DAVET_MS)) throw hata('eski');
    if (!await yukle(true)) throw new Error('yuklenemedi');
    const v = veri(), ad = temiz(d.ad, 20) || 'Arkadaşın';
    if (v.ark.some(f => f.id === d.uid)) throw Object.assign(new Error('zaten'), { ark: `${ad} zaten arkadaşın.` });
    if (v.ark.length >= EN_COK) throw hata('dolu');
    return { u, id: d.uid, ad, kod };
  }
  async function kabul({ u, id, ad, kod }) {
    await sure(c.cloud().fs.setDoc(yol('dost', cift(u.uid, id)), { u: [u.uid, id].sort((a, b) => a < b ? -1 : 1), kod, t: c.cloud().fs.serverTimestamp() }))
      .catch(e => { throw izinsiz(e) ? hata('gecersiz') : e; });
    await yukle(true); // özetim de burada yayımlanır
    return `${ad} artık arkadaşın. Bugün çalışmadıysa onu dürtebilirsin.`;
  }
  // Kesin sonuçta true; geçici sorunda (internet, hesap) 'sonra': bağlantıdan gelen kod silinmez.
  const olmadi = (e, yedek) => { duyur(metin(e, yedek)); return !e.ark || e.ark === HATA.cevrimdisi || e.ark === HATA.giris ? 'sonra' : true; };
  async function davetSor(kod, linkten) {
    let b;
    try { b = await davetBak(kod); } catch (e) { return olmadi(e, 'Davet açılamadı. Biraz sonra yeniden dene.'); }
    const n = cizim, ev = await c.UI().openSheet({ title: `${b.ad} seninle arkadaş olmak istiyor`, confirmLabel: 'Arkadaş ol', confirmClass: 'ak-btn--primary', cancelLabel: 'Şimdi değil',
      message: 'Kabul edersen birbirinizin adını, lakabını, serisini, haftalık XP’sini ve son 30 günde çalıştığı günleri görürsünüz; birbirinizi dürtebilirsiniz. İstediğin an çıkarabilirsin.' + (linkten && tarayicida() ? ` Akımlı’yı ana ekrandan kullanıyorsan burada kabul etme; bu kodu orada Profil › Arkadaşlar’a gir: ${kod.slice(0, 5)} ${kod.slice(5)}` : '') });
    if (!ev) return n === cizim; // ekran yeniden kurulduğu için kapandıysa (bulut birleşmesi) yeniden sorulur
    try { duyur(await kabul(b)); return true; } catch (e) { return olmadi(e, 'Eklenemedi. Biraz sonra yeniden dene.'); }
  }
  // Adresteki davet (#davet=KOD) karakter ve hoş geldin adımları bitene kadar oturumda bekler; sorulunca silinir.
  const bekleyen = v => { try { if (v === undefined) return sessionStorage.getItem(BEKLEYEN); v ? sessionStorage.setItem(BEKLEYEN, v) : sessionStorage.removeItem(BEKLEYEN); } catch {} return null; };
  const davetGeldi = ham => { askida = false; bekleyen(kodCoz(ham) || 'bozuk'); };
  // Bağlantı kurulu uygulamada değil tarayıcıda açıldıysa kayıt ayrıdır (iPhone): arkadaşlık yanlış yere eklenmesin.
  const tarayicida = () => !root.navigator.standalone && !root.matchMedia('(display-mode: standalone)').matches && !root.Capacitor?.isNativePlatform?.();
  let askida = false; // geçici sorun: her sekmede değil, bağlantı ya da giriş gelince (davetYine) yeniden denenir
  function davetAc() {
    const k = bekleyen();
    if (k && !sorP && !askida) sorP = davetSor(k, true).catch(() => 'sonra').then(bitti => { sorP = null; if (bitti === 'sonra') askida = true; else if (bitti) bekleyen(''); else davetAc(); });
  }
  function davetYine() { if (askida) { askida = false; if (document.querySelector('.ark-ust')) davetAc(); } } // ders ortasında sorulmaz: sekmeye dönünce sorulur

  /* ---------- Dürtme, çıkarma, silme ---------- */
  async function durt(id, m) {
    const v = veri(), f = v.ark.find(x => x.id === id);
    if (!f || v.giden.includes(id) || !int(m, 0, 4)) return;
    v.giden.push(id); yaz(); ciz(); c.buzz(12);
    try {
      const u = await kullanici();
      await sure(c.cloud().fs.setDoc(yol('durt', `${u.uid}_${id}`), { f: u.uid, k: id, gun: simdi(), m, gon: false }));
      duyur(`${f.ad} dürtüldü. Hatırlatıcısı açıksa bildirim yaklaşık bir saat içinde gider (09.00–23.00), değilse uygulamayı açınca görür.`);
    } catch (e) {
      v.giden = v.giden.filter(x => x !== id); yaz(); ciz();
      duyur(izinsiz(e) ? `${f.ad} dürtülemedi. Bugün başka cihazından dürtmüş olabilirsin.` : metin(e, `${f.ad} dürtülemedi. Biraz sonra yeniden dene.`));
      if (izinsiz(e)) yukle(true);
    }
  }
  const durtler = async uid => [...await sorgu('durt', ['f', '==', uid]), ...await sorgu('durt', ['k', '==', uid])].map(d => d.data());
  const durtSil = l => Promise.all(l.map(d => sure(c.cloud().fs.deleteDoc(yol('durt', `${d.f}_${d.k}`))).catch(e => { if (!izinsiz(e)) throw e; }))); // karşı taraf önce sildiyse belge yok: reddedilir
  // Önce kod silinir ki çıkarılan kişi eski bağlantıyla geri giremesin; sonra dostluk, en son dürtmeler (kurallar bu sırayı ister).
  async function cikar(id) {
    const u = await kullanici(), l = (await durtler(u.uid)).filter(d => d.f === id || d.k === id);
    await kodSil(u.uid);
    await sure(c.cloud().fs.deleteDoc(yol('dost', cift(u.uid, id)))).catch(e => { if (!izinsiz(e)) throw e; }); // karşı taraf önce çıkardıysa belge yok: listeden yine düşer
    const v = veri(); v.ark = v.ark.filter(f => f.id !== id); v.gelen = v.gelen.filter(x => x.f !== id); v.giden = v.giden.filter(x => x !== id); yaz(); ciz();
    await durtSil(l); await yayinla();
  }
  /* Hesap silinirken ya da anonim kayıt başka Google hesabına geçerken: davet, dostluk, dürtme ve özet silinir. Silinen dostluk sayısını döner. */
  async function sil(u) {
    silinen.add(u.uid); await yayP;
    try {
      let dost = [], l = [];
      try { [dost, l] = await Promise.all([sorgu('dost', ['u', 'array-contains', u.uid]), durtler(u.uid)]); await kodSil(u.uid); }
      catch (e) { if (izinsiz(e)) return 0; throw e; } // sunucuda bu bölümün kuralları henüz yok: silinecek kayıt da yok
      await Promise.all(dost.map(d => sure(c.cloud().fs.deleteDoc(yol('dost', cift(...d.data().u))))));
      await durtSil(l); await sure(c.cloud().fs.deleteDoc(yol('pub', u.uid)));
      temizle(); return dost.length;
    } catch (e) { silinen.delete(u.uid); throw e; }
  }
  function temizle() { D = null; son = 0; try { localStorage.removeItem(YER); } catch {} ciz(); }

  /* ---------- Ekran ---------- */
  let msj = '';
  function duyur(t) { msj = t; if (root.document) document.querySelectorAll('.ark-msj').forEach(p => p.textContent = t); }
  const xpYaz = n => n.toLocaleString('tr-TR');
  const dugme = (f, v) => f.yok || yapti(f, bugun()) ? '' : v.giden.includes(f.id) ? '<button type="button" class="ak-btn ak-btn--sm" disabled>Dürtüldü</button>'
    : `<button type="button" class="ak-btn ak-btn--sm ak-btn--amber" data-ark="durt" data-id="${c.escA(f.id)}" aria-haspopup="listbox" aria-label="${c.escA(f.ad)} adlı arkadaşını dürt">Dürt</button>`;
  const yuz = ad => `<span class="ark-yuz" aria-hidden="true">${c.esc([...ad][0].toLocaleUpperCase('tr'))}</span>`;
  const durum = (f, ben) => {
    if (f.yok) return 'Profili görünmüyor (silmiş olabilir)';
    const s = canliSeri(f, bugun()), o = ben ? ortakSeri(ben, f, bugun()) : 0;
    return [yapti(f, bugun()) ? '<b>Bugün yaptı</b>' : 'Bugün yapmadı', s ? `${s} gün seri` : 'seri yok', ...(o ? [`ortak seri ${o}${o >= MASKE_N ? '+' : ''} gün`] : [])].join(' · ');
  };
  // Ana ekran, üst kart: bugün gelen dürtmeler.
  function gelenKart() {
    const v = veri(), g = v.gelen;
    if (!g.length || v.kapat === simdi()) return '';
    const f = v.ark.find(x => x.id === g[0].f), basla = !yapti(pub(c.S(), bugun()), bugun()), karsi = g.length === 1 && f ? dugme(f, v).replace('>Dürt<', '>Sen de dürt<') : '';
    if (!basla && !karsi) return '';
    return `<section class="ark-gelen" aria-labelledby="arkg"><button type="button" class="x" data-ark="kapat" aria-label="Kapat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
      <h2 id="arkg">${c.esc(sahipAdi(v.ark, g))}</h2><p>“${MESAJ[g[0].m]}”</p><div class="ark-iki">${basla ? '<button type="button" class="ak-btn ak-btn--sm ak-btn--primary" data-ark="basla">Bugünü yap</button>' : ''}${karsi}</div></section>`;
  }
  // Ana ekran, alt kart: bugün yapmayan arkadaşlar. Arkadaş yoksa tek satır davet; hiç XP'si olmayana gösterilmez.
  function anaKart() {
    const v = veri();
    if (!v.ark.length) return c.S().xp ? '<button type="button" class="ark-davet" data-ark="git"><b>Arkadaşını ekle</b><span>Seriyi birlikte sürdürün, birbirinizi dürtün</span></button>' : '';
    const l = v.ark.filter(f => !f.yok && !yapti(f, bugun())).sort((a, b) => v.giden.includes(a.id) - v.giden.includes(b.id) || canliSeri(b, bugun()) - canliSeri(a, bugun())), n = v.ark.filter(f => yapti(f, bugun())).length;
    return `<section class="sec ark-ana" aria-labelledby="arka"><div class="ark-bas"><h2 id="arka">Arkadaşlar</h2><button type="button" class="ark-tum" data-ark="git">Sıralama</button></div>
      ${l.length ? `<ul class="ark-l">${l.slice(0, 3).map(f => `<li>${yuz(f.ad)}<div><strong>${c.esc(f.ad)}</strong><small>${durum(f)}</small></div>${dugme(f, v)}</li>`).join('')}</ul>` : ''}
      <p class="note">${l.length > 3 ? `${l.length - 3} arkadaşın daha bugün yapmadı. ` : ''}${n ? `Bugünü yapan: ${n}/${v.ark.length}.` : l.length ? '' : 'Arkadaşlarının profili şu an görünmüyor.'}</p></section>`;
  }
  // Profil: haftalık sıralama, davet, kod girme.
  function profil() {
    const v = veri(), h = haftaNo(bugun()), ben = pub(c.S(), bugun()), l = sirala([{ ...ben, id: '' }, ...v.ark], h), canli = kodCanli(v);
    const satir = (f, i) => `<li${f.id ? '' : ' class="ben"'}><span class="ark-no">${i + 1}</span><div><strong>${f.id ? c.esc(f.ad) : 'Sen'}</strong>${f.id && f.lakap ? `<em>“${c.esc(f.lakap)}”</em>` : ''}<small>${durum(f, f.id ? ben : null)}</small></div><output>${xpYaz(f.xp)} XP</output>${f.id ? `<div class="ark-iki">${dugme(f, v)}<button type="button" class="ak-btn ak-btn--sm" data-ark="cikar" data-id="${c.escA(f.id)}" aria-label="${c.escA(f.ad)} adlı arkadaşını çıkar">Çıkar</button></div>` : ''}</li>`;
    return `<h2 id="h-ark">Arkadaşlar</h2>${v.ark.length ? `<p class="note">Bu haftanın XP sıralaması. Pazartesi sıfırlanır.</p><ol class="ark-l ark-s">${l.map(satir).join('')}</ol>`
      : '<p class="note">Bir arkadaşını ekle: haftalık XP’nizi karşılaştırın, ortak serinizi sürdürün, bugün çalışmayanı dürtün.</p>'}
      <div class="bts"><button type="button" class="ak-btn ak-btn--md ak-btn--primary" data-ark="davet">Davet bağlantısı gönder</button></div>
      ${canli ? `<div class="ark-kod"><span>Davet kodun<b>${v.kod.slice(0, 5)} ${v.kod.slice(5)}</b></span><button type="button" class="ak-btn ak-btn--sm" data-ark="yenile">Kodu yenile</button></div>` : ''}
      <form class="ark-gir" data-ark="ekle"><label class="kin"><span>Arkadaşının kodu</span><input id="arkkod" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" maxlength="120" placeholder="ABCDE FGHJK"></label><button type="submit" class="ak-btn ak-btn--md">Ekle</button></form>
      <p class="note">Yalnız eklediğin arkadaşlar şunları görür: karakter adın, lakabın, serin, bu haftaki XP’n ve son 30 günde çalıştığın günler. Davet bağlantını ya da kodunu alan herkes 30 gün boyunca adını görür ve arkadaşın olabilir; istemediğini çıkar ya da kodu yenile. Derslerin, cevapların ve e-postan görünmez.</p>`;
  }
  const mesajP = canli => `<p class="ark-msj"${canli ? ' role="status" aria-live="polite"' : ''}>${c.esc(msj)}</p>`;
  const kutu = (id, ic) => `<div class="ark" data-ark-kutu="${id}">${ic}</div>`;
  const CIZ = { gelen: gelenKart, ana: anaKart, profil };
  // index.html'in şablonlarına giren parçalar. Canlı bölge yeniden çizilen kutunun dışında durur ki ekran okuyucu okusun.
  const html = {
    gelen: () => `<div class="ark-ust">${mesajP(true)}${kutu('gelen', gelenKart())}</div>`, ana: () => kutu('ana', anaKart()),
    profil: () => `<section class="sec" id="ark-sec" aria-labelledby="h-ark">${kutu('profil', profil())}${mesajP(false)}</section>`
  };
  function ciz() {
    if (!c || !root.document) return;
    document.querySelectorAll('[data-ark-kutu]').forEach(k => {
      const o = document.activeElement, ic = k.contains(o) ? o : null, giris = k.querySelector('#arkkod')?.value || '', yeni = CIZ[k.dataset.arkKutu]();
      if (k._son === yeni) return;
      k._son = yeni; k.innerHTML = yeni;
      const g = k.querySelector('#arkkod'); if (g) g.value = giris;
      if (ic) (ic.id ? k.querySelector('#' + ic.id) : [...k.querySelectorAll('[data-ark]')].find(b => b.dataset.ark === ic.dataset.ark && b.dataset.id === ic.dataset.id))?.focus({ preventScroll: true });
    });
  }
  // Sekme açılınca (ana, profil): taze veri iste, bekleyen daveti sor. yeni: sekmeler baştan kuruldu (açık pencere kapanmış olabilir).
  function goster(sekme, yeni) {
    if (yeni) cizim++; else duyur(''); // sekme değişince eski mesaj kalkar
    if (sekme === 'ana' || sekme === 'profil') yukle();
    davetAc();
  }

  const mesgul = async (b, is, yedek) => { b.disabled = true; try { duyur(await is() || ''); } catch (e) { duyur(metin(e, yedek)); } b.disabled = false; ciz(); };
  const EYLEM = {
    git: () => c.git(),
    basla: () => c.basla(),
    kapat: () => { veri().kapat = simdi(); yaz(); ciz(); },
    davet: b => mesgul(b, davetEt, 'Davet hazırlanamadı. Biraz sonra yeniden dene.'),
    durt(b) {
      const s = document.createElement('select'), id = b.dataset.id;
      s.setAttribute('aria-label', 'Mesaj seç'); MESAJ.forEach((m, i) => s.add(new Option(m, i))); s.selectedIndex = -1;
      s.onchange = () => durt(id, +s.value);
      c.UI().openGlassMenu(b, s);
    },
    async yenile(b) {
      if (await c.UI().openSheet({ title: 'Kodu yenile', message: 'Eski bağlantı ve kod artık çalışmaz. Şu anki arkadaşların kalır.', confirmLabel: 'Yenile', confirmClass: 'ak-btn--primary' }))
        mesgul(b, async () => { const u = await kullanici(); await kodSil(u.uid); await kodYeni(u); return 'Kodun yenilendi. Eski bağlantı artık çalışmaz.'; }, 'Kod yenilenemedi. Biraz sonra yeniden dene.');
    },
    async cikar(b) {
      const id = b.dataset.id, f = veri().ark.find(x => x.id === id);
      if (f && await c.UI().openSheet({ title: 'Arkadaşını çıkar', message: `${f.ad} listenden çıkar, sen de onun listesinden çıkarsın. Eski davet bağlantın da geçersiz olur. Ona bildirim gitmez.`, confirmLabel: 'Çıkar' }))
        mesgul(b, async () => { await cikar(id); return `${f.ad} listenden çıkarıldı.`; }, 'Çıkarılamadı. Biraz sonra yeniden dene.');
    }
  };
  function kur(kopru) {
    c = kopru;
    document.addEventListener('click', e => { const b = e.target.closest?.('button[data-ark]'); if (b && !b.disabled) EYLEM[b.dataset.ark]?.(b); });
    document.addEventListener('submit', e => {
      const f = e.target.closest?.('form[data-ark]'); if (!f) return;
      e.preventDefault();
      const g = f.querySelector('input'), ham = g.value, k = kodCoz(ham);
      if (!k) return duyur(HATA.bicim);
      const b = f.querySelector('button'); b.disabled = true; duyur('Davet aranıyor…');
      davetSor(k).then(() => { if (msj === 'Davet aranıyor…') duyur(''); const y = document.getElementById('arkkod'); if (y?.value === ham) y.value = ''; }).finally(() => { b.disabled = false; });
    });
    root.addEventListener('online', () => setTimeout(() => { yukle(); davetYine(); }, 1500));
  }

  return { MESAJ, kodUret, kodCoz, cift, trGun, haftaNo, pub, pubOku, canliSeri, ortakSeri, sirala, sahipAdi, bos, oku, kur, html, goster, yukle, yayinla, davetGeldi, davetYine, sil, temizle, duyur, veri: () => veri() };
});
