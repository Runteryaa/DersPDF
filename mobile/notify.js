// Yerel bildirimler: akıllı tekrar ve sınav geri sayımı. Sunucu gerekmez, her şey cihazda zamanlanır.
// Bildirim izni verilmezse veya modül çalışmazsa uygulama sessizce bildirimsiz devam eder.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

let configured = false;
function configure() {
  if (configured) return;
  configured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
    if (Platform.OS === 'android') {
      Notifications.setNotificationChannelAsync('derspdf', {
        name: 'DersPDF hatırlatmaları',
        importance: Notifications.AndroidImportance.DEFAULT,
      }).catch(() => {});
    }
  } catch {}
}

export async function ensureNotifyPermission() {
  try {
    configure();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (current.canAskAgain === false) return false;
    const next = await Notifications.requestPermissionsAsync();
    return !!next.granted;
  } catch {
    return false;
  }
}

async function scheduleAt(identifier, when, title, body, data) {
  if (when <= Date.now() + 30000) return false;
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: { title, body, data, ...(Platform.OS === 'android' ? { channelId: 'derspdf' } : {}) },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(when) },
    });
    return true;
  } catch {
    return false;
  }
}

export const cancelNotification = id => Notifications.cancelScheduledNotificationAsync(id).catch(() => {});

// Bir tekrar adımı için sabah 09:00'a (veya vadesi geçmişse biraz sonrasına) bildirim kurar.
export async function scheduleReview(review, dueMs) {
  if (!(await ensureNotifyPermission())) return false;
  const d = new Date(dueMs);
  if (d.getHours() < 9) d.setHours(9, 0, 0, 0);
  return scheduleAt('review-' + review.id, d.getTime(), 'Tekrar zamanı', `${review.title || 'Bir konu'} seni bekliyor. Kaldığın sayfayı açalım mı?`, { kind: 'review', id: review.id });
}

// Sınava 30, 7 ve 1 gün kala ve sınav sabahı hatırlatır.
export async function scheduleExamCountdown(name, dateMs) {
  if (!(await ensureNotifyPermission())) return false;
  const steps = [[30, `${name}’ye 30 gün kaldı. Planına bir göz atalım mı?`], [7, `${name}’ye son 7 gün. Bugün tekrar günü!`],
    [1, `${name} yarın. Derin bir nefes al, çok iyi hazırlandın.`], [0, `Bugün ${name} günü. Başarılar, ben yanındayım!`]];
  let any = false;
  for (const [days, body] of steps) {
    const at = new Date(dateMs - days * 86400000);
    at.setHours(9, 0, 0, 0);
    if (await scheduleAt(`exam-${days}`, at.getTime(), 'Sınav geri sayımı', body, { kind: 'exam' })) any = true;
  }
  return any;
}

export async function clearExamCountdown() {
  for (const d of [30, 7, 1, 0]) await cancelNotification(`exam-${d}`);
}

let lastHandled = '';
// Bildirime dokunulunca (uygulama kapalıyken bile) yükü iletir. Dönen işlev dinleyiciyi kaldırır.
export function onNotificationOpen(callback) {
  try {
    configure();
    const subscription = Notifications.addNotificationResponseReceivedListener(response => {
      lastHandled = response.notification.request.identifier;
      callback(response.notification.request.content.data);
    });
    Notifications.getLastNotificationResponseAsync().then(response => {
      if (!response) return;
      const id = response.notification.request.identifier;
      if (id === lastHandled) return;
      lastHandled = id;
      callback(response.notification.request.content.data);
    }).catch(() => {});
    return () => subscription.remove();
  } catch {
    return () => {};
  }
}
