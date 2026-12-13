const lines = {
  firstBook: [
    'İlk kitabımız ne olacak? Bir PDF seç, beraber bakalım.',
    'Rafımızda boş yer var. Bugün ne çalışmak istersin?',
    'Ben hazırım! İlk kitabını ekleyince çalışma köşemiz tamam.',
  ],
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
  breakAccepted: [
    'Olur, soluklan biraz. Hazır olunca buradayım.',
    'Mola iyi fikir. Ben burada kitapların başında beklerim.',
    'Tamamdır, biraz kafanı dağıt. Kitaplar bir yere kaçmıyor.',
  ],
  nearGoal: [
    ({lesson, time}) => `${lesson} hedefine ${time} kalmış. İstersen son bir tur atalım.`,
    ({lesson, time}) => `${lesson} hedefi iyice yaklaştı. Kalan ${time} için hazır mısın?`,
    ({lesson, time}) => `${lesson} için son ${time}. Bir soruyla devam edelim mi?`,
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
  nextGoal: [
    ({lesson, time}) => `${lesson} hedefine ${time} kaldı. Kitapları açalım mı?`,
    ({lesson, time}) => `Bugün ${lesson} için ${time} daha var. Nereden başlamak istersin?`,
    ({lesson, time}) => `${lesson} planına baktım. Kalan ${time} için kitabını seçelim mi?`,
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
