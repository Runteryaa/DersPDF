const lines = {
  dayDone: [
    'Bugünkü hedeflerin hepsi tamam! Baykuş dansımı görmen lazımdı.',
    'Planımızda açık kutu kalmadı. Çak bir kanat!',
    'Bugün düşündüğün her şeye vakit ayırdın. Keyifle soluklanabilirsin.',
  ],
  goalDone: [
    ({lesson}) => `Çak bir kanat! ${lesson} hedefin tamam.`,
    ({lesson}) => `${lesson} hedefini de işaretledik. Güzel iş çıkardın!`,
    ({lesson}) => `${lesson} tamam! Bana sorarsan bu bir kanat çırpmayı hak eder.`,
  ],
  nearGoal: [
    ({lesson, time}) => `${lesson} hedefine ${time} kalmış. İstersen son bir tur atalım.`,
    ({lesson, time}) => `${lesson} hedefi iyice yaklaştı. Kalan ${time} için hazır mısın?`,
    ({lesson, time}) => `${lesson} için son ${time}. Bir soruyla devam edelim mi?`,
  ],
  nextGoal: [
    ({lesson, time}) => `${lesson} hedefine ${time} kaldı. Kitapları açalım mı?`,
    ({lesson, time}) => `Bugün ${lesson} için ${time} daha var. Nereden başlamak istersin?`,
    ({lesson, time}) => `${lesson} planına baktım. Kalan ${time} için kitabını seçelim mi?`,
  ],
  firstBook: [
    'İlk kitabımız ne olacak? Bir PDF seç, beraber bakalım.',
    'Rafımızda boş yer var. Bugün ne çalışmak istersin?',
    'Ben hazırım! İlk kitabını ekleyince çalışma köşemiz tamam.',
  ],
  firstNotebook: [
    'İlk defterimiz hazır mı? Bir defter oluştur, beraber yazalım.',
    'Boş sayfalar seni bekliyor. Çizgili mi, kareli mi?',
    'Ben hazırım! İlk defterini açınca çalışma köşemiz tamam.',
  ],
  breakAccepted: [
    'Olur, soluklan biraz. Hazır olunca buradayım.',
    'Mola iyi fikir. Ben burada kitapların başında beklerim.',
    'Tamamdır, biraz kafanı dağıt. Kitaplar bir yere kaçmıyor.',
  ],
  shortBreak: [
    ({lesson, remaining}) => `Güzel başladın! ${lesson} için bir soru daha çözelim mi?${remaining}`,
    ({lesson, remaining}) => `${lesson} oturumundan yeni çıktık. Biraz daha bakmak ister misin?${remaining}`,
    ({lesson, remaining}) => `Bir nefes aldık. ${lesson} için kaldığımız yerden devam edelim mi?${remaining}`,
  ],
  longBreak: [
    ({lesson, remaining}) => `Bir ara gözden kayboldun, mola mı verdin? ${lesson} için hazırsan buradayım.${remaining}`,
    ({lesson, remaining}) => `En son ${lesson} çalışıyorduk. Aradan sonra tek bir soruyla ısınalım mı?${remaining}`,
    ({lesson, remaining}) => `${lesson} biraz bekledi. Şimdi dönmek istersen küçük bir tur yapabiliriz.${remaining}`,
  ],
  workLogged: [
    ({time}) => `Bugün ${time} çalıştın. Güzel bir emek bu.`,
    ({time}) => `${time} birikti bile. Biraz soluklanmak istersen buradayım.`,
    ({time}) => `Bugünkü ${time} için sana bir kanat çırptım!`,
  ],
  pickBook: [
    'Bugün hangi kitabı açıyoruz? Bir soruyla ısınabiliriz.',
    'Aklında bir ders var mı? Kitabını aç, ben buradayım.',
    'Hazırsan raftan bir kitap seçelim. İlk soru bizden sorulur.',
  ],
  idleCheck: ['Molaya mı çıktın?', 'Hâlâ burada mısın?', 'Bir süredir ses yok. Devam ediyor muyuz?'],
  timerPaused: ['Sayacı duraklattım.', 'Süreyi burada durdurdum.', 'Senin için sayacı beklemeye aldım.'],
  pausedReturn: ['Aa, döndün! Devam düğmesi burada.', 'Hoş geldin! Hazır olduğunda süreyi sürdürürüz.', 'Yine buradayız. Hazırsan devam edelim.'],
  stillHere: ['Buradaymışsın! Devam ediyoruz.', 'Tamam, anlaştık. Sayaç akıyor.', 'Ses geldi! Süreyi saymaya devam ediyorum.'],
  timerReturn: ['Kaldığımız yerden devam ediyoruz.', 'Hazırsın, ben de sayacı yeniden başlattım.', 'Yeniden başladık! Sayaç akıyor.'],
  welcomeBack: ['Hoş geldin! Kaldığımız sayfa burada.', 'Aa, geri döndün! Hadi yavaş yavaş ısınalım.', 'Tekrar buradayız. Bir soruyla başlayalım mı?'],
  autoStart: ['Çözmeye başladın galiba!', 'Kalem harekete geçti!', 'Soru çözme zamanı!'],

  // Hafızaya dayalı cümleler: Duri alışkanlıklarını, bekleyen soruları ve sınav tarihini hatırlar.
  examToday: [
    ({exam}) => `Bugün ${exam} günü! Derin bir nefes al, çok çalıştın. Ben seninleyim.`,
    ({exam}) => `${exam} bugün. Bildiklerine güven, ilk soruda acele etme.`,
  ],
  examSoon: [
    ({exam, days}) => `${exam}’ye ${days} gün kaldı. Her günün küçük bir adım olduğunu unutma.`,
    ({exam, days}) => `${exam} için ${days} günümüz var. Bugün hangi konuyu sağlamlaştıralım?`,
    ({exam, days}) => `Takvime baktım: ${exam}’ye ${days} gün. Bugün birlikte toparlayalım mı?`,
  ],
  examFar: [
    ({exam, days}) => `${exam}’ye ${days} gün var. Düzenli gidersen yetişir, hatta fazlasıyla.`,
    ({exam, days}) => `${exam} için ${days} günlük yolumuz var. Acele yok ama boş da geçirmeyelim.`,
  ],
  reviewDue: [
    ({count}) => `Bugün ${count} konunun tekrar zamanı geldi. Beyin tekrar sever!`,
    ({count}) => `Hatırlatma: ${count} konuyu tekrar edeceğimiz gün. Kısa bir bakış yeter.`,
    ({count}) => `Tekrar vakti! ${count} konu seni bekliyor. Kaldığın sayfayı açayım mı?`,
  ],
  pendingQuestions: [
    ({count}) => `Takıldığın ${count} soru bekliyor. Biriyle başlayalım mı?`,
    ({count}) => `Defterimde ${count} çözülmemiş soru var. Bugün birkaçını hallederiz.`,
    ({count}) => `Takıldıkların bir köşede duruyor, ${count} tane. Tek tek bakınca hiç de zor değiller.`,
  ],
  comeback: [
    ({days}) => `${days} gündür görüşemedik, seni özledim! Küçük bir adımla başlayalım mı?`,
    ({days}) => `Hoş geldin! ${days} gün ara verdik ama kaldığımız yer duruyor.`,
    ({days}) => `${days} gün oldu. Önemli olan yeniden başlamak. Bugün sadece 10 dakika deneyelim mi?`,
  ],
  neglected: [
    ({lesson}) => `${lesson} dersine birkaç gündür uğramadık. Bugün kısa bir tur atalım mı?`,
    ({lesson}) => `${lesson} biraz yalnız kaldı. Bir soruyla gönlünü alalım.`,
    ({lesson}) => `Fark ettim: ${lesson} bir süredir rafta. Bugün ona da yer açalım.`,
  ],
  reasonTip: [
    ({tip}) => tip,
    ({tip}) => `Haftalık not: ${tip}`,
  ],
};

