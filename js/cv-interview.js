/**
 * PirilCVInterview — Tamamen Çevrimdışı CV Analizi & Savunma Sanayi Mülakat Üreteci
 * CV dosyası cihaz dışına çıkmaz (.txt, .md, .pdf veya yapıştırma destekli).
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilCVInterview = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function () {
  'use strict';

  function toUint8(input) {
    if (!input) return new Uint8Array(0);
    if (input instanceof Uint8Array) return input;
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    return new Uint8Array(0);
  }

  function decodeUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      try { return new TextDecoder('utf-8', { fatal: false }).decode(bytes); } catch (_) {}
    }
    var out = '';
    for (var i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    return out;
  }

  function normalizeText(str) {
    return String(str || '')
      .replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
      .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i')
      .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
      .replace(/[-_/.,;:!?()[\]{}'"`]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  function cleanText(raw) {
    return String(raw || '').replace(/\u0000/g, ' ').replace(/\r\n?/g, '\n').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }

  function isReadable(text) {
    if (!text || text.length < 30) return false;
    var letters = text.match(/[a-zA-ZçğıöşüÇĞİÖŞÜ]/g) || [];
    var words = text.match(/[a-zA-ZçğıöşüÇĞİÖŞÜ]{2,}/g) || [];
    return letters.length >= 20 && words.length >= 5 && (letters.length / text.length) >= 0.25;
  }

  function extractTextFromBuffer(arrayBuffer, fileName) {
    var bytes = toUint8(arrayBuffer);
    var name = String(fileName || '').toLowerCase().trim();
    if (!bytes.length) return { ok: false, text: '', format: 'text', fallbackPaste: true, reason: 'Dosya boş görünüyor.' };

    var hdr = bytes.length >= 4 ? String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) : '';
    var isPdf = name.endsWith('.pdf') || hdr === '%PDF';

    if (!isPdf) {
      var txt = cleanText(decodeUtf8(bytes));
      return txt ? { ok: true, text: txt, format: name.endsWith('.md') ? 'md' : 'txt', fallbackPaste: false }
        : { ok: false, text: '', format: 'txt', fallbackPaste: true, reason: 'Metin okunamadı.' };
    }

    var latin = '';
    for (var i = 0; i < bytes.length; i++) latin += String.fromCharCode(bytes[i]);
    var chunks = [], m;
    var tjRe = /\(((?:\\.|[^\\()])*)\)\s*Tj/g;
    while ((m = tjRe.exec(latin)) !== null) {
      chunks.push(m[1].replace(/\\([()\\])/g, '$1').replace(/\\n/g, '\n'));
    }
    // Parantez yalnız dizgi seçeneğiyle eşleşir: iki yolla eşleşince kapanmayan "[(a)(a)…" üstel süre alıp sekmeyi donduruyordu.
    var arrRe = /\[((?:[^\[\]()]|\((?:\\.|[^\\()])*\))*)\]\s*TJ/g;
    while ((m = arrRe.exec(latin)) !== null) {
      var inner = m[1], litRe = /\(((?:\\.|[^\\()])*)\)/g, lm, buf = '';
      while ((lm = litRe.exec(inner)) !== null) buf += lm[1].replace(/\\([()\\])/g, '$1');
      if (buf.trim()) chunks.push(buf);
    }
    var primary = cleanText(chunks.join('\n'));
    if (isReadable(primary)) return { ok: true, text: primary, format: 'pdf', fallbackPaste: false };

    // Sıkıştırılmamış okunabilir ASCII/UTF-8 dizileri fallback
    var utf = decodeUtf8(bytes);
    var runs = utf.match(/[A-Za-zçğıöşüÇĞİÖŞÜ][A-Za-z0-9çğıöşüÇĞİÖŞÜ\s.,;:+\-/#()]{6,}/g) || [];
    var filtered = runs.filter(function (r) { return !/FlateDecode|endobj|endstream|MediaBox|BaseFont|\/Type|\/Font/i.test(r); });
    var fb = cleanText(filtered.join('\n'));
    if (isReadable(fb)) return { ok: true, text: fb, format: 'pdf', fallbackPaste: false };

    return {
      ok: false, text: '', format: 'pdf', fallbackPaste: true,
      reason: 'Bu PDF sıkıştırılmış akış veya taranmış görsel içeriyor. CV metnini kopyalayıp aşağıdaki alana yapıştırabilirsin.'
    };
  }

  var SKILL_CATALOG = [
    { id: 'stm32', label: 'STM32', domain: 'Gömülü Sistemler', re: /\bstm32|cubeide|cubemx/i },
    { id: 'kicad', label: 'KiCad', domain: 'PCB Tasarımı', re: /\bkicad\b/i },
    { id: 'altium', label: 'Altium Designer', domain: 'PCB Tasarımı', re: /\baltium\b/i },
    { id: 'buck', label: 'Buck Dönüştürücü', domain: 'Güç Elektroniği', re: /\bbuck\b|step[\s-]?down/i },
    { id: 'boost', label: 'Boost Dönüştürücü', domain: 'Güç Elektroniği', re: /\bboost\b|step[\s-]?up/i },
    { id: 'flyback', label: 'Flyback', domain: 'Güç Elektroniği', re: /\bflyback\b/i },
    { id: 'mosfet', label: 'MOSFET', domain: 'Güç Elektroniği', re: /\bmosfet|nmos|pmos/i },
    { id: 'igbt', label: 'IGBT', domain: 'Güç Elektroniği', re: /\bigbt\b/i },
    { id: 'bldc', label: 'BLDC Motor', domain: 'Motor Sürücü', re: /\bbldc\b|fircasiz|brushless/i },
    { id: 'foc', label: 'FOC', domain: 'Motor Sürücü', re: /\bfoc\b|field[\s-]?oriented|clarke|park/i },
    { id: 'bms', label: 'BMS', domain: 'Güç Elektroniği', re: /\bbms\b|batarya yonetim|battery management|li-?ion/i },
    { id: 'opamp', label: 'Op-Amp', domain: 'Analog & Ölçüm', re: /\bop[\s-]?amp|islemsel yukselt/i },
    { id: 'emi', label: 'EMI / EMC', domain: 'EMC & Güvenilirlik', re: /\bemi\b|\bemc\b|mil-std-461|cispr/i },
    { id: 'pcb', label: 'PCB Tasarımı', domain: 'PCB Tasarımı', re: /\bpcb\b|baski devre|gerber/i },
    { id: 'i2c', label: 'I2C', domain: 'Haberleşme', re: /\bi2c\b|i²c|smbus/i },
    { id: 'spi', label: 'SPI', domain: 'Haberleşme', re: /\bspi\b|qspi/i },
    { id: 'can', label: 'CAN Bus', domain: 'Haberleşme', re: /\bcan[\s-]?(bus|fd|open|2\.0)|mcp2515|tja1050/i },
    { id: 'uart', label: 'UART / RS-485', domain: 'Haberleşme', re: /\buart\b|usart|rs[\s-]?485|modbus/i },
    { id: 'pid', label: 'PID Kontrol', domain: 'Kontrol', re: /\bpid\b|kapali cevrim/i },
    { id: 'fpga', label: 'FPGA', domain: 'Sayısal & FPGA', re: /\bfpga\b|vhdl|verilog|vivado/i },
    { id: 'matlab', label: 'MATLAB / Simulink', domain: 'Simülasyon', re: /\bmatlab\b|simulink/i },
    { id: 'freertos', label: 'FreeRTOS', domain: 'Gömülü Sistemler', re: /\bfreertos\b|\brtos\b/i },
    { id: 'ldo', label: 'LDO Regülatör', domain: 'Güç Elektroniği', re: /\bldo\b|low[\s-]?dropout/i },
    { id: 'asenkron', label: 'Asenkron Motor', domain: 'Motor Sürücü', re: /\basenkron\b|induction motor/i },
    { id: 'pmsm', label: 'PMSM', domain: 'Motor Sürücü', re: /\bpmsm\b/i },
    { id: 'inverter', label: 'İnverter / H-Köprüsü', domain: 'Güç Elektroniği', re: /\binverter\b|evirici|h[\s-]?bridge|h[\s-]?kopru/i },
    { id: 'gatedriver', label: 'Gate Driver / Bootstrap', domain: 'Güç Elektroniği', re: /gate[\s-]?driver|bootstrap|ir2110|drv83/i },
    { id: 'oscilloscope', label: 'Osiloskop & Ölçüm', domain: 'Analog & Ölçüm', re: /osiloskop|oscilloscope|lojik analizor/i },
    { id: 'dcmotor', label: 'DC Motor', domain: 'Motor Sürücü', re: /\bdc\s*motor\b|fircali dc/i }
  ];

  var Q_BANK = {
    stm32: {
      skill: 'STM32', domain: 'Gömülü Sistemler',
      q: "CV'nde STM32 deneyimini gördüm. Motor sürücü veya güç katında aşırı akım anında PWM'i neden yazılım kesmesi yerine donanımsal Break Input (BKIN) ile kapatırız?",
      keywords: ['bkin', 'donanim', 'gecikme', 'cpu', 'isr', 'kisa devre', 'mosfet', 'nanosaniye'],
      modelAnswer: "Aşırı akımda MOSFET birkaç mikrosaniyede yanabilir. CPU o an başka kesmede veya kilitli olabilir; donanımsal BKIN pini CPU'dan bağımsız olarak nanosaniyeler içinde PWM'i güvenli duruma çeker.",
      whyAsked: 'MCU çevre birimlerini fail-safe donanım güvenliği bilinciyle kullanıp kullanmadığını ölçer.',
      options: [
        "Yazılım kesmesi gecikebilir veya CPU kilitlenebilir; BKIN pini CPU'dan bağımsız nanosaniyeler içinde PWM'i keser.",
        'BKIN pini PWM çözünürlüğünü 32 bite çıkarır.',
        'STM32 yazılımsal kesmeleri yüksek frekansta çalışmaz.',
        'BKIN yalnızca uyku modunda kullanılır.'
      ],
      correctIndex: 0
    },
    kicad: {
      skill: 'KiCad', domain: 'PCB Tasarımı',
      q: "CV'nde KiCad ile PCB tasarladığını gördüm. 4 katmanlı bir kartta yüksek hızlı veya anahtarlamalı bir hattın altındaki GND düzlemini bölersen fiziksel olarak ne olur?",
      keywords: ['donus akimi', 'dongu', 'loop', 'enduktans', 'emi', 'radyasyon', 'empedans'],
      modelAnswer: 'Yüksek frekanslı dönüş akımı en düşük endüktans yolunu (hattın hemen altını) izler. GND bölünürse akım yarığın etrafından dolaşır; döngü alanı ve parazitik endüktans büyür, EMI radyasyonu şiddetlenir.',
      whyAsked: 'PCB yerleşimini elektromanyetik dönüş yolu fiziğiyle kavrayıp kavramadığını test eder.',
      options: [
        'Yalnızca kartın mekanik dayanımı azalır.',
        'Yüksek frekanslı dönüş akımı yarıktan dolaşır; döngü alanı büyür, empedans bozulur ve EMI artar.',
        'DC gerilim düşümü sıfırlanır.',
        'Dijital PWM hatları referans düzleme ihtiyaç duymaz.'
      ],
      correctIndex: 1
    },
    altium: {
      skill: 'Altium Designer', domain: 'PCB Tasarımı',
      q: "CV'nde Altium Designer deneyimini gördüm. Güç hatlarında ve GND poligonlarında 'thermal relief' ile 'via stitching' kararlarını neye göre verirsin?",
      keywords: ['thermal relief', 'lehim', 'soguk lehim', 'via stitching', 'empedans', 'termal', 'donus'],
      modelAnswer: 'Lehim pedlerinde thermal relief kullanılmazsa geniş bakır ısıyı hızla çekip soğuk lehime yol açar; via stitching ise katmanlar arası GND empedansını düşürür ve termal iletimi iyileştirir.',
      whyAsked: 'Üretilebilirlik (DFM) ile güç/EMI performansını birlikte yönetebilme refleksini ölçer.',
      options: [
        'Thermal relief soğuk lehimi önler; via stitching katmanlar arası düşük empedanslı dönüş ve termal geçiş sağlar.',
        'Via stitching yalnızca mekanik vida deliği içindir.',
        'Thermal relief her zaman en ince kolla yüksek akım taşır.',
        'Altium poligonları tüm katmanları otomatik bağlar.'
      ],
      correctIndex: 0
    },
    buck: {
      skill: 'Buck Dönüştürücü', domain: 'Güç Elektroniği',
      q: "CV'nde Buck dönüştürücü çalışmanı gördüm. Giriş kapasitörünü (C_in) anahtarlama MOSFET'inden uzağa koyarsan ve bobin doyuma giderse devrede ne olur?",
      keywords: ['hot loop', 'di dt', 'enduktans', 'spike', 'ringing', 'doyum', 'akim', 'emi'],
      modelAnswer: "Buck'ta giriş akımı darbelidir; sıcak döngü büyürse yüksek di/dt parazitik endüktans üzerinde gerilim sıçraması ve EMI üretir. Bobin doyuma giderse L çöker, akım hızla fırlar ve MOSFET hasar görür.",
      whyAsked: 'Şematikten öte hot-loop yerleşimi ve manyetik doyum fiziğini ölçer.',
      options: [
        'Sıcak döngü büyürse gerilim sıçramaları ve EMI artar; bobin doyumunda L çöker ve tepe akım hızla fırlar.',
        'C_in uzaklaştıkça verim artar.',
        'Bobin doyumda endüktans sonsuza çıkar ve akımı keser.',
        'Sadece çıkış gerilimi hafifçe düşer.'
      ],
      correctIndex: 0
    },
    boost: {
      skill: 'Boost Dönüştürücü', domain: 'Güç Elektroniği',
      q: "CV'nde Boost dönüştürücü deneyimini gördüm. Çıkış kısa devre olduğunda MOSFET'i kapatmak neden tek başına girişten akan akımı durdurmaz?",
      keywords: ['diyot', 'bobin', 'dogrudan yol', 'kisa devre', 'giris', 'rhpz', 'sigorta', 'yuk anahtari'],
      modelAnswer: "Boost topolojisinde girişten çıkışa bobin ve diyot üzerinden doğrudan bir DC akım yolu vardır. Anahtar MOSFET kapansa bile çıkış kısa devresinde giriş kaynağı bu yoldan akım basmaya devam eder; ek giriş yük anahtarı veya sigorta gerekir.",
      whyAsked: 'Topolojik kısa devre zafiyetlerini ve koruma tasarımını bilip bilmediğini sınar.',
      options: [
        'Girişten çıkışa bobin ve diyot üzerinden doğrudan akım yolu olduğu için MOSFET kapansa da kısa devre akımı kesilmez.',
        'Boost MOSFET’i negatif gerilimle kapandığı için kapanamaz.',
        'Çıkış kapasitörü ters polarize olduğu için akım üretir.',
        'Boost devresi yalnızca DCM modunda çalışır.'
      ],
      correctIndex: 0
    },
    flyback: {
      skill: 'Flyback', domain: 'Güç Elektroniği',
      q: "CV'nde Flyback deneyimini gördüm. Primer MOSFET kapandığında drenajda oluşan yüksek gerilim sıçramasının kaynağı nedir ve RCD snubber bunu nasıl sınırlar?",
      keywords: ['kacak enduktans', 'llk', 'snubber', 'rcd', 'clamp', 'vds', 'enerji'],
      modelAnswer: 'Trafonun sekondere kuple olmayan kaçak endüktansındaki enerji MOSFET çıkış kapasitansını şarj ederek tehlikeli Vds sıçraması üretir. RCD clamp bu enerjiyi kondansatöre aktarıp dirençte harcayarak Vds gerilimini sınırlar.',
      whyAsked: 'İzole SMPS tasarımında trafo parazitiklerini yönetebilmeyi ölçer.',
      options: [
        'Kaynak kaçak endüktanstır (L_lk); RCD kelepçe bu enerjiyi sönümleyerek Vds gerilimini güvenli sınırda tutar.',
        'Kaynak çıkış kondansatörünün fazla büyük olmasıdır.',
        'RCD snubber gate pinine bağlanıp frekansı düşürür.',
        'Flyback trafolarında kaçak endüktans oluşmaz.'
      ],
      correctIndex: 0
    },
    mosfet: {
      skill: 'MOSFET', domain: 'Güç Elektroniği',
      q: "CV'nde MOSFET çalışmalarını gördüm. Gate direncini (Rg) büyütürsen anahtarlama kayıpları ve EMI nasıl değişir; neden asimetrik Rg_on / Rg_off kullanılır?",
      keywords: ['anahtarlama kaybi', 'emi', 'dv dt', 'miller', 'rg', 'yavas', 'asimetrik'],
      modelAnswer: 'Büyük Rg geçiş süresini uzatarak dv/dt ve EMI’yi azaltır ama anahtarlama kaybını artırır. Asimetrik sürüşte kapama direnci küçük tutulup diyotla paralel bağlanarak Miller kaynaklı yanlış açılma engellenir.',
      whyAsked: 'Verim ile EMC/güvenilirlik arasındaki pratik donanım dengesini ölçer.',
      options: [
        'Büyük Rg EMI’yi azaltır ama anahtarlama kaybını artırır; asimetrik sürüş hızlı ve güvenli kapama sağlar.',
        'Büyük Rg hem kaybı hem EMI’yi aynı anda sıfırlar.',
        'Rg yalnızca Rds(on) direncini belirler.',
        'MOSFET kapısında direnç kullanmak her zaman zararlıdır.'
      ],
      correctIndex: 0
    },
    bldc: {
      skill: 'BLDC Motor', domain: 'Motor Sürücü',
      q: "CV'nde BLDC motor deneyimini gördüm. Sensörsüz BLDC sürücüde düşük hızda ve kalkışta Back-EMF sıfır geçişi neden okunamaz; motoru nasıl kaldırırsın?",
      keywords: ['back-emf', 'hiz', 'sifir', 'acik cevrim', 'align', 'rampa', 'hfi'],
      modelAnswer: 'Back-EMF rotor hızıyla doğru orantılıdır; dururken veya çok düşük hızda genliği gürültünün altında kalır. Kalkışta rotor önce belirli bir faza hizalanır (align), açık çevrim frekans rampasıyla hızlandırılır ve Back-EMF okunabilir olunca kapalı çevrime geçilir.',
      whyAsked: 'Sensörsüz motor kontrolünün fiziksel sınırını ve gerçek kalkış algoritmasını bilip bilmediğini sınar.',
      options: [
        'Back-EMF hızla orantılı olduğundan dururken sıfırdır; önce hizalama + açık çevrim rampa ile hızlandırılıp sonra kapalı çevrime geçilir.',
        'Back-EMF dururken maksimumdur, yüksek hızda sıfırlanır.',
        'Sensörsüz BLDC kalkış için mutlaka mekanik fırça kullanır.',
        'PWM frekansı 1 Hz yapılarak Back-EMF okunur.'
      ],
      correctIndex: 0
    },
    foc: {
      skill: 'FOC', domain: 'Motor Sürücü',
      q: "CV'nde FOC deneyimini gördüm. FOC içinde Id referansını temel hız bölgesinde neden genellikle 0 tutarız ve ne zaman negatif Id (alan zayıflatma) veririz?",
      keywords: ['id', 'iq', 'tork', 'mtpa', 'alan zayiflatma', 'field weakening', 'back-emf', 'hiz'],
      modelAnswer: 'Yüzey mıknatıslı PMSM’de tork Iq ile orantılıdır; Id=0 tutmak birim akımda maksimum tork (MTPA) ve en düşük bakır kaybı sağlar. Nominal hızın üzerine çıkmak için Back-EMF bara gerilimine dayandığında negatif Id uygulanarak hava aralığı akısı zayıflatılır.',
      whyAsked: 'Clarke/Park ezberinden öte d-q akımlarının fiziksel anlamını ölçer.',
      options: [
        'Id=0 en düşük bakır kaybıyla maksimum tork sağlar; bara gerilimi sınırında hızı artırmak için negatif Id (alan zayıflatma) uygulanır.',
        'Id her zaman maksimum pozitif tutularak motor soğutulur.',
        'Iq akımı yalnızca manyetik akıyı belirler, tork üretmez.',
        'FOC algoritmasında Id ve Iq sabit DC sayılardır.'
      ],
      correctIndex: 0
    },
    bms: {
      skill: 'BMS', domain: 'Güç Elektroniği',
      q: "CV'nde BMS projeni gördüm. Yüksek gerilimli bir batarya paketini inverter DC barasına bağlarken neden ön şarj (pre-charge) devresi şarttır?",
      keywords: ['on sarj', 'pre-charge', 'inrush', 'demeraj', 'kontaktor', 'kaynak', 'kapasitor'],
      modelAnswer: 'Boş DC bara kapasitörleri ilk anda kısa devre gibi davranır; ana kontaktör doğrudan kapanırsa çok yüksek demeraj akımı kontakları arkla kaynatır. Seri dirençli ön şarj hattı barayı kontrollü doldurduktan sonra ana kontaktör kapanır.',
      whyAsked: 'Yüksek güçlü batarya sistemlerinde elektriksel güvenlik bilincini ölçer.',
      options: [
        'Boş DC bara kapasitörlerinin çekeceği aşırı demeraj akımını sınırlayıp kontaktör kontaklarının kaynaklanmasını önler.',
        'Hücreleri 5 dakikada tam şarj etmek için kullanılır.',
        'Batarya gerilimini iki katına çıkarır.',
        'Sadece soğuk havada hücreleri ısıtır.'
      ],
      correctIndex: 0
    },
    opamp: {
      skill: 'Op-Amp', domain: 'Analog & Ölçüm',
      q: "CV'nde Op-Amp tasarımını gördüm. Yüksek kazançlı bir Op-Amp devresinde çıkışın kapasitif yük sürerken osilasyona (kararsızlığa) girmesinin sebebi nedir ve nasıl çözersin?",
      keywords: ['faz marji', 'kutup', 'kapasitif', 'osilasyon', 'izolasyon direnci', 'r_iso', 'geri besleme'],
      modelAnswer: 'Op-Amp çıkış direnci ile kapasitif yük ek bir kutup oluşturur ve açık çevrim faz marjını eriterek osilasyona yol açar. Çıkışa küçük bir seri izolasyon direnci (R_iso) ve uygun geri besleme kompanzasyonu eklenerek kararlılık geri kazanılır.',
      whyAsked: 'İdeal op-amp formülleri yerine gerçek kararlılık ve faz marjı bilgisini test eder.',
      options: [
        'Çıkış direnci ve kapasitif yük ek kutup oluşturup faz marjını düşürür; seri izolasyon direnci (R_iso) ile kararlılık sağlanır.',
        'Op-Amp besleme gerilimi düşük olduğu için osilasyon olur.',
        'Kapasitif yük her zaman op-amp bant genişliğini artırır.',
        'Geri besleme direncini kısa devre etmek osilasyonu kesin çözer.'
      ],
      correctIndex: 0
    },
    emi: {
      skill: 'EMI / EMC', domain: 'EMC & Güvenilirlik',
      q: "CV'nde EMI/EMC deneyimini gördüm. Ortak mod (CM) gürültü ile diferansiyel mod (DM) gürültü arasındaki fark nedir ve ortak mod şok bobini (CM choke) neden yararlı DC/sinyal akımında doyuma gitmez?",
      keywords: ['ortak mod', 'diferansiyel', 'manyetik aki', 'birbirini goturur', 'doyum', 'sase', 'y kapasitor'],
      modelAnswer: 'DM gürültü gidiş-dönüş hatları arasında zıt yönde, CM gürültü ise her iki hatta aynı yönde akıp şase üzerinden döner. CM şokta faydalı DM akımının iki sargıda ürettiği manyetik akılar zıt yönlü olup birbirini götürdüğü için çekirdek doyuma gitmez; CM gürültüde akılar toplanıp yüksek empedans oluşturur.',
      whyAsked: 'EMI filtre tasarımını ezbere değil manyetik akı fiziğiyle bilip bilmediğini ölçer.',
      options: [
        'Faydalı diferansiyel akımın sargılardaki manyetik akıları birbirini götürdüğü için çekirdek doymaz; aynı yönlü CM gürültüde akılar toplanıp yüksek empedans oluşturur.',
        'CM şok bobini yalnızca DC akımı tamamen engellemek için tasarlanır.',
        'CM ve DM gürültü aynı fiziksel yoldan akar.',
        'CM şok bobininde sadece tek bir sargı bulunur.'
      ],
      correctIndex: 0
    },
    i2c: {
      skill: 'I2C', domain: 'Haberleşme',
      q: "CV'nde I2C haberleşmesini gördüm. I2C hattında pull-up direncini çok büyük veya çok küçük seçersen osiloskopta ne görürsün?",
      keywords: ['pull-up', 'yukselme suresi', 'rc', 'kapasitans', 'open-drain', 'akim', 'vol'],
      modelAnswer: 'I2C open-drain çalışır; pull-up çok büyükse hat kapasitansı ile RC zaman sabiti büyür, yükselme kenarı yuvarlanır ve yüksek hızda iletişim bozulur. Çok küçükse alçak seviyede aşırı akım akar ve VOL eşiği yükselerek lojik 0 bozulur.',
      whyAsked: 'Donanım seviyesi haberleşme hata ayıklama becerisini ölçer.',
      options: [
        'Çok büyük direnç yükselme süresini uzatır (RC gecikmesi); çok küçük direnç aşırı akım çeker ve lojik 0 seviyesini (VOL) bozar.',
        'Pull-up direnci yalnızca I2C adresini belirler.',
        'I2C push-pull çalıştığı için pull-up direncine gerek yoktur.',
        'Direncin büyümesi haberleşme hızını artırır.'
      ],
      correctIndex: 0
    },
    can: {
      skill: 'CAN Bus', domain: 'Haberleşme',
      q: "CV'nde CAN Bus deneyimini gördüm. CAN hattının her iki ucuna neden 120 Ω sonlandırma direnci konur ve ortadaki bir düğüme de 120 Ω koyarsan ne olur?",
      keywords: ['120', 'yansima', 'empedans', '60', 'diferansiyel', 'bozulma', 'sonlandirma'],
      modelAnswer: 'Bükümlü çift kablonun karakteristik empedansı 120 Ω’dur; iki uçtaki sonlandırma sinyal yansımalarını önler ve dominant bit sonrası hattı hızlıca resesif seviyeye çeker. Ortaya ek direnç konursa eşdeğer yük 40 Ω’a düşer, transceiver aşırı yüklenir ve sinyal genliği/yansıması bozulur.',
      whyAsked: 'Sahadaki CAN haberleşme arızalarını fiziksel katman bilgisiyle çözebilmeyi test eder.',
      options: [
        '120 Ω kablo empedansını eşleyip yansımayı önler; ortaya ek direnç eşdeğer empedansı düşürür ve sürücüyü aşırı yükler.',
        'Sonlandırma direnci yalnızca kısa devrede sigorta görevi görür.',
        'Her düğüme 120 Ω koymak sinyal kalitesini artırır.',
        'CAN hattı tek telli olduğu için sonlandırma gerekmez.'
      ],
      correctIndex: 0
    },
    pid: {
      skill: 'PID Kontrol', domain: 'Kontrol',
      q: "CV'nde PID kontrol deneyimini gördüm. Aktüatör doyuma (saturation) girdiğinde integral teriminde oluşan 'integrator windup' nedir ve sistemi nasıl bozar?",
      keywords: ['windup', 'doyum', 'integral', 'asim', 'overshoot', 'anti-windup', 'sinirlama'],
      modelAnswer: 'Çıkış fiziksel sınırda kilitliyken hata devam ettiği için integral terimi büyümeye devam eder; hedefe ulaşıldığında biriken integral hemen boşalamaz ve büyük aşım (overshoot) ile gecikmeli toparlanma oluşur. Çözümü anti-windup (clamping veya back-calculation) kullanmaktır.',
      whyAsked: 'Teorik PID formülünü gerçek fiziksel aktüatör sınırlarıyla uygulayabilmeyi ölçer.',
      options: [
        'Aktüatör doyumdayken integral terimi gereksiz şişer ve büyük aşıma (overshoot) yol açar; anti-windup ile önlenir.',
        'Türev teriminin sıfıra inmesi durumudur.',
        'Sadece açık çevrim sistemlerde görülür.',
        'Oransal kazancı sıfırlayarak kesin çözülür.'
      ],
      correctIndex: 0
    },
    freertos: {
      skill: 'FreeRTOS', domain: 'Gömülü Sistemler',
      q: "CV'nde FreeRTOS deneyimini gördüm. Priority Inversion (öncelik terslenmesi) nedir ve binary semaphore yerine neden mutex tercih edilir?",
      keywords: ['priority inversion', 'oncelik', 'mutex', 'inheritance', 'miras', 'kilit', 'gorev'],
      modelAnswer: 'Düşük öncelikli bir görev ortak kaynağı tutarken orta öncelikli bir görev onu keserse, yüksek öncelikli görev kaynağa erişemeyip bekler. Mutex, Priority Inheritance (öncelik mirası) ile kaynağı tutan düşük öncelikli görevin önceliğini geçici olarak yükseltip bu tıkanmayı önler.',
      whyAsked: 'Gerçek zamanlı aviyonik/gömülü yazılımlarda deterministik zamanlama bilgisini ölçer.',
      options: [
        'Yüksek öncelikli görevin düşük öncelikli görevin tuttuğu kaynak yüzünden orta öncelikli görevce geciktirilmesidir; mutex öncelik mirası ile çözer.',
        'Tüm görevlerin eşit öncelikte çalışmasıdır.',
        'Binary semaphore her zaman mutex’ten daha güvenlidir.',
        'Yalnızca çok çekirdekli sunucularda görülür.'
      ],
      correctIndex: 0
    },
    fpga: {
      skill: 'FPGA', domain: 'Sayısal & FPGA',
      q: "CV'nde FPGA deneyimini gördüm. Farklı saat bölgeleri (Clock Domain Crossing - CDC) arasında tek bitlik bir sinyali doğrudan geçirirsen ne risk oluşur ve nasıl çözersin?",
      keywords: ['metastability', 'cdc', 'iki flip-flop', 'senkronizator', 'setup', 'hold'],
      modelAnswer: 'Setup/hold zaman ihlali nedeniyle alıcı flip-flop kararsız (metastable) duruma düşebilir ve sistemde rastgele mantık hataları çıkar. Tek bitlik kontrol sinyallerinde 2 kademeli flip-flop senkronizatörü, çok bitli verilerde ise Gray-kodlu asenkron FIFO kullanılır.',
      whyAsked: 'Sayısal tasarımda gerçek donanım zamanlama risklerini bilip bilmediğini sınar.',
      options: [
        'Setup/hold ihlaliyle metastability oluşur; tek bitte 2-FF senkronizatör, çok bitte asenkron FIFO kullanılır.',
        'FPGA derleyicisi tüm saat bölgelerini otomatik eşitler.',
        'Yalnızca saat frekansı düşürülerek kesin çözülür.',
        'CDC yalnızca analog girişlerde görülür.'
      ],
      correctIndex: 0
    },
    gatedriver: {
      skill: 'Gate Driver / Bootstrap', domain: 'Güç Elektroniği',
      q: "CV'nde Gate Driver / Bootstrap deneyimini gördüm. Yarım köprüde üst N-MOSFET'i bootstrap ile sürerken neden %100 duty cycle'da sürekli açık tutamazsın?",
      keywords: ['bootstrap', 'alt mosfet', 'sarj', 'uvlo', '100', 'charge pump', 'izole'],
      modelAnswer: 'Bootstrap kondansatörü yalnızca alt anahtar iletime geçip SW düğümünü toprağa çektiğinde şarj olur. %100 duty’de yenilenemediği için kaçak akımlarla boşalır ve UVLO üst MOSFET’i kapatır; çözüm charge pump veya izole beslemedir.',
      whyAsked: 'Yüksek taraf MOSFET sürüşünün temel fiziksel sınırını ölçer.',
      options: [
        'Bootstrap kondansatörü sadece alt anahtar açıkken şarj olur; %100 duty’de boşalır ve UVLO tetiklenir.',
        'Üst MOSFET %100 duty’de ters polarize olur.',
        'Bootstrap diyodu yüksek akımda kısa devre olur.',
        'Alt MOSFET hiçbir zaman iletime geçmez.'
      ],
      correctIndex: 0
    },
    ldo: {
      skill: 'LDO Regülatör', domain: 'Güç Elektroniği',
      q: "CV'nde LDO deneyimini gördüm. 24 V'tan 3,3 V / 1 A elde etmek için neden tek başına LDO seçmezsin; hem verim hem düşük gürültü gerekiyorsa nasıl bir mimari kurarsın?",
      keywords: ['kayip', 'isi', 'watt', 'verim', 'smps', 'buck', 'psrr', 'kaskad'],
      modelAnswer: 'Tek başına LDO (24 - 3,3) × 1 A = 20,7 W ısı harcar ve verim %14’te kalır. Önce Buck SMPS ile 4–5 V seviyesine yüksek verimle inip ardından yüksek PSRR’li bir LDO ile hassas 3,3 V elde etmek hem serin hem düşük gürültülüdür.',
      whyAsked: 'Sistem seviyesi güç mimarisi ve termal bütçe refleksini ölçer.',
      options: [
        'LDO 20,7 W ısı harcar; önce Buck ile ara gerilime inip ardından yüksek PSRR’li LDO ile temiz 3,3 V üretmek en doğrusudur.',
        'LDO 24 V’tan 3,3 V’a %95 verimle iner.',
        'SMPS çıkışı LDO’dan her zaman daha sessizdir.',
        'LDO yalnızca 10 mA altında çalışabilir.'
      ],
      correctIndex: 0
    },
    inverter: {
      skill: 'İnverter / H-Köprüsü', domain: 'Güç Elektroniği',
      q: "CV'nde İnverter / H-Köprüsü çalışmanı gördüm. Aynı koldaki üst ve alt anahtar arasında dead-time (ölü zaman) koymazsan ne olur; çok uzun koyarsan ne zarar görürsün?",
      keywords: ['shoot-through', 'kisa devre', 'body diyot', 'kayip', 'qrr', 'dead-time'],
      modelAnswer: 'Dead-time yetersizse üst ve alt MOSFET aynı anda iletime geçip DC barayı kısa devre eder (shoot-through). Çok uzunsa akım body diyottan akar, iletim kaybı ve Qrr ters toparlanma gürültüsü artar.',
      whyAsked: 'Köprü koruma ve kayıp dengesini bilip bilmediğini test eder.',
      options: [
        'Yetersiz dead-time shoot-through kısa devresine; aşırı uzun dead-time ise body diyot kaybı ve dalga bozulmasına yol açar.',
        'Dead-time yalnızca motorun yönünü değiştirir.',
        'Dead-time sıfır olursa verim %100 olur.',
        'Uzun dead-time kısa devreye neden olur.'
      ],
      correctIndex: 0
    }
  };

  var GENERAL_FALLBACK = [Q_BANK.buck, Q_BANK.mosfet, Q_BANK.kicad, Q_BANK.opamp, Q_BANK.emi, Q_BANK.bms];

  function analyzeCV(cvText) {
    var raw = String(cvText || ''), norm = normalizeText(raw);
    var skills = [], skillIds = [], domMap = {};
    for (var i = 0; i < SKILL_CATALOG.length; i++) {
      var it = SKILL_CATALOG[i];
      if (it.re.test(raw) || it.re.test(norm)) {
        skills.push(it.label);
        skillIds.push(it.id);
        domMap[it.domain] = true;
      }
    }
    var domains = Object.keys(domMap);
    var summaryText = skills.length
      ? skills.length + ' teknik beceri tespit edildi (' + domains.slice(0, 3).join(', ') + '). Pırıl doğrudan bu projelerden soracak.'
      : 'CV metninde belirli EEM anahtar kelimesi yakalanamadı; genel savunma & güç elektroniği sorularıyla başlanacak.';
    return { skills: skills, skillIds: skillIds, domains: domains, summaryText: summaryText };
  }

  function buildCVQuestions(cvText, count) {
    var limit = typeof count === 'number' && count > 0 ? Math.floor(count) : 6;
    var analysis = analyzeCV(cvText);
    var out = [], used = {};

    for (var i = 0; i < analysis.skillIds.length && out.length < limit; i++) {
      var sid = analysis.skillIds[i];
      var q = Q_BANK[sid];
      if (q && !used[sid]) {
        used[sid] = true;
        out.push(Object.assign({ id: 'cv-' + sid, a: q.correctIndex, track: 'cv', lang: 'tr' }, q));
      }
    }
    for (var j = 0; j < GENERAL_FALLBACK.length && out.length < limit; j++) {
      var fq = GENERAL_FALLBACK[j];
      var key = fq.skill;
      if (!used[key]) {
        used[key] = true;
        out.push(Object.assign({ id: 'cv-gen-' + j, a: fq.correctIndex, track: 'cv', lang: 'tr' }, fq));
      }
    }
    return { analysis: analysis, questions: out };
  }

  var TR_SYNONYMS = {
    'emi': ['gurultu', 'parazit', 'radyasyon', 'girisim', 'sinyal boz', 'elektromanyetik', 'bozucu etki'],
    'emc': ['uyumluluk', 'parazit dayanimi', 'gurultu bagisiklik', 'girisim koruma'],
    'dv/dt': ['yavas acil', 'hizli acil', 'gerilim egim', 'voltaj artis hiz', 'gecis hiz', 'ani voltaj', 'dik kenar'],
    'di/dt': ['akim artis hiz', 'ani akim', 'akim egim', 'hizli akim degis'],
    'anahtarlama kaybi': ['isinir', 'isinma', 'kayip', 'verim dus', 'enerji harc', 'sicaklik art', 'switching kayb'],
    'switching loss': ['isinir', 'isinma', 'kayip', 'verim dus', 'enerji harc', 'anahtarlama kayb'],
    'iletim kaybi': ['rds', 'ic direnc', 'akim gecerken isin', 'conduction', 'iletkenlik kayb', 'direncten isin'],
    'rds(on)': ['ic direnc', 'iletim direnc', 'acikken direnc', 'kayip direnc', 'mosfet direnc'],
    'bootstrap': ['ust mosfet', 'kapasitor', 'dolmaz', 'sarj', 'yuksek taraf', 'alt mosfet', 'pompa', 'high side'],
    'uvlo': ['dusuk voltaj', 'gerilim duserse', 'kapatir', 'koruma', 'yetersiz besleme', 'yari acik kalma', 'voltaj yetmez'],
    'shoot-through': ['kisa devre', 'ayni anda', 'cakisma', 'patlar', 'yanar', 'ust alt ayni', 'capraz iletim'],
    'dead time': ['olu zaman', 'bekleme sure', 'gecikme', 'ara sure', 'bosluk birak', 'cakisma onle'],
    'olu zaman': ['dead time', 'bekleme sure', 'gecikme', 'ara sure', 'bosluk birak', 'cakisma onle'],
    'gate direnci': ['kapi direnc', 'rg', 'surucu direnc', 'acma hiz', 'yavaslat', 'sinirla', 'gate resistor'],
    'miller': ['plato', 'durdurma bolge', 'gecikme bolge', 'kapasitans etki', 'cgd', 'parazitik acilma', 'yanlis tetik'],
    'back-emf': ['zit emk', 'ters gerilim', 'hiz', 'dururken sifir', 'donerken uret', 'ters voltaj', 'motor gerilim'],
    'foc': ['sinus', 'vektor', 'alan yonlendir', 'puruzsuz', 'sessiz', 'tork kontrol', 'dq eksen', 'hassas kontrol'],
    'bldc': ['fircasiz', 'komutasyon', 'uc faz', 'motor surucu', 'trapez', 'sargilar'],
    'six-step': ['alti adim', 'trapez', 'kare dalga', 'tork dalgalanma', 'gurultulu calis', 'basit surus'],
    'derating': ['sinirin altinda', 'guvenlik marji', 'omur', 'dayaniklilik', 'stres azalt', 'pay birak', 'tam kapasite kullanma'],
    'snubber': ['sonumle', 'rc devre', 'voltaj pik', 'sivri uc', 'dalgalanma bastir', 'ringing azalt'],
    'ringing': ['salinim', 'titresim', 'dalgalanma', 'osile', 'cinlama', 'voltaj pik'],
    'freewheeling': ['serbest donus', 'akim yolu', 'bobin akim', 'ters voltaj koru', 'diyot yolu', 'flyback diyot'],
    'buck': ['dusurucu', 'voltaj dusur', 'indirici', 'step down'],
    'boost': ['yukseltici', 'voltaj artir', 'cikartici', 'step up'],
    'pwm': ['darbe genislik', 'gorev dongusu', 'ac kapa', 'ortalama voltaj', 'anahtarlama sinyali', 'duty'],
    'duty cycle': ['doluluk oran', 'acik kalma sure', 'gorev cevrim', 'yuzde acik', 'pwm oran'],
    'esr': ['esdeger seri direnc', 'kapasitor direnc', 'kapasitor isin', 'ic direnc', 'dalgalanma gerilim'],
    'dekuplaj': ['decoupling', 'bypass', 'besleme filtre', 'yakin kapasitor', 'ani akim karsila', 'gurultu temizle'],
    'kelvin': ['ayri donus', 'temiz referans', 'source baglanti', 'parazitik enduktans azalt', 'surucu donus'],
    'parazitik enduktans': ['yol uzunlug', 'loop alan', 'halka alan', 'kacak enduktans', 'voltaj sicrama', 'pcb yol'],
    'doyum': ['saturation', 'cekirdek dol', 'induktans dus', 'akim firla', 'manyetik sinir', 'doyma'],
    'cekirdek kaybi': ['core loss', 'histerezis', 'fuko', 'eddy', 'manyetik kayip', 'bobin isin'],
    'termal': ['sogutma', 'sogutucu', 'heatsink', 'isi yay', 'sicaklik', 'junction', 'termal direnc', 'termal macun'],
    'ocp': ['asiri akim', 'akim sinir', 'akim koruma', 'kisa devre koru', 'akimi kes'],
    'ovp': ['asiri gerilim', 'yuksek voltaj koru', 'voltaj sinir', 'gerilim yukselirse'],
    'soft start': ['yumusak basla', 'yavas kalkis', 'ani akim onle', 'inrush azalt', 'kademeli artir'],
    'shunt': ['sant', 'akim olc', 'dusuk direnc', 'voltaj dusumu', 'akim algila'],
    'galvanik izolasyon': ['izole', 'toprak ayir', 'optokuplor', 'trafo', 'guvenlik bariyer', 'fiziksel baglanti yok'],
    'tvs': ['ani voltaj bastir', 'surge', 'esd', 'yildirim', 'pik koruma', 'diyot koruma'],
    'ripple': ['dalgalanma', 'titreme', 'cikis salinim', 'duzgun degil', 'filtreleme'],
    'zvs': ['sifir gerilim', 'yumusak anahtarlama', 'soft switching', 'voltaj sifirken ac'],
    'mil-std': ['askeri standart', 'savunma standart', 'zorlu ortam', 'sicaklik sok', 'titresim testi', 'dayanim'],
    'mtbf': ['ariza arasi sure', 'guvenilirlik', 'omur hesabi', 'bozulma sure', 'dayaniklilik'],
    'can bus': ['haberlesme', 'diferansiyel hat', 'gurultuye dayanikli', 'arac agi', 'iki tel', 'sonlandirma direnc'],
    'pid': ['geri besleme', 'hata duzelt', 'oransal', 'integral', 'turev', 'kararlilik', 'asim']
  };

  var TR_STOP_WORDS = new Set([
    've', 'veya', 'ile', 'icin', 'gibi', 'ama', 'fakat', 'ancak', 'bu', 'su', 'o',
    'bir', 'iki', 'cok', 'az', 'daha', 'en', 'da', 'de', 'ki', 'mi', 'mu',
    'olan', 'olarak', 'ise', 'ya', 'yani', 'hem', 'her', 'sey', 'kadar', 'sonra',
    'once', 'gore', 'uzere', 'tarafindan', 'var', 'yok', 'olur', 'olmaz', 'eder',
    'etmek', 'yapmak', 'yapar', 'bunu', 'buna', 'bunun', 'onun', 'biz',
    'ben', 'sen', 'siz', 'onlar', 'mesela', 'ornegin', 'iste', 'aslinda'
  ]);

  var CAUSAL_MARKERS = [
    'cunku', 'bu yuzden', 'dolayisiyla', 'sonucunda', 'neden olur', 'sebep olur',
    'boylece', 'olmazsa', 'aksi halde', 'yoksa', 'artarsa', 'azalirsa', 'duserse',
    'yukselirse', 'engeller', 'onler', 'korur', 'saglar', 'etkiler', 'artirir',
    'azaltir', 'dusurur', 'icin', 'ama', 'fakat', 'ancak', 'farkli olarak',
    'karsin', 'ragmen', 'denge', 'odunlesim', 'trade off'
  ];

  function normalizeTr(text) {
    if (!text || typeof text !== 'string') return '';
    return text
      .replace(/İ/g, 'i').replace(/I/g, 'i').replace(/ı/g, 'i')
      .replace(/Ğ/g, 'g').replace(/ğ/g, 'g')
      .replace(/Ü/g, 'u').replace(/ü/g, 'u')
      .replace(/Ş/g, 's').replace(/ş/g, 's')
      .replace(/Ö/g, 'o').replace(/ö/g, 'o')
      .replace(/Ç/g, 'c').replace(/ç/g, 'c')
      .toLowerCase()
      .replace(/\u0307/g, '')
      .replace(/[^a-z0-9/+\-\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function tokenizeGentle(normText) {
    if (!normText) return [];
    return normText
      .replace(/[/+\-]/g, ' ')
      .split(/\s+/)
      .filter(function (w) { return w.length >= 2 && !TR_STOP_WORDS.has(w); });
  }

  function getStem(word) {
    return word.length > 5 ? word.slice(0, 5) : word;
  }

  function getSynonymsForKeyword(normKw) {
    var collected = new Set();
    var kwPlain = normKw.replace(/[/+\-]/g, ' ').replace(/\s+/g, ' ').trim();
    var keys = Object.keys(TR_SYNONYMS);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var synList = TR_SYNONYMS[key];
      var normKey = normalizeTr(key);
      var keyPlain = normKey.replace(/[/+\-]/g, ' ').replace(/\s+/g, ' ').trim();
      var directKeyMatch =
        normKw === normKey ||
        kwPlain === keyPlain ||
        (normKey.length >= 3 && (normKw.indexOf(normKey) !== -1 || normKey.indexOf(normKw) !== -1)) ||
        (keyPlain.length >= 3 && (kwPlain.indexOf(keyPlain) !== -1 || keyPlain.indexOf(kwPlain) !== -1));
      if (directKeyMatch) {
        collected.add(normKey);
        collected.add(keyPlain);
        for (var j = 0; j < synList.length; j++) collected.add(normalizeTr(synList[j]));
      }
    }
    return Array.from(collected).filter(Boolean);
  }

  function matchesPhrase(normAnswer, answerPlain, answerTokens, phrase) {
    if (!phrase) return false;
    var phrasePlain = phrase.replace(/[/+\-]/g, ' ').replace(/\s+/g, ' ').trim();
    if (normAnswer.indexOf(phrase) !== -1 || answerPlain.indexOf(phrasePlain) !== -1) return true;
    var phraseTokens = tokenizeGentle(phrasePlain);
    if (!phraseTokens.length) return false;
    return phraseTokens.every(function (pt) {
      var stem = getStem(pt);
      return answerTokens.some(function (at) {
        return at.indexOf(stem) === 0 || (at.length >= 4 && pt.indexOf(at) === 0);
      });
    });
  }

  function evaluateTextAnswer(question, userAnswer) {
    var q = question || {};
    var keywords = Array.isArray(q.keywords) ? q.keywords.filter(Boolean) : [];
    var modelText = q.modelAnswer || q.expectedAnswer || q.answer || '';

    var normAnswer = normalizeTr(userAnswer);
    var answerPlain = normAnswer.replace(/[/+\-]/g, ' ').replace(/\s+/g, ' ').trim();
    var answerTokens = tokenizeGentle(normAnswer);

    if (!normAnswer || normAnswer.length < 3 || answerTokens.length === 0) {
      return {
        score: 0,
        keywordScore: 0,
        modelOverlapScore: 0,
        depthScore: 0,
        matchedKeywords: [],
        missingKeywords: keywords.slice(),
        feedback: 'Henüz bir yanıt algılanmadı. Teknik terimleri hatırlamasan bile kendi cümlelerinle mantığını anlatmayı deneyebilirsin.'
      };
    }

    var matchedKeywords = [];
    var missingKeywords = [];
    var directTermHits = 0;

    for (var i = 0; i < keywords.length; i++) {
      var kw = keywords[i];
      var normKw = normalizeTr(kw);
      if (matchesPhrase(normAnswer, answerPlain, answerTokens, normKw)) {
        matchedKeywords.push(kw);
        directTermHits += 1;
        continue;
      }
      var synonyms = getSynonymsForKeyword(normKw);
      var isSynonymHit = synonyms.some(function (syn) {
        return matchesPhrase(normAnswer, answerPlain, answerTokens, syn);
      });
      if (isSynonymHit) matchedKeywords.push(kw);
      else missingKeywords.push(kw);
    }

    var totalKw = keywords.length;
    var matchedCount = matchedKeywords.length;
    var kwRatio = totalKw > 0 ? matchedCount / totalKw : 0;

    var normModel = normalizeTr(modelText);
    var modelTokens = Array.from(new Set(tokenizeGentle(normModel)));
    var modelOverlapScore = 0;

    if (modelTokens.length > 0) {
      var overlapHits = 0;
      var answerStems = new Set(answerTokens.map(getStem));
      for (var m = 0; m < modelTokens.length; m++) {
        var mt = modelTokens[m];
        var mStem = getStem(mt);
        if (answerStems.has(mStem)) {
          overlapHits += 1;
          continue;
        }
        var syns = getSynonymsForKeyword(mt);
        if (syns.some(function (syn) { return matchesPhrase(normAnswer, answerPlain, answerTokens, syn); })) {
          overlapHits += 0.85;
        }
      }
      var rawOverlap = overlapHits / Math.min(modelTokens.length, 14);
      modelOverlapScore = Math.min(100, Math.round(rawOverlap * 100));
    } else {
      modelOverlapScore = Math.round(kwRatio * 100);
    }

    var isIrrelevant =
      (totalKw > 0 && matchedCount === 0 && modelOverlapScore < 18) ||
      (totalKw === 0 && modelOverlapScore < 18);

    if (isIrrelevant) {
      var lowScore = Math.min(18, Math.round(modelOverlapScore * 0.7));
      return {
        score: lowScore,
        keywordScore: 0,
        modelOverlapScore: modelOverlapScore,
        depthScore: 0,
        matchedKeywords: [],
        missingKeywords: keywords.slice(),
        feedback: 'Cevabın sorunun temel odağından biraz uzak kalmış. Önce devrede veya sistemde fiziksel olarak ne olduğunu adım adım düşünerek tekrar deneyebilirsin.'
      };
    }

    var causalHits = CAUSAL_MARKERS.filter(function (cm) { return answerPlain.indexOf(cm) !== -1; }).length;
    var wordCount = answerPlain.split(/\s+/).filter(Boolean).length;
    var lengthPoints = wordCount >= 22 ? 40 : wordCount >= 12 ? 30 : wordCount >= 6 ? 18 : 8;
    var causalPoints = Math.min(45, causalHits * 15);
    var termPoints = Math.min(15, directTermHits * 7);
    var depthScore = Math.min(100, lengthPoints + causalPoints + termPoints);

    var keywordScore = 0;
    if (totalKw > 0) {
      if (matchedCount === 0) {
        keywordScore = Math.min(35, Math.round(modelOverlapScore * 0.5));
      } else if (matchedCount === 1 && totalKw > 1) {
        keywordScore = Math.min(60, 48 + (directTermHits > 0 ? 6 : 0) + Math.round(kwRatio * 12));
      } else {
        keywordScore = Math.min(100, Math.round(52 + kwRatio * 48));
      }
    } else {
      keywordScore = modelOverlapScore;
    }

    var score = Math.round(keywordScore * 0.58 + modelOverlapScore * 0.22 + depthScore * 0.20);

    if (totalKw > 1 && matchedCount === 1) {
      var target = 46 + Math.round(modelOverlapScore * 0.06 + depthScore * 0.06);
      score = Math.max(45, Math.min(58, target));
    } else if (matchedCount >= 2) {
      var hasStrongTechAndCausal =
        directTermHits >= 1 &&
        causalHits >= 1 &&
        (kwRatio >= 0.65 || matchedCount >= 3);
      if (hasStrongTechAndCausal) {
        var bonus = Math.min(15, directTermHits * 4 + causalHits * 3 + Math.round(kwRatio * 6));
        score = Math.max(85, Math.min(100, Math.max(score, 82 + bonus)));
      } else {
        var colloquialBase =
          65 +
          Math.min(12, (matchedCount - 1) * 5) +
          Math.round(depthScore * 0.06) +
          Math.round(modelOverlapScore * 0.04);
        score = Math.max(65, Math.min(85, Math.max(score, colloquialBase)));
      }
    } else if (totalKw === 1 && matchedCount === 1) {
      score = directTermHits >= 1 && causalHits >= 1
        ? Math.max(86, Math.min(100, score + 10))
        : Math.max(70, Math.min(85, score + 8));
    }

    score = Math.max(0, Math.min(100, score));

    var missingPreview = missingKeywords.slice(0, 2).join(', ');
    var feedback = '';
    if (score >= 85) {
      feedback = missingKeywords.length === 0
        ? 'Harika bir cevap! Hem fiziksel mantığı neden-sonuç ilişkisiyle net kurmuşsun hem de teknik terminolojiyi yerli yerinde kullanmışsın.'
        : 'Çok güçlü bir anlatım, temel mantığı ve teknik dili iyi yakalamışsın. Cevabını kusursuzlaştırmak için "' + missingPreview + '" noktasına da kısaca değinebilirsin.';
    } else if (score >= 65) {
      feedback = missingKeywords.length > 0
        ? 'Mantığı gayet doğru kurmuşsun, günlük dille olayı net anlatabilmen çok değerli. Mülakatta bir adım öne çıkmak için "' + missingPreview + '" kavramlarını da ekleyip neden-sonuç bağını güçlendirebilirsin.'
        : 'Temel mantığı doğru ve anlaşılır şekilde açıklamışsın. Anlatımına birkaç teknik terim ve neden-sonuç bağlantısı eklersen çok daha etkileyici olur.';
    } else if (score >= 45) {
      feedback = missingKeywords.length > 0
        ? 'Güzel bir başlangıç, işin önemli bir parçasını doğru yakalamışsın. Cevabını zenginleştirmek için "' + missingPreview + '" konularının sistemi nasıl etkilediğini de ekleyebilirsin.'
        : 'Doğru yoldasın, temel fikre temas etmişsin. Olayın neden gerçekleştiğini ve sonucunu biraz daha açarak cevabını güçlendirebilirsin.';
    } else {
      feedback = missingKeywords.length > 0
        ? 'Fena değil ama biraz daha detay gerekiyor. "' + missingPreview + '" kavramlarının devredeki etkisini kendi cümlelerinle anlatmayı dene.'
        : 'Konuya ucundan değinmişsin ama temel mekanizma tam oturmamış. Adım adım "ne olursa ne değişir" diye düşünerek tekrar anlatabilirsin.';
    }

    return {
      score: score,
      keywordScore: keywordScore,
      modelOverlapScore: modelOverlapScore,
      depthScore: depthScore,
      matchedKeywords: matchedKeywords,
      missingKeywords: missingKeywords,
      feedback: feedback
    };
  }

  return {
    SKILL_CATALOG: SKILL_CATALOG,
    TR_SYNONYMS: TR_SYNONYMS,
    extractTextFromBuffer: extractTextFromBuffer,
    analyzeCV: analyzeCV,
    buildCVQuestions: buildCVQuestions,
    evaluateTextAnswer: evaluateTextAnswer
  };
}));
