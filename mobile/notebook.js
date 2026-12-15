// Uygulama içi defter: seçilen şablonla boş sayfalardan oluşan bir PDF üretir.
// Üretilen dosya normal bir PDF gibi kitaplığa eklenir; okuyucu, kalem, sayaç hepsi aynı çalışır.
import { PDFDocument, rgb } from 'pdf-lib';
import { File, Paths } from 'expo-file-system';

export const NOTEBOOK_TEMPLATES = [
  { id: 'lined', label: 'Çizgili' },
  { id: 'grid', label: 'Kareli' },
  { id: 'dots', label: 'Noktalı' },
  { id: 'blank', label: 'Boş' },
];
export const NOTEBOOK_PAGE_COUNTS = [20, 50, 100];

const W = 595, H = 842; // A4, pt
const MARGIN = 36;
// Çizgiler karanlık temada ters çevrildiğinde de görünsün diye orta tonda; açık renk koyu temada kaybolur.
const LINE = rgb(0.5, 0.55, 0.7);
const DOT = rgb(0.4, 0.44, 0.6);
const MARGIN_LINE = rgb(0.9, 0.5, 0.5);

function drawTemplate(page, template) {
  if (template === 'lined') {
    // Üstte başlık boşluğu bırakıp 28 pt aralıkla yatay çizgiler.
    for (let y = H - 84; y > MARGIN; y -= 28) {
      page.drawLine({ start: { x: MARGIN, y }, end: { x: W - MARGIN, y }, thickness: 0.6, color: LINE });
    }
    page.drawLine({ start: { x: MARGIN + 36, y: MARGIN }, end: { x: MARGIN + 36, y: H - MARGIN }, thickness: 0.8, color: MARGIN_LINE });
  } else if (template === 'grid') {
    for (let x = MARGIN; x <= W - MARGIN + 0.1; x += 20) {
      page.drawLine({ start: { x, y: MARGIN }, end: { x, y: H - MARGIN }, thickness: 0.4, color: LINE });
    }
    for (let y = MARGIN; y <= H - MARGIN + 0.1; y += 20) {
      page.drawLine({ start: { x: MARGIN, y }, end: { x: W - MARGIN, y }, thickness: 0.4, color: LINE });
    }
  } else if (template === 'dots') {
    for (let x = MARGIN; x <= W - MARGIN + 0.1; x += 20) {
      for (let y = MARGIN; y <= H - MARGIN + 0.1; y += 20) {
        page.drawCircle({ x, y, size: 0.9, color: DOT });
      }
    }
  }
}

// Boş defter PDF'ini geçici dosyaya yazar; {uri, name} döner (kitaplığa ekleme akışına verilir).
export async function createNotebookFile({ name, template = 'lined', pages = 50 }) {
  const count = Math.max(1, Math.min(200, Math.round(pages) || 1));
  const doc = await PDFDocument.create();
  const title = (name || 'Defter').trim() || 'Defter';
  doc.setTitle(title);
  for (let i = 0; i < count; i++) {
    drawTemplate(doc.addPage([W, H]), template);
  }
  const bytes = await doc.save();
  const safe = title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Defter';
  const file = new File(Paths.cache, `defter-${Date.now().toString(36)}.pdf`);
  file.writeSync(bytes);
  if (!file.exists || !file.size) throw new Error('Defter dosyası oluşturulamadı.');
  return { uri: file.uri, name: `${safe}.pdf`, mimeType: 'application/pdf', size: file.size, shared: true };
}