const lastIndex = new Map();

export function nextDuriVariant(kind) {
  const previous = lastIndex.get(kind);
  const count = lines[kind].length;
  let index = Math.floor(Math.random() * (previous === undefined ? count : count - 1));
  if (previous !== undefined && index >= previous) index++;
  lastIndex.set(kind, index);
  return index;
}

export function duriLine(kind, index, details) {
  const line = lines[kind][index];
  return typeof line === 'function' ? line(details) : line;
}

// Gizli sürpriz: Duri çok nadiren bu kelimelerden birini söyler. Normal Duri metni olarak gösterilir.
export const EASTER_EGG_LINES = ['laptop', 'uh oh'];

export function rollEasterEgg(chance = 0.01) {
  return Math.random() < chance ? EASTER_EGG_LINES[Math.floor(Math.random() * EASTER_EGG_LINES.length)] : null;
}

// Duri'ye dokununca: kısa, tatlı cevaplar. Gizli kelimeler ('laptop', 'uh oh') burada sık çıkar.
const TAP_LINES = [
  'Hey, gıdıklanıyorum!',
  'Bir sayfa daha? Sadece bir tane, söz.',
  'Tüylerim kabardı, dikkat et.',
  'Su içtin mi? Ben içtim, sayılır.',
  'Gözlerim hep sende, sayfa değil.',
  'Bugün mola hakkını unutma.',
  'Hu hu! Çalışma vakti.',
  'Beni dürtmek +0 puan ama +10 moral.',
  'Pssst... defterin açık mı?',
  'Küçük adımlar da adımdır.',
  'Kanatlarım hazır, sen hazır mısın?',
  'Bir şey mi lazım? Ben buradayım.'
];
let lastTap = -1;

export function tapLine(eggChance = 0.03) {
  if (Math.random() < eggChance) return EASTER_EGG_LINES[Math.floor(Math.random() * EASTER_EGG_LINES.length)];
  let index = Math.floor(Math.random() * (TAP_LINES.length - 1));
  if (index >= lastTap) index++;
  lastTap = index;
  return TAP_LINES[index];
}
