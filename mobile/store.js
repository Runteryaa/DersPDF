import { openDatabaseSync } from 'expo-sqlite';
import { File, Paths } from 'expo-file-system';

const db = openDatabaseSync('derspdf.db');
db.execSync(`
  CREATE TABLE IF NOT EXISTS books (id TEXT PRIMARY KEY, name TEXT, subject TEXT, tag TEXT, counts INTEGER, page INTEGER DEFAULT 1, ink TEXT DEFAULT '{}', used INTEGER, categorized INTEGER DEFAULT 1);
  CREATE TABLE IF NOT EXISTS goals (subject TEXT PRIMARY KEY, minutes INTEGER);
  CREATE TABLE IF NOT EXISTS plan_goals (id TEXT PRIMARY KEY, subject TEXT, tag TEXT DEFAULT '', minutes INTEGER, days TEXT DEFAULT '', reminder_enabled INTEGER DEFAULT 1, reminder_time TEXT DEFAULT '19:00');
  CREATE TABLE IF NOT EXISTS sessions (id INTEGER PRIMARY KEY, subject TEXT, tag TEXT, start INTEGER, end INTEGER);
  CREATE TABLE IF NOT EXISTS prefs (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY, kind TEXT, message TEXT, created INTEGER);
  CREATE TABLE IF NOT EXISTS signatures (id TEXT PRIMARY KEY, data TEXT, created INTEGER);
`);

function ensureColumn(table, col, def) {
  const cols = db.getAllSync(`PRAGMA table_info(${table})`);
  if (!cols.some(c => c.name === col)) {
    db.execSync(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
  }
}

ensureColumn('books', 'categorized', 'INTEGER DEFAULT 1');
ensureColumn('books', 'rotations', "TEXT DEFAULT '{}'");
ensureColumn('books', 'cover_uri', "TEXT DEFAULT ''");
ensureColumn('books', 'cover_style', "TEXT DEFAULT 'pdf'");
ensureColumn('books', 'cover_page', 'INTEGER DEFAULT 1');
ensureColumn('plan_goals', 'days', "TEXT DEFAULT ''");
ensureColumn('plan_goals', 'reminder_enabled', 'INTEGER DEFAULT 1');
ensureColumn('plan_goals', 'reminder_time', "TEXT DEFAULT '19:00'");

const existingPlans = db.getFirstSync('SELECT COUNT(*) AS n FROM plan_goals')?.n || 0;
if (!existingPlans) {
  const legacy = db.getAllSync('SELECT subject, minutes FROM goals');
  for (const row of legacy) {
    db.runSync('INSERT OR REPLACE INTO plan_goals (id,subject,tag,minutes,days,reminder_enabled,reminder_time) VALUES (?,?,?,?,?,?,?)', row.subject + '::', row.subject, '', row.minutes, '', 1, '19:00');
  }
}

const DEFAULT_SETTINGS = {
  theme: 'light', idleMinutes: 5, responseSeconds: 10, idleCheckEnabled: true, pencilQuickToggle: true,
  readerTimerPinned: false, readerAlarmMinutes: 0, readerAlarmAutoPause: true
};

function getPref(key, fallback) {
  const row = db.getFirstSync('SELECT value FROM prefs WHERE key=?', key);
  if (!row) return fallback;
  try { return JSON.parse(row.value); } catch { return row.value; }
}

function setPref(key, value) {
  db.runSync('INSERT OR REPLACE INTO prefs (key,value) VALUES (?,?)', key, JSON.stringify(value));
}

const DEFAULT_SUBJECTS = ['Matematik', 'Türkçe'];
const DEFAULT_TAGS = [];

function rememberCategories(subject, tag) {
  for (const [key, name, defaults] of [['subjects', subject, DEFAULT_SUBJECTS], ['tags', tag, DEFAULT_TAGS]]) {
    if (!name || name === '+') continue;
    const names = getPref(key, defaults);
    if (!names.includes(name)) setPref(key, [...names, name]);
  }
}

export function createCategory(kind, name) {
  const clean = name.trim();
  if (!clean || clean === '+' || clean === 'Tümü' || (kind === 'tag' && clean.toLocaleLowerCase('tr') === 'genel')) {
    throw Error('Geçerli bir kategori adı gir.');
  }
  if (kind === 'subject') rememberCategories(clean, '');
  else if (kind === 'tag') rememberCategories('', clean);
}

export function deleteCategory(kind, name) {
  if (!name || name === '+' || kind === 'subject' && DEFAULT_SUBJECTS.includes(name)) return;
  db.withTransactionSync(() => {
    if (kind === 'subject') {
      setPref('subjects', getPref('subjects', DEFAULT_SUBJECTS).filter(v => v !== name));
      setPref('planSubjects', getPref('planSubjects', DEFAULT_SUBJECTS).filter(v => v !== name));
      db.runSync("UPDATE books SET subject='+', tag='' WHERE subject=?", name);
      db.runSync('DELETE FROM plan_goals WHERE subject=?', name);
      db.runSync('DELETE FROM goals WHERE subject=?', name);
    } else if (kind === 'tag') {
      setPref('tags', getPref('tags', DEFAULT_TAGS).filter(v => v !== name));
      db.runSync("UPDATE books SET tag='' WHERE tag=?", name);
      db.runSync('DELETE FROM plan_goals WHERE tag=?', name);
    }
  });
}

export function parseDays(daysStr, baseMinutes) {
  if (!daysStr) return [baseMinutes, baseMinutes, baseMinutes, baseMinutes, baseMinutes, baseMinutes, baseMinutes];
  try {
    const arr = JSON.parse(daysStr);
    if (Array.isArray(arr) && arr.length === 7) return arr.map(v => Math.max(0, Number(v) || 0));
  } catch {}
  return [baseMinutes, baseMinutes, baseMinutes, baseMinutes, baseMinutes, baseMinutes, baseMinutes];
}

export function targetForDay(goalRow, jsDay) {
  const arr = parseDays(goalRow.days, goalRow.minutes);
  return arr[jsDay] ?? goalRow.minutes;
}

export function weeklyTargetForGoal(goalRow) {
  const arr = parseDays(goalRow.days, goalRow.minutes);
  return arr.reduce((sum, m) => sum + m, 0);
}

function weekStartMs(now = Date.now()) {
  const d = new Date(now);
  const diff = (d.getDay() + 6) % 7; // Monday = 0
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - diff);
  return +d;
}

