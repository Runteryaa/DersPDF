# DersPDF Plus kurulumu

Plus, RevenueCat üzerinden tek seferlik satın alımla veya doğrulanmış bir Plus hesabının ödülleriyle açılır. Üç kabul edilmiş davet ya da beş tamamlanmış ödüllü video yeterlidir. İki yolun ilerlemesi ayrı gösterilir.

## Satın alma

1. App Store Connect ve Google Play Console’da tek seferlik, tüketilemeyen Plus ürününü oluştur ve fiyatını belirle.
2. RevenueCat’te ürünleri `derspdf_plus` yetkisine bağla. Etkin sunumda paketi **Lifetime** olarak ekle. Uygulama fiyatı mağazadan alır.
3. Derleme ortamına `EXPO_PUBLIC_REVENUECAT_IOS_KEY` ve `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` değişkenlerine platforma ait herkese açık SDK anahtarlarını gir. Satın alım ve geri yüklemeyi mağaza test hesabıyla, yerel uygulama derlemesinde dene.

## Davet ve video ödülleri

1. Supabase Auth’ta e-posta girişi ve kayıt aç. Giriş ve kayıt e-postalarında sayısal kodu göstermek için `{{ .Token }}` kullan. Gerçek e-posta teslimatı için sağlayıcını ve hız sınırlarını yapılandır.
2. Ödül servisini kalıcı SQLite diski olan bir sunucuda HTTPS üzerinden yayınla. Sunucu değişkenlerini ayarla ve Node.js 24 ile `node server/plus.cjs` çalıştır.
3. AdMob’da iOS ve Android için birer ödüllü reklam birimi oluştur. Her birimin sunucu tarafı doğrulama adresini `https://<sunucu>/reward/ssv` olarak gir. AdMob URL doğrulamasında isteğe bağlı kullanıcı kimliği ve özel veri alanlarını boş bırak. Gerçek reklamları açmadan önce yerel derlemede test reklamı ve sunucu geri çağrısını doğrula.
4. Uygulama değişkenlerini derleme ortamına ekle. Davet mesajı, kurulum adresi tanımlandığında uygulamayı açma bağlantısıyla birlikte kurulum adresini de içerir. Yeni yükleyen öğrenci mesajdaki kodu Plus ekranından kabul edebilir.

| Ortam | Değişken | Değer |
| --- | --- | --- |
| Sunucu | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Projenin HTTPS adresi ve yayınlanabilir anahtarı |
| Sunucu | `DERSPDF_REWARDED_AD_UNITS` | Virgülle ayrılmış AdMob ödüllü birim kimlikleri |
| Sunucu | `DERSPDF_PLUS_DB`, `PORT` | SQLite dosya yolu ve dinleme portu. Varsayılanlar `derspdf-plus.sqlite` ve `3041` |
| Uygulama | `EXPO_PUBLIC_DERSPDF_PLUS_URL` | Ödül servisinin HTTPS kök adresi |
| Uygulama | `EXPO_PUBLIC_DERSPDF_INSTALL_URL` | İsteğe bağlı ortak kurulum sayfası HTTPS adresi |
| Uygulama | `DERSPDF_ADMOB_IOS_APP_ID`, `DERSPDF_ADMOB_ANDROID_APP_ID` | AdMob uygulama kimlikleri |
| Uygulama | `EXPO_PUBLIC_DERSPDF_REWARDED_IOS`, `EXPO_PUBLIC_DERSPDF_REWARDED_ANDROID` | AdMob ödüllü reklam birimi kimlikleri |

Expo Go’da Koçluk ayarları ve tema bölümünden **DersPDF Plus → Plus’ı önizle** yoluyla tema düzenleyicisini deneyebilirsin. Gerçek satın alma ve video testleri için yerel iOS veya Android derlemesi gerekir.

App Store’a göndermeden önce Plus hesabı için uygulama içi hesap silme ve uygunsuz reklam bildirme seçeneklerini tamamla. [App Store İnceleme Kuralları](https://developer.apple.com/app-store/review/guidelines/)
