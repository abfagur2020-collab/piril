# Dokunuş, Cep Araçları ve akış: tasarım ve plan (2.8.0)

## Ölçülen sorunlar
| Belirti | Kök neden |
|---|---|
| Kaydırırken takılma | Hesap değil (1,1 ms). Görev D yalnız 17 kademeli (adım 5) |
| Aşağıdaki yazılar oynuyor | Değer satırı `flex-wrap`: uzayınca kırılıyor, kaydırıcı 15-16 px kayıyor |
| Osiloskop kalabalık | `.ps-ctrls{display:flex}` `hidden`'ı eziyordu: üç sekmenin 10 kaydırıcısı birden görünüyordu |
| RC eğrisi R ve C'ye tepki vermiyor | Zaman ekseni hep 5τ'ya göre ölçekleniyordu |
| Basıldığı hissedilmiyor | Ekran dokunuşla aynı anda değişiyor, basılma durumu görülmeden siliniyor |
| Araçlar ve ders haritası uzak | Ana ekranda 1.195 ve 1.329 px aşağıda |

## İlkeler (Apple'ın akıcı arayüz yaklaşımı)
Tepki parmak değdiği anda başlar. Açılan ekran dokunulan yerden büyür. Değer değişince yalnız değer değişir, yerleşim sabit kalır. Titreşim yalnız anlamlı geçişte olur (CCM/DCM, kırpma).

## Akış kararı
İskelet doğru: tek ana eylem (Devam et) ve dört sekme. Sıra yanlış: hızlı araçlar ve arama Devam et'in altına çıkar; karttaki "Harita" düğmesi sıradaki derse götürür. Yeni sekme eklenmez.

## Görevler
- [x] `js/ui-kit.js`: dalga, en az 110 ms basılı görünme, `buyut()`
- [x] `js/tools.js`: beş aracın yeni içi
- [x] `js/scope-sim.js`: sabit yerleşim, ince adım, 1-2-5 yumuşak ölçek, DCM Vout
- [x] Mülakatta seçim yerinde değişir; ana ekran sırası
- [x] `tests/araclar.mjs`