function computeStreak(now = Date.now()) {
  const rows = db.getAllSync('SELECT start, end FROM sessions WHERE end > start ORDER BY start DESC LIMIT 400');
  const activeDays = new Set();
  for (const r of rows) {
    const d = new Date(r.start);
    d.setHours(0, 0, 0, 0);
    activeDays.add(+d);
  }
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  let cursor = +today;
  if (!activeDays.has(cursor)) {
    cursor -= 86400000;
  }
  let streak = 0;
  while (activeDays.has(cursor)) {
    streak += 1;
    cursor -= 86400000;
  }
  return streak;
}

export const fileFor = id => new File(Paths.document, id + '.pdf');

export function importBook(asset, subject, tag, counts, categorized = true) {
  const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  new File(asset.uri).copy(fileFor(id));
  try {
    db.withTransactionSync(() => {
      rememberCategories(subject, tag);
      db.runSync(
        'INSERT INTO books (id,name,subject,tag,counts,used,categorized) VALUES (?,?,?,?,?,?,?)',
        id, asset.name, subject, tag, +counts, Date.now(), +categorized
      );
    });
  } catch (e) { fileFor(id).delete(); throw e; }
}

export function moveBook(id, subject, tag, counts, categorized = true) {
  // Retain all past study sessions under their original category; update only future sessions via book metadata.
  db.withTransactionSync(() => {
    rememberCategories(subject, tag);
    db.runSync(
      'UPDATE books SET subject=?, tag=?, counts=?, categorized=? WHERE id=?',
      subject, tag, +counts, +categorized, id
    );
  });
}

export function saveBookCover(id, coverUri, coverPage = 1, coverStyle = 'pdf') {
  const prev = db.getFirstSync('SELECT cover_uri FROM books WHERE id=?', id);
  db.runSync(
    'UPDATE books SET cover_uri=?, cover_page=?, cover_style=? WHERE id=?',
    coverUri || '', Math.max(1, Number(coverPage) || 1), coverStyle || 'pdf', id
  );
  if (prev?.cover_uri && prev.cover_uri !== coverUri && String(prev.cover_uri).startsWith('file://')) {
    try { new File(prev.cover_uri).delete(); } catch {}
  }
}

export function saveBookCoverStyle(id, coverStyle = 'pdf') {
  db.runSync('UPDATE books SET cover_style=? WHERE id=?', coverStyle || 'pdf', id);
}

export function renameBook(id, nextName) {
  const clean = (nextName || '').trim();
  if (!clean) return;
  db.runSync('UPDATE books SET name=? WHERE id=?', clean, id);
}

