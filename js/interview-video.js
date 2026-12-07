/**
 * PirilVideoInterview — Pırıl Görüntülü Mülakat Odası Motoru
 * 4 Paket (Savunma Sanayi, Güç Sistemleri, Elektrik Motorları, CV'ne Özel) — tamamı şimdilik ücretsiz (proReady: true).
 * Çok dilli şema (TR aktif, EN/DE yakında), hibrit stüdyo MP3 + tr-TR TTS seslendirme ve SpeechRecognition desteği.
 */
(function (root, factory) {
  'use strict';
  var api = factory(typeof globalThis !== 'undefined' ? globalThis : root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilVideoInterview = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function (root) {
  'use strict';

  var LANGUAGES = [
    { id: 'tr', label: 'Türkçe', active: true },
    { id: 'en', label: 'English (Yakında)', active: false },
    { id: 'de', label: 'Deutsch (Yakında)', active: false }
  ];

  var TRACKS = [
    { id: 'savunma', title: 'Savunma Sanayi Genel', desc: 'Derating, MIL-STD-461/810, FMEA, Watchdog ve karma sinyal PCB.', free: true, proReady: true },
    { id: 'guc',     title: 'Güç Sistemleri & Güç Elektroniği', desc: 'Buck CCM/DCM, Bootstrap, Gate direnci/EMI, Dead-time, Flyback, BMS, LDO ve termal.', free: true, proReady: true },
    { id: 'motor',   title: 'Elektrik Motorları & Sürücüler', desc: 'BLDC trapez vs FOC, Back-EMF, rejeneratif frenleme, V/f, Hall/enkoder ve tork.', free: true, proReady: true },
    { id: 'cv',      title: "CV'ne Özel Mülakat", desc: 'CV dosyanı (.pdf/.txt) veya metnini yükle; Pırıl kendi projelerinden sorsun.', free: true, proReady: true }
  ];

  var AUDIO_MAP = {
    intro: 'audio/tr/piril_intro.mp3',
    outro: 'audio/tr/piril_outro.mp3',
    guc_03: 'audio/tr/piril_guc_1.mp3',
    motor_01: 'audio/tr/piril_motor_1.mp3'
  };

  var QUESTIONS = {
    savunma: [
      {
        id: 'savunma_01', track: 'savunma', lang: 'tr', audioKey: 'savunma_01',
        q: 'Savunma sanayi elektronik kartlarında bileşen "derating" (değer düşürme) uygulamasının temel amacı nedir?',
        options: [
          'Bileşenleri anma gerilim, akım ve sıcaklık sınırlarının altında çalıştırarak MTBF ve saha güvenilirliğini artırmak',
          'Maliyeti düşürmek için daha düşük toleranslı parça seçmek',
          'PCB boyutunu küçültmek için bakır kalınlığını azaltmak',
          'Lehimleme sıcaklığını düşürmek'
        ],
        a: 0, keywords: ['derating', 'mtbf', 'guvenilirlik', 'gerilim', 'sicaklik', 'stres'],
        modelAnswer: 'Derating, bileşenleri anma sınırlarının (%50-70 gerilim, 25-40 °C jonksiyon marjı) altında çalıştırarak elektriksel ve termal stresi azaltır, MTBF ömrünü ciddi biçimde uzatır.',
        whyAsked: 'Askeri standartlarda uzun ömürlü ve güvenilir donanım tasarlama bilincini ölçer.'
      },
      {
        id: 'savunma_02', track: 'savunma', lang: 'tr', audioKey: 'savunma_02',
        q: 'MIL-STD-461 uyumluluğu hedeflenen bir güç kartında iletim yoluyla yayılan (CE102) gürültüyü bastırmak için ilk kritik adım hangisidir?',
        options: [
          'Yüksek di/dt sıcak döngü alanlarını küçültüp giriş hattına uygun ortak mod (CM) ve diferansiyel mod (DM) EMI filtresi eklemek',
          'Kartın ortasına yalnızca tek bir büyük elektrolitik kondansatör koymak',
          'Anahtarlama frekansını rastgele 10 MHz üzerine çıkarmak',
          'Şasi toprağını tamamen izole bırakmak'
        ],
        a: 0, keywords: ['mil-std-461', 'ce102', 'ortak mod', 'diferansiyel', 'emi', 'dongu'],
        modelAnswer: 'Önce gürültü kaynağındaki sıcak anahtarlama döngüsü küçültülür, ardından giriş hattına CM şok bobini ve X/Y kondansatörlü kademeli EMI filtresi eklenir.',
        whyAsked: 'EMI problemlerini test odasında yamamak yerine tasarımda çözebilme refleksini test eder.'
      },
      {
        id: 'savunma_03', track: 'savunma', lang: 'tr', audioKey: 'savunma_03',
        q: 'Görev kritik bir motor kontrolcüsünde harici donanımsal Watchdog (WDT) kullanmanın dahili yazılımsal zamanlayıcıya göre en büyük avantajı nedir?',
        options: [
          'MCU saat kaynağı dursa veya işlemci kilitlense bile bağımsız osilatörüyle sistemi donanımsal olarak güvenli duruma çekip sıfırlayabilmesi',
          'PWM çözünürlüğünü iki katına çıkarması',
          'ADC gürültüsünü filtrelemesi',
          'Kod boyutunu küçültmesi'
        ],
        a: 0, keywords: ['watchdog', 'kilitlenme', 'bagimsiz saat', 'guvenli durum', 'reset'],
        modelAnswer: 'Harici watchdog kendi bağımsız saatine sahiptir; MCU kilitlense veya ana osilatör dursa bile güç katını kesip sistemi güvenle yeniden başlatır.',
        whyAsked: 'Donanım-yazılım güvenlik sınırını kavrayıp kavramadığını ölçer.'
      },
      {
        id: 'savunma_04', track: 'savunma', lang: 'tr', audioKey: 'savunma_04',
        q: 'Karma sinyalli (yüksek güçlü anahtarlama + hassas ADC) bir PCB’de topraklama stratejisinde en yaygın doğru yaklaşım nedir?',
        options: [
          'Kesintisiz ortak bir referans GND düzlemi tutup analog ve güç bölgelerini yerleşimle fiziksel olarak ayırmak',
          'GND düzlemini her bileşenin altından yarıklarla bölmek',
          'Tüm toprakları uzun ince yıldız kablolarla çekmek',
          'Güç dönüş akımını ADC referans pininin altından geçirmek'
        ],
        a: 0, keywords: ['toprak duzlemi', 'donus akimi', 'yerlesim', 'karma sinyal'],
        modelAnswer: 'Yüksek frekanslı dönüş akımı hattın hemen altından akar; kesintisiz GND düzlemi tutup bölgeleri yerleşimle ayırmak ortak empedans kuplajını önler.',
        whyAsked: 'Ezber bilgi yerine elektromanyetik geri dönüş yolu fiziğini sınar.'
      },
      {
        id: 'savunma_05', track: 'savunma', lang: 'tr', audioKey: 'savunma_05',
        q: 'Teslimata 3 gün kala -40 °C sıcaklık testinde kartın bazen açılmadığını fark ettin. İlk mühendislik yaklaşımın ne olur?',
        options: [
          'Durumu şeffafça bildirip düşük sıcaklıkta ESR artışı, kristal başlama marjı ve güç açılış sırasını osiloskopla kök neden analizine almak',
          'Oda sıcaklığında çalıştığı için raporu kapatmak',
          'Kök neden bakmadan tüm kondansatörleri rastgele büyütmek',
          'Yazılımda açılış gecikmesini 10 saniyeye çıkarmak'
        ],
        a: 0, keywords: ['kok neden', 'esr', 'osilator', 'seffaf', 'osiloskop'],
        modelAnswer: 'Ekibi şeffafça bilgilendirir, soğukta artan kondansatör ESR’si, kristal başlama süresi ve brown-out eşiklerini osiloskopla ölçerek kalıcı çözüm üretirim.',
        whyAsked: 'Kriz anında mühendislik etiği ve sistematik hata ayıklama refleksini ölçer.'
      },
      {
        id: 'savunma_06', track: 'savunma', lang: 'tr', audioKey: 'savunma_06',
        q: 'FMEA analizinde "Tek Nokta Arıza" (Single Point of Failure) nasıl ele alınır?',
        options: [
          'Kritik fonksiyonlarda yedeklilik (redundancy), fail-safe durum tasarımı ve bağımsız donanım korumalarıyla risk düşürülür',
          'Yazılıma try-catch ekleyerek tamamen giderilir',
          'Testte arıza çıkmazsa analizden silinir',
          'Yedeklilikten her koşulda kaçınılır'
        ],
        a: 0, keywords: ['fmea', 'tek nokta', 'yedeklilik', 'fail-safe', 'koruma'],
        modelAnswer: 'Tek bir arızanın tüm görevi düşürmemesi için donanımsal yedeklilik, bağımsız OVP/OCP korumaları ve deterministik güvenli mod tasarlanır.',
        whyAsked: 'Sistem güvenliği ve arıza senaryoları karşısındaki yaklaşımı değerlendirir.'
      }
    ],

    guc: [
      {
        id: 'guc_03', track: 'guc', lang: 'tr', audioKey: 'guc_03',
        q: 'Güç elektroniği tasarımında, bir MOSFET kapı direncini (Rg) büyütürsen anahtarlama kayıpları ve elektromanyetik gürültü (EMI) nasıl etkilenir?',
        options: [
          'Anahtarlama yavaşlar; dv/dt ve EMI azalır ancak anahtarlama kaybı artar',
          'Hem EMI hem de anahtarlama kaybı aynı anda sıfırlanır',
          'İletim direnci Rds(on) doğrudan azalır',
          'Yalnızca maksimum drenaj gerilimi değişir'
        ],
        a: 0, keywords: ['rg', 'anahtarlama kaybi', 'emi', 'dv/dt', 'miller', 'yavas'],
        modelAnswer: 'Büyük Rg gate kapasitanslarının şarj/deşarjını yavaşlatır; bu sayede dv/dt ve EMI düşer ama geçiş süresi uzadığı için anahtarlama kaybı artar.',
        whyAsked: 'Verim ile EMC arasındaki temel donanım ödünleşimini ölçer.'
      },
      {
        id: 'guc_01', track: 'guc', lang: 'tr', audioKey: 'guc_01',
        q: 'Asenkron bir Buck dönüştürücü hafif yükte CCM’den DCM’ye geçtiğinde çıkış gerilimi ve kontrol döngüsü açısından ne değişir?',
        options: [
          'Bobin akımı sıfıra düşer, Vout/Vin oranı yüke bağımlı hale gelir ve güç katı 1. derece baskın kutuplu davranışa kayar',
          'Çıkış gerilimi her zaman Vin × D sabit kalır',
          'Bobin akımı negatife iner',
          'Anahtarlama kaybı sonsuza gider'
        ],
        a: 0, keywords: ['buck', 'ccm', 'dcm', 'hafif yuk', 'bobin akimi', 'kontrol'],
        modelAnswer: 'Yük kritik sınırın altına inince diyot ters akımı engeller ve bobin akımı sıfırda bekler; kazanç yüke bağımlı olur ve faz marjı değişir.',
        whyAsked: 'Dönüştürücü çalışma modlarını ve kapalı çevrim kararlılığını ölçer.'
      },
      {
        id: 'guc_02', track: 'guc', lang: 'tr', audioKey: 'guc_02',
        q: 'Yarım köprü sürücüde üst N-MOSFET için Bootstrap devresi kullanıldığında neden %100 duty cycle’da sürekli iletim sağlanamaz?',
        options: [
          'Bootstrap kondansatörü sadece alt MOSFET iletimdeyken şarj olabilir; %100 duty’de boşalır ve UVLO üst MOSFET’i kapatır',
          'Bootstrap diyodu yüksek frekansta kısa devre olur',
          'Üst MOSFET’in Vth gerilimi sıfırlanır',
          'Sürücü entegresi yalnızca sinüs dalga ile çalışır'
        ],
        a: 0, keywords: ['bootstrap', 'high-side', '100', 'alt mosfet', 'uvlo', 'sarj'],
        modelAnswer: 'Bootstrap kondansatörü yalnızca alt anahtar SW düğümünü toprağa çektiğinde şarj olur. Sürekli %100 duty’de charge pump veya izole güç kaynağı gerekir.',
        whyAsked: 'Yüksek taraf MOSFET sürüşünün temel fiziksel kısıtını test eder.'
      },
      {
        id: 'guc_04', track: 'guc', lang: 'tr', audioKey: 'guc_04',
        q: 'Yarım köprü güç katında ölü zamanın (dead-time) çok kısa veya çok uzun seçilmesi hangi problemlere yol açar?',
        options: [
          'Çok kısa dead-time shoot-through kısa devresine; çok uzun dead-time ise body diyot kaybı ve Qrr gürültüsüne yol açar',
          'Çok kısa dead-time verimi artırır',
          'Dead-time yalnızca motor yönünü belirler',
          'Uzun dead-time giriş kondansatörünü patlatır'
        ],
        a: 0, keywords: ['dead-time', 'shoot-through', 'body diyot', 'qrr', 'kayip'],
        modelAnswer: 'Yetersiz ölü zamanda üst ve alt anahtar aynı anda iletip DC barayı kısa devre eder; gereğinden uzun ölü zamanda akım body diyottan akıp kayıp ve Qrr EMI üretir.',
        whyAsked: 'Köprü koruma ile kayıp mekanizmalarını birlikte analiz edebilmeyi ölçer.'
      },
      {
        id: 'guc_05', track: 'guc', lang: 'tr', audioKey: 'guc_05',
        q: 'Flyback dönüştürücüde primer MOSFET kapandığında oluşan yüksek Vds sıçramasının kaynağı nedir ve RCD snubber bunu nasıl sınırlar?',
        options: [
          'Kaynak trafonun kaçak endüktansındaki (L_lk) enerjidir; RCD kelepçe bunu kondansatöre aktarıp dirençte sönümler',
          'Kaynak çıkış kondansatörünün büyük olmasıdır',
          'RCD devresi gate pinine bağlanıp frekansı düşürür',
          'Kaynak sadece primer DC direncidir'
        ],
        a: 0, keywords: ['flyback', 'kacak enduktans', 'rcd', 'snubber', 'vds'],
        modelAnswer: 'Sekondere kuple olmayan kaçak endüktanstaki enerji Vds sıçraması üretir; RCD clamp bu enerjiyi sönümleyip MOSFET’i güvenli bölgede tutar.',
        whyAsked: 'İzole SMPS tasarımında trafo parazitiklerinin etkisini ölçer.'
      },
      {
        id: 'guc_06', track: 'guc', lang: 'tr', audioKey: 'guc_06',
        q: 'Yüksek gerilimli bir batarya paketinde (BMS) ön şarj (pre-charge) devresi ve hücre dengeleme neden gereklidir?',
        options: [
          'Ön şarj boş DC bara kapasitörlerinin kontaktörü kaynaklamasını önler; balans seri hücreler arası gerilim farkını giderir',
          'Ön şarj hücreleri hızlı şarj eder; balans voltajı iki katına çıkarır',
          'Ön şarj yalnızca soğuk havada ısıtma içindir',
          'Pasif balans enerjiyi %100 verimle aktarır'
        ],
        a: 0, keywords: ['bms', 'on sarj', 'kontaktor', 'inrush', 'balans'],
        modelAnswer: 'Ön şarj direnci boş DC baradaki demeraj akımını sınırlayıp kontaktörü korur; hücre dengeleme ise en zayıf/dolu hücrenin paketi erken kesmesini önler.',
        whyAsked: 'BMS yüksek güç güvenliği ve hücre yönetimi bilgisini ölçer.'
      },
      {
        id: 'guc_07', track: 'guc', lang: 'tr', audioKey: 'guc_07',
        q: 'Hassas bir RF/ADC hattında yüksek verim ve çok düşük gürültü aynı anda istendiğinde LDO ve SMPS nasıl birleştirilir?',
        options: [
          'Önce SMPS ile hedef gerilimin biraz üzerine verimli inilir, ardından yüksek PSRR’li bir LDO ile ripple bastırılır',
          '28 V’tan 3,3 V’a tek başına LDO ile inmek en verimli çözümdür',
          'SMPS çıkışı LDO’dan her zaman daha temizdir',
          'LDO yalnızca AC gerilimi DC’ye çevirir'
        ],
        a: 0, keywords: ['ldo', 'smps', 'psrr', 'verim', 'ripple'],
        modelAnswer: 'SMPS ön regülasyonu yüksek verim sağlar, arkasındaki düşük düşümlü yüksek PSRR LDO ise anahtarlama gürültüsünü temizler.',
        whyAsked: 'Sistem seviyesinde güç mimarisi optimizasyonunu sınar.'
      },
      {
        id: 'guc_08', track: 'guc', lang: 'tr', audioKey: 'guc_08',
        q: 'MOSFET Rds(on) direncinin sıcaklıkla artmasının (pozitif sıcaklık katsayısı) paralel bağlantı ve termal tasarım üzerindeki etkisi nedir?',
        options: [
          'Paralel MOSFET’lerde statik akım paylaşımına yardım eder, ancak tek elemanda ısındıkça kayıp arttığından Tj marjı dikkatle hesaplanmalıdır',
          'Sıcaklık arttıkça Rds(on) düşer, soğutucu gerekmez',
          'Paralel bağlantıda akımın tek MOSFET’te toplanmasına yol açar',
          'Termal direnç yalnızca ortam sıcaklığını belirler'
        ],
        a: 0, keywords: ['rds', 'sicaklik', 'paralel', 'tj', 'termal kacak'],
        modelAnswer: 'Pozitif sıcaklık katsayısı tam iletimde paralel MOSFET’ler arasında akım paylaşımını dengeler; fakat yetersiz soğutmada P = I²·Rds(on)(Tj) artışı termal kaçağa gidebilir.',
        whyAsked: 'Yarı iletken fiziğini gerçek termal tasarım hesabı ile bağdaştırabilmeyi ölçer.'
      }
    ],

    motor: [
      {
        id: 'motor_01', track: 'motor', lang: 'tr', audioKey: 'motor_01',
        q: 'Fırçasız doğru akım motorlarında klasik 6-adım trapez sürme ile Alan Yönlendirmeli Kontrol (FOC) arasındaki temel fark nedir?',
        options: [
          'Trapez sürme 2 fazı sürer ve komütasyonda tork dalgalanması oluşturur; FOC Clarke/Park ile d-q ekseninde sürekli kontrol ederek pürüzsüz tork ve yüksek verim sağlar',
          'FOC yalnızca fırçalı DC motorlarda çalışır',
          'Trapez sürme FOC’tan daha sessizdir',
          'FOC akım ve rotor açısı bilgisine ihtiyaç duymaz'
        ],
        a: 0, keywords: ['bldc', 'trapez', 'foc', 'clarke', 'park', 'tork dalgalanmasi', 'verim'],
        modelAnswer: 'Trapez sürüş basittir ama 60° adımlı komütasyonda tork dalgalanması ve ses üretir. FOC ise 3 faz akımını d-q ekseninde sürekli kontrol ederek pürüzsüz tork ve yüksek verim sunar.',
        whyAsked: 'Motor kontrol mimarileri arasındaki fiziksel ve performans farklarını ölçer.'
      },
      {
        id: 'motor_02', track: 'motor', lang: 'tr', audioKey: 'motor_02',
        q: 'Sensörsüz BLDC sürücüde Back-EMF sıfır geçiş (zero-crossing) tespiti neden duruşta ve çok düşük hızda çalışmaz?',
        options: [
          'Back-EMF rotor hızıyla orantılıdır; duruşta sıfır olduğundan önce hizalama ve açık çevrim rampa ile motor hızlandırılır',
          'Back-EMF duruşta sonsuza çıkar',
          'PWM frekansı sıfıra düştüğü için çalışmaz',
          'Stator direnci duruşta sonsuzdur'
        ],
        a: 0, keywords: ['back-emf', 'sifir gecis', 'dusuk hiz', 'rampa', 'acik cevrim'],
        modelAnswer: 'Zıt EMK (e = Ke·ω) hız sıfırken oluşmaz. Kalkışta rotor bilinen konuma hizalanır, açık çevrim rampayla hızlandırılır ve Back-EMF okunabilir olunca kapalı çevrime geçilir.',
        whyAsked: 'Sensörsüz motor kontrolünün pratik kalkış kısıtını bilip bilmediğini sınar.'
      },
      {
        id: 'motor_03', track: 'motor', lang: 'tr', audioKey: 'motor_03',
        q: 'H-köprüsü veya 3 fazlı inverterde rejeneratif frenleme sırasında DC bara gerilimi neden hızla yükselebilir ve sürücüyü nasıl korursun?',
        options: [
          'Motor jeneratör gibi çalışıp kinetik enerjiyi DC baraya geri basar; güç kaynağı enerjiyi ememiyorsa bara gerilimi fırlar, fren direnci (braking chopper) veya batarya emilimi ile sınırlanır',
          'Frenlemede tüm enerji motor sargısında anında yok olur',
          'DC bara gerilimi frenlemede sıfıra düşer',
          'Sadece giriş sigortasını büyütmek yeterlidir'
        ],
        a: 0, keywords: ['rejeneratif', 'dc bara', 'jenerator', 'fren direnci', 'chopper', 'ovp'],
        modelAnswer: 'Yavaşlayan motorun kinetik enerjisi DC bara kapasitörlerine akar. Tek yönlü güç kaynağı bunu ememezse bara gerilimi MOSFET anma sınırını aşabilir; braking chopper + fren direnci ve OVP şarttır.',
        whyAsked: 'Gerçek motor sürücülerde en sık MOSFET yakan rejenerasyon fiziğini ölçer.'
      },
      {
        id: 'motor_04', track: 'motor', lang: 'tr', audioKey: 'motor_04',
        q: 'Asenkron (indüksiyon) motorlarda V/f kontrolünde frekans düşürülürken gerilimin de orantılı düşürülmesinin fiziksel nedeni nedir?',
        options: [
          'Stator manyetik akısını (Φ ∝ V/f) sabit tutarak demir çekirdeğin doyuma gitmesini ve aşırı mıknatıslanma akımını önlemek',
          'Motorun dönüş yönünü ters çevirmek',
          'Kaymayı her zaman sıfır yapmak',
          'Rotor direncini artırmak'
        ],
        a: 0, keywords: ['v/f', 'aki', 'doyum', 'asenkron', 'frekans'],
        modelAnswer: 'Hava aralığı manyetik akısı kabaca V/f oranına eşittir. Frekans düşerken gerilim sabit kalırsa çekirdek doyuma gider, mıknatıslanma akımı fırlar ve motor aşırı ısınır.',
        whyAsked: 'AC motor sürücü temel fiziğini (V/f = sabit akı) bilip bilmediğini test eder.'
      },
      {
        id: 'motor_05', track: 'motor', lang: 'tr', audioKey: 'motor_05',
        q: 'Yüksek hassasiyetli bir gimbal veya servo ekseninde Hall sensör yerine neden manyetik/optik enkoder veya resolver tercih edilir?',
        options: [
          'Hall sensör elektriksel turda yalnızca 6 kaba sektör (60°) verirken, enkoder/resolver yüksek açısal çözünürlükle pürüzsüz FOC ve konum kontrolü sağlar',
          'Hall sensörler yalnızca DC motorlarda çalışır',
          'Enkoderler sıfır kablo bağlantısı gerektirir',
          'Hall sensörler yüksek hızda çalışamaz'
        ],
        a: 0, keywords: ['hall', 'enkoder', 'resolver', 'cozunurluk', 'konum', 'foc'],
        modelAnswer: '3 Hall sensör 60° elektriksel çözünürlük sunar; hassas konum kontrolü ve düşük hızda pürüzsüz FOC için 12-16 bit mutlak enkoder veya zorlu savunma ortamında resolver kullanılır.',
        whyAsked: 'Sensör seçimini hassasiyet ve çevresel dayanım ekseninde yapabilmeyi ölçer.'
      },
      {
        id: 'motor_06', track: 'motor', lang: 'tr', audioKey: 'motor_06',
        q: 'Düşük sargı endüktanslı (yüksek kV) bir drone/İHA BLDC motorunda PWM anahtarlama frekansının çok düşük seçilmesi ne soruna yol açar?',
        options: [
          'L küçük olduğundan ΔI = V·Δt/L akım dalgalanması büyür, sargı ve MOSFET kayıpları ile ısınma artar',
          'Motorun maksimum torku iki katına çıkar',
          'Akım dalgalanması sıfıra iner',
          'Sadece batarya gerilimi yükselir'
        ],
        a: 0, keywords: ['enduktans', 'pwm frekansi', 'akim dalgalanmasi', 'isinma', 'ripple'],
        modelAnswer: 'Düşük endüktanslı motorlarda akım hızla yükselir; yeterli yüksek PWM frekansı (ör. 24-48 kHz) seçilmezse akım ripple’ı büyüyüp hem RMS bakır kayıplarını hem de çekirdek/MOSFET ısınmasını artırır.',
        whyAsked: 'Motor elektrik parametreleri ile inverter PWM frekansı arasındaki bağı ölçer.'
      }
    ]
  };

  var currentAudio = null;

  function stopSpeaking() {
    if (currentAudio) {
      try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (_) {}
      currentAudio = null;
    }
    var win = root && root.window ? root.window : (typeof window !== 'undefined' ? window : null);
    if (win && win.speechSynthesis) {
      try { win.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function speakWithTTS(text, callbacks) {
    var cb = callbacks || {};
    var win = root && root.window ? root.window : (typeof window !== 'undefined' ? window : null);
    if (!win || !win.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
      if (cb.onEnd) cb.onEnd();
      return { mode: 'none' };
    }
    try {
      win.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text || ''));
      u.lang = 'tr-TR';
      u.rate = 0.98;
      u.pitch = 1.04;
      var voices = win.speechSynthesis.getVoices ? win.speechSynthesis.getVoices() : [];
      var trVoice = voices.find(function (v) { return /tr/i.test(v.lang) && /natural|google|emel|yelda/i.test(v.name); })
        || voices.find(function (v) { return /tr/i.test(v.lang); });
      if (trVoice) u.voice = trVoice;
      u.onstart = function () { if (cb.onStart) cb.onStart('tts'); };
      u.onend = function () { if (cb.onEnd) cb.onEnd('tts'); };
      u.onerror = function () { if (cb.onEnd) cb.onEnd('tts-err'); };
      win.speechSynthesis.speak(u);
      return { mode: 'tts' };
    } catch (_) {
      if (cb.onEnd) cb.onEnd('err');
      return { mode: 'none' };
    }
  }

  function speakQuestion(text, audioKeyOrUrl, callbacks) {
    stopSpeaking();
    var cb = callbacks || {};
    var url = AUDIO_MAP[audioKeyOrUrl] || (audioKeyOrUrl && audioKeyOrUrl.indexOf('.mp3') !== -1 ? audioKeyOrUrl : null);
    if (url && typeof Audio !== 'undefined') {
      try {
        var a = new Audio(url);
        currentAudio = a;
        a.onplay = function () { if (cb.onStart) cb.onStart('studio'); };
        a.onended = function () { currentAudio = null; if (cb.onEnd) cb.onEnd('studio'); };
        a.onerror = function () { currentAudio = null; speakWithTTS(text, cb); };
        var p = a.play();
        if (p && typeof p.catch === 'function') p.catch(function () { currentAudio = null; speakWithTTS(text, cb); });
        return { mode: 'studio', url: url };
      } catch (_) {
        return speakWithTTS(text, cb);
      }
    }
    return speakWithTTS(text, cb);
  }

  function startListening(onResult, onError, onEnd, lang) {
    var win = root && root.window ? root.window : (typeof window !== 'undefined' ? window : null);
    var SR = win && (win.SpeechRecognition || win.webkitSpeechRecognition);
    if (!SR) return { supported: false };
    try {
      var rec = new SR();
      rec.lang = lang || 'tr-TR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = function (e) {
        var transcript = e && e.results && e.results[0] && e.results[0][0] ? e.results[0][0].transcript : '';
        if (onResult) onResult(transcript);
      };
      rec.onerror = function (e) { if (onError) onError(e && e.error ? e.error : 'error'); };
      rec.onend = function () { if (onEnd) onEnd(); };
      rec.start();
      return { supported: true, stop: function () { try { rec.stop(); } catch (_) {} } };
    } catch (_) {
      return { supported: false };
    }
  }

  function getTrackQuestions(trackId, count, lang) {
    var list = QUESTIONS[trackId] || QUESTIONS.savunma;
    var lim = typeof count === 'number' && count > 0 ? Math.min(count, list.length) : Math.min(6, list.length);
    return list.slice(0, lim);
  }

  function renderPiril3DSVG() {
    return [
      '<svg class="vc-3d-svg" viewBox="0 0 260 280" role="img" aria-label="Pırıl 3D Görüntülü Mülakat Karakteri">',
      '  <defs>',
      '    <radialGradient id="p3dHead" cx="38%" cy="30%" r="68%">',
      '      <stop offset="0%" stop-color="#3cd0b0"/>',
      '      <stop offset="55%" stop-color="#197b6b"/>',
      '      <stop offset="100%" stop-color="#0a3932"/>',
      '    </radialGradient>',
      '    <radialGradient id="p3dFace" cx="42%" cy="32%" r="65%">',
      '      <stop offset="0%" stop-color="#fff3df"/>',
      '      <stop offset="72%" stop-color="#f5d4ad"/>',
      '      <stop offset="100%" stop-color="#d5a676"/>',
      '    </radialGradient>',
      '    <radialGradient id="p3dBulb" cx="40%" cy="30%" r="65%">',
      '      <stop offset="0%" stop-color="#fff9c4"/>',
      '      <stop offset="55%" stop-color="#f6b932"/>',
      '      <stop offset="100%" stop-color="#c47a12"/>',
      '    </radialGradient>',
      '    <linearGradient id="p3dBody" x1="0" y1="0" x2="0" y2="1">',
      '      <stop offset="0%" stop-color="#1f6f62"/>',
      '      <stop offset="100%" stop-color="#0b2d28"/>',
      '    </linearGradient>',
      '    <filter id="p3dShadow" x="-20%" y="-20%" width="140%" height="140%">',
      '      <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity="0.45"/>',
      '    </filter>',
      '  </defs>',
      '  <ellipse cx="130" cy="264" rx="72" ry="12" fill="rgba(0,0,0,0.38)"/>',
      '  <g class="vc-char-bob" filter="url(#p3dShadow)">',
      '    <!-- Gövde & Mühendis Ceketi -->',
      '    <path d="M52 258 C56 202 84 184 130 184 C176 184 204 202 208 258 Z" fill="url(#p3dBody)" stroke="#2b8c7b" stroke-width="2"/>',
      '    <path d="M108 186 L130 226 L152 186 Z" fill="#eaf5ee" opacity="0.92"/>',
      '    <path d="M124 196 L130 226 L136 196 Z" fill="#f6b932"/>',
      '    <!-- Boyun -->',
      '    <rect x="115" y="164" width="30" height="28" rx="12" fill="#ddb080"/>',
      '    <!-- Üst Anten / Parlayan LED Ampul -->',
      '    <line x1="130" y1="48" x2="130" y2="28" stroke="#d08a4a" stroke-width="5" stroke-linecap="round"/>',
      '    <circle class="vc-bulb" cx="130" cy="20" r="13" fill="url(#p3dBulb)"/>',
      '    <circle cx="125" cy="16" r="4" fill="#fff" opacity="0.75"/>',
      '    <!-- Kulaklık Bandı -->',
      '    <path d="M56 122 C56 64 204 64 204 122" fill="none" stroke="#1c2a2e" stroke-width="11" stroke-linecap="round"/>',
      '    <!-- Kafa Kabuğu (3D Küresel Hacim) -->',
      '    <ellipse cx="130" cy="116" rx="70" ry="68" fill="url(#p3dHead)"/>',
      '    <ellipse cx="104" cy="78" rx="26" ry="14" fill="#fff" opacity="0.16" transform="rotate(-18 104 78)"/>',
      '    <!-- Yüz Alanı -->',
      '    <ellipse cx="130" cy="122" rx="56" ry="52" fill="url(#p3dFace)"/>',
      '    <!-- Kulaklık Kapsülleri & Mikrofon Kolu -->',
      '    <rect x="48" y="102" width="18" height="44" rx="9" fill="#182428" stroke="#6fd79a" stroke-width="2"/>',
      '    <rect x="194" y="102" width="18" height="44" rx="9" fill="#182428" stroke="#6fd79a" stroke-width="2"/>',
      '    <path d="M200 138 Q192 162 154 156" fill="none" stroke="#1f2f34" stroke-width="4" stroke-linecap="round"/>',
      '    <ellipse cx="150" cy="156" rx="6" ry="4" fill="#182428" stroke="#6fd79a" stroke-width="1.4"/>',
      '    <!-- Yanak Parlaması -->',
      '    <ellipse cx="92" cy="134" rx="9" ry="5" fill="#f08a6c" opacity="0.32"/>',
      '    <ellipse cx="168" cy="134" rx="9" ry="5" fill="#f08a6c" opacity="0.32"/>',
      '    <!-- Kaşlar -->',
      '    <path d="M92 98 Q104 92 116 98" fill="none" stroke="#12302c" stroke-width="3.2" stroke-linecap="round"/>',
      '    <path d="M144 98 Q156 92 168 98" fill="none" stroke="#12302c" stroke-width="3.2" stroke-linecap="round"/>',
      '    <!-- Gözler (Kırpma Animasyonlu) -->',
      '    <g class="vc-eyes">',
      '      <ellipse cx="105" cy="116" rx="9.5" ry="11" fill="#102724"/>',
      '      <circle cx="108" cy="112" r="3.4" fill="#fff"/>',
      '      <circle cx="102" cy="120" r="1.6" fill="#6fd79a"/>',
      '      <ellipse cx="155" cy="116" rx="9.5" ry="11" fill="#102724"/>',
      '      <circle cx="158" cy="112" r="3.4" fill="#fff"/>',
      '      <circle cx="152" cy="120" r="1.6" fill="#6fd79a"/>',
      '    </g>',
      '    <!-- Canlı Ağız (Konuşurken Lip-Sync Hareketi) -->',
      '    <g class="vc-mouth-wrap" id="vcmouth">',
      '      <path class="vc-mouth-idle" d="M114 146 Q130 157 146 146" fill="none" stroke="#7d2c22" stroke-width="3.6" stroke-linecap="round"/>',
      '      <ellipse class="vc-mouth-talk" cx="130" cy="149" rx="14" ry="9" fill="#7d2c22"/>',
      '      <ellipse class="vc-mouth-tongue" cx="130" cy="153" rx="8" ry="4" fill="#e06c60"/>',
      '    </g>',
      '  </g>',
      '</svg>'
    ].join('');
  }

  function playRingtone(durationMs) {
    var win = root && root.window ? root.window : (typeof window !== 'undefined' ? window : null);
    var Ctx = win && (win.AudioContext || win.webkitAudioContext);
    if (!Ctx) return function () {};
    var stopped = false;
    var ctx = null;
    try {
      ctx = new Ctx();
      var playBurst = function (offsetSec) {
        if (stopped || !ctx) return;
        var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
        o1.type = 'sine'; o2.type = 'sine';
        o1.frequency.value = 440; o2.frequency.value = 480;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + offsetSec);
        g.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + offsetSec + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offsetSec + 0.72);
        o1.connect(g); o2.connect(g); g.connect(ctx.destination);
        o1.start(ctx.currentTime + offsetSec); o2.start(ctx.currentTime + offsetSec);
        o1.stop(ctx.currentTime + offsetSec + 0.75); o2.stop(ctx.currentTime + offsetSec + 0.75);
      };
      playBurst(0.05);
      if ((durationMs || 2500) >= 1600) playBurst(1.25);
    } catch (_) {}
    return function stopRing() {
      stopped = true;
      if (ctx && typeof ctx.close === 'function') { try { ctx.close(); } catch (_) {} }
    };
  }

  function startContinuousListening(onUpdate, onError, onEnd, lang) {
    var win = root && root.window ? root.window : (typeof window !== 'undefined' ? window : null);
    var SR = win && (win.SpeechRecognition || win.webkitSpeechRecognition);
    if (!SR) return { supported: false, stop: function () {}, getText: function () { return ''; } };
    var finalText = '', interimText = '', active = true;
    try {
      var rec = new SR();
      rec.lang = lang || 'tr-TR';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = function (e) {
        interimText = '';
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var t = e.results[i][0] ? e.results[i][0].transcript : '';
          if (e.results[i].isFinal) finalText += (finalText ? ' ' : '') + t.trim();
          else interimText += t;
        }
        var combined = (finalText + (interimText ? ' ' + interimText : '')).trim();
        if (onUpdate) onUpdate(combined, finalText.trim());
      };
      rec.onerror = function (e) { if (onError) onError(e && e.error ? e.error : 'error'); };
      rec.onend = function () { active = false; if (onEnd) onEnd((finalText + ' ' + interimText).trim()); };
      rec.start();
      return {
        supported: true,
        isActive: function () { return active; },
        getText: function () { return (finalText + ' ' + interimText).trim(); },
        stop: function () { active = false; try { rec.stop(); } catch (_) {} }
      };
    } catch (_) {
      return { supported: false, stop: function () {}, getText: function () { return ''; } };
    }
  }


  return {
    LANGUAGES: LANGUAGES,
    TRACKS: TRACKS,
    AUDIO_MAP: AUDIO_MAP,
    QUESTIONS: QUESTIONS,
    getTrackQuestions: getTrackQuestions,
    speakQuestion: speakQuestion,
    stopSpeaking: stopSpeaking,
    startListening: startListening,
    startContinuousListening: startContinuousListening,
    renderPiril3DSVG: renderPiril3DSVG,
    playRingtone: playRingtone
  };
}));