export function deleteBook(id) {
  const row = db.getFirstSync('SELECT cover_uri FROM books WHERE id=?', id);
  db.runSync('DELETE FROM books WHERE id=?', id);
  try { fileFor(id).delete(); } catch {}
  if (row?.cover_uri && String(row.cover_uri).startsWith('file://')) {
    try { new File(row.cover_uri).delete(); } catch {}
  }
}

export function bookAnnotationsState(id) {
  return db.getFirstSync('SELECT page,ink,COALESCE(rotations,\'{}\') AS rotations FROM books WHERE id=?', id) || { page: 1, ink: '{}', rotations: '{}' };
}

export function dashboard() {
  const now = Date.now();
  const midnight = new Date(now); midnight.setHours(0, 0, 0, 0);
  const wStart = weekStartMs(now);
  const todayDow = new Date(now).getDay();

  const books = db.getAllSync("SELECT id,name,subject,tag,counts,page,used,COALESCE(categorized,1) AS categorized,COALESCE(cover_uri,'') AS cover_uri,COALESCE(cover_style,'pdf') AS cover_style,COALESCE(cover_page,1) AS cover_page FROM books ORDER BY used DESC");
  const goals = db.getAllSync('SELECT subject,tag,minutes,COALESCE(days,\'\') AS days,COALESCE(reminder_enabled,1) AS reminder_enabled,COALESCE(reminder_time,\'19:00\') AS reminder_time FROM plan_goals ORDER BY subject, tag');
  const totals = db.getAllSync(
    'SELECT subject,SUM(MIN(end,?)-MAX(start,?)) AS ms FROM sessions WHERE end>? AND start<=? GROUP BY subject',
    now, +midnight, +midnight, now
  );
  const detailedTotals = db.getAllSync(
    'SELECT subject,COALESCE(tag,\'\') AS tag,SUM(MIN(end,?)-MAX(start,?)) AS ms,COUNT(*) AS count FROM sessions WHERE end>? AND start<=? GROUP BY subject,COALESCE(tag,\'\') ORDER BY ms DESC',
    now, +midnight, +midnight, now
  );
  const weeklyTotals = db.getAllSync(
    'SELECT subject,COALESCE(tag,\'\') AS tag,SUM(MIN(end,?)-MAX(start,?)) AS ms FROM sessions WHERE end>? AND start<=? GROUP BY subject,COALESCE(tag,\'\')',
    now, wStart, wStart, now
  );
  const recentSessions = db.getAllSync(
    'SELECT id,subject,COALESCE(tag,\'\') AS tag,start,end FROM sessions WHERE end>start ORDER BY start DESC LIMIT 8'
  );
  const subjects = getPref('subjects', DEFAULT_SUBJECTS);
  const tags = [...new Set([...getPref('tags', DEFAULT_TAGS), ...books.map(b => b.tag), ...goals.map(g => g.tag)])].filter(Boolean);
  const onboarded = getPref('onboarded', false) === true;
  const settings = { ...DEFAULT_SETTINGS, ...getPref('settings', DEFAULT_SETTINGS) };
  const feedbackItems = db.getAllSync('SELECT id,kind,message,created FROM feedback ORDER BY created DESC LIMIT 10');

  const nowTime = `${String(new Date(now).getHours()).padStart(2, '0')}:${String(new Date(now).getMinutes()).padStart(2, '0')}`;
  const reminders = [];
  for (const g of goals) {
    if (!g.reminder_enabled) continue;
    const todayTarget = targetForDay(g, todayDow);
    if (todayTarget <= 0) continue;
    const workedMs = detailedTotals
      .filter(t => t.subject === g.subject && (!g.tag || t.tag === g.tag))
      .reduce((sum, t) => sum + t.ms, 0);
    const remainingMin = Math.max(0, todayTarget - Math.floor(workedMs / 60000));
    if (remainingMin > 0) {
      reminders.push({
        subject: g.subject,
        tag: g.tag || '',
        remainingMin,
        targetMin: todayTarget,
        time: g.reminder_time || '19:00',
        due: nowTime >= (g.reminder_time || '19:00')
      });
    }
  }

  return {
    books,
    goals,
    totals,
    detailedTotals,
    weeklyTotals,
    recentSessions,
    subjects,
    planSubjects: getPref('planSubjects', null),
    tags,
    onboarded,
    settings,
    reminders,
    duriBreak: getPref('duriBreak', null),
    streak: computeStreak(now),
    todayDow,
    feedbackItems
  };
}

export function readerState(id) {
  db.runSync('UPDATE books SET used=? WHERE id=?', Date.now(), id);
  return db.getFirstSync('SELECT page,ink,COALESCE(rotations,\'{}\') AS rotations FROM books WHERE id=?', id);
}

export const savePage = (id, page) => db.runSync('UPDATE books SET page=? WHERE id=?', page, id);
export const saveInk = (id, ink) => db.runSync('UPDATE books SET ink=? WHERE id=?', JSON.stringify(ink), id);
export const saveRotations = (id, rotations) => db.runSync('UPDATE books SET rotations=? WHERE id=?', JSON.stringify(rotations), id);

export function setGoal(subject, minutes, tag = '', days = null, reminderEnabled = true, reminderTime = '19:00') {
  const cleanTag = (tag || '').trim();
  rememberCategories(subject, cleanTag);
  const daysStr = Array.isArray(days) && days.length === 7 ? JSON.stringify(days.map(v => Math.max(0, Number(v) || 0))) : '';
  db.runSync(
    'INSERT OR REPLACE INTO plan_goals (id,subject,tag,minutes,days,reminder_enabled,reminder_time) VALUES (?,?,?,?,?,?,?)',
    `${subject}::${cleanTag}`, subject, cleanTag, minutes, daysStr, +reminderEnabled, reminderTime || '19:00'
  );
  if (!cleanTag) db.runSync('INSERT OR REPLACE INTO goals VALUES (?,?)', subject, minutes);
}

export function removeGoal(subject, tag = '') {
  const cleanTag = (tag || '').trim();
  db.runSync('DELETE FROM plan_goals WHERE id=?', `${subject}::${cleanTag}`);
  if (!cleanTag) db.runSync('DELETE FROM goals WHERE subject=?', subject);
}

export function saveSetup({ subjects, customSubjects, plans }) {
  db.withTransactionSync(() => {
    const selected = [...new Set(subjects.map(v => v.trim()).filter(Boolean))];
    setPref('planSubjects', selected);
    for (const subject of customSubjects) rememberCategories(subject, '');
    for (const subject of selected) {
      rememberCategories(subject, '');
      db.runSync('DELETE FROM plan_goals WHERE subject=?', subject);
      db.runSync('DELETE FROM goals WHERE subject=?', subject);
    }
    for (const p of plans) {
      if (p.subject && (p.minutes > 0 || (Array.isArray(p.days) && p.days.some(d => d > 0)))) {
        setGoal(p.subject.trim(), p.minutes || 0, p.tag || '', p.days || null, p.reminder_enabled !== false, p.reminder_time || '19:00');
      }
    }
    setPref('onboarded', true);
  });
}

export function saveSettings(next) {
  const curr = { ...DEFAULT_SETTINGS, ...getPref('settings', DEFAULT_SETTINGS) };
  setPref('settings', { ...curr, ...next });
}

export const saveDuriBreak = value => setPref('duriBreak', value);

export function saveFeedback(kind, message) {
  const clean = (message || '').trim();
  if (!clean) return;
  db.runSync('INSERT INTO feedback (kind,message,created) VALUES (?,?,?)', kind || 'Öneri', clean, Date.now());
}

export function startSession(subject, tag, startOverride = null) {
  const start = startOverride || Date.now();
  const row = db.runSync('INSERT INTO sessions (subject,tag,start,end) VALUES (?,?,?,?)', subject, tag, start, Date.now());
  return { id: row.lastInsertRowId, start };
}

export const checkpoint = id => db.runSync('UPDATE sessions SET end=? WHERE id=?', Date.now(), id);
export const checkpointAt = (id, endMs) => db.runSync('UPDATE sessions SET end=? WHERE id=?', endMs, id);
export const cancelSession = id => db.runSync('DELETE FROM sessions WHERE id=?', id);

export function creditSession(subject, tag, durationMs) {
  const end = Date.now();
  const start = Math.max(0, end - Math.max(0, durationMs));
  db.runSync('INSERT INTO sessions (subject,tag,start,end) VALUES (?,?,?,?)', subject, tag || '', start, end);
}

export function listSignatures() {
  return db.getAllSync('SELECT id, data, created FROM signatures ORDER BY created DESC');
}

export function saveSignature(strokes) {
  const id = 'sig-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  const json = JSON.stringify(strokes);
  db.runSync('INSERT INTO signatures (id,data,created) VALUES (?,?,?)', id, json, Date.now());
  return { id, data: json, created: Date.now() };
}

export function deleteSignature(id) {
  db.runSync('DELETE FROM signatures WHERE id=?', id);
}
