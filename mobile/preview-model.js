import { PDFHexString } from 'pdf-lib';
import wrapAnnotationText from './annotation-text.cjs';

export const PEN_COLORS = [
  { hex: '#1f1b24', label: 'Kömür' },
  { hex: '#ac315d', label: 'Mürdüm' },
  { hex: '#2563eb', label: 'Mavi' },
  { hex: '#15803d', label: 'Yeşil' },
  { hex: '#dc2626', label: 'Kırmızı' },
  { hex: '#d97706', label: 'Kehribar' },
  { hex: '#ffffff', label: 'Beyaz' },
  { hex: '#64748b', label: 'Duman' },
  { hex: '#7c2d12', label: 'Kestane' },
  { hex: '#ea580c', label: 'Turuncu' },
  { hex: '#a16207', label: 'Hardal' },
  { hex: '#65a30d', label: 'Fıstık' },
  { hex: '#0f766e', label: 'Petrol' },
  { hex: '#0891b2', label: 'Camgöbeği' },
  { hex: '#4338ca', label: 'Çivit' },
  { hex: '#7e22ce', label: 'Mor' },
  { hex: '#db2777', label: 'Fuşya' },
  { hex: '#fb7185', label: 'Mercan' }
];

export const HIGHLIGHT_COLORS = [
  { hex: '#facc15', label: 'Sarı' },
  { hex: '#4ade80', label: 'Yeşil' },
  { hex: '#60a5fa', label: 'Mavi' },
  { hex: '#f472b6', label: 'Pembe' },
  { hex: '#c084fc', label: 'Lavanta' },
  { hex: '#fb923c', label: 'Turuncu' },
  { hex: '#2dd4bf', label: 'Turkuaz' },
  { hex: '#a3e635', label: 'Limon yeşili' },
  { hex: '#fda4af', label: 'Mercan' },
  { hex: '#a5b4fc', label: 'Açık çivit' },
  { hex: '#cbd5e1', label: 'Gümüş' },
  { hex: '#fde68a', label: 'Vanilya' }
];

export const SHAPE_COLORS = [
  { hex: 'transparent', label: 'Şeffaf' },
  { hex: '#1f1b24', label: 'Siyah' },
  { hex: '#6b21a8', label: 'Mürdüm' },
  { hex: '#2563eb', label: 'Mavi' },
  { hex: '#dc2626', label: 'Kırmızı' },
  { hex: '#16a34a', label: 'Yeşil' },
  { hex: '#facc15', label: 'Sarı' },
  { hex: '#f3eefa', label: 'Lavanta' }
];

export const NOTE_COLORS = [
  { hex: '#fef08a', label: 'Sarı' },
  { hex: '#e9d5ff', label: 'Lavanta' },
  { hex: '#fed7aa', label: 'Kayısı' },
  { hex: '#bbf7d0', label: 'Nane' },
  { hex: '#fecdd3', label: 'Gül' }
];

export const STROKE_STYLES = [
  { id: 'solid', label: 'Düz' },
  { id: 'dashed', label: 'Kesik' },
  { id: 'dotted', label: 'Noktalı' }
];

export const FONT_FAMILIES = [
  { id: 'sans', label: 'Sans' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Eş Aralıklı' }
];

export const ERASER_SIZES = [
  { size: 10, label: 'Küçük' },
  { size: 20, label: 'Orta' },
  { size: 34, label: 'Büyük' }
];

export function makeId(prefix = 'a') {
  return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
}

export function normalizeAnnotations(raw) {
  if (!raw) return { v: 2, pages: {} };
  if (raw.v === 2 && raw.pages && typeof raw.pages === 'object') {
    const pages = {};
    for (const [k, list] of Object.entries(raw.pages)) {
      if (Array.isArray(list)) pages[String(k)] = list;
    }
    const out = { v: 2, pages };
    if (raw.archive && typeof raw.archive === 'object') out.archive = raw.archive;
    return out;
  }
  // Migrate legacy stroke dictionary { "1": [ [[x,y],...], { p, c, w, h } ] }
  const pages = {};
  for (const [k, list] of Object.entries(raw)) {
    if (!Array.isArray(list)) continue;
    pages[String(k)] = list.map((item, idx) => {
      if (Array.isArray(item)) {
        return { id: `leg-${k}-${idx}`, type: 'pen', points: item, color: '#ac315d', thickness: 2.6, opacity: 1, style: 'solid' };
      }
      if (item && Array.isArray(item.p)) {
        return {
          id: `leg-${k}-${idx}`,
          type: item.h ? 'highlighter' : 'pen',
          mode: item.h ? 'freehand' : undefined,
          points: item.p,
          color: item.c || (item.h ? '#facc15' : '#ac315d'),
          thickness: item.w || (item.h ? 14 : 2.6),
          opacity: item.h ? 0.36 : 1,
          style: 'solid'
        };
      }
      return item;
    }).filter(Boolean);
  }
  return { v: 2, pages };
}

export function countAnnotations(storeData) {
  const norm = normalizeAnnotations(storeData);
  let total = 0;
  for (const list of Object.values(norm.pages)) total += list.length;
  return total;
}

export function hexToRgbTuple(hex) {
  if (!hex || hex === 'transparent') return null;
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.replace(/./g, x => x + x) : clean.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [0.12, 0.1, 0.14];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function asciiSafe(str = '') {
  const map = { 'ğ': 'g', 'Ğ': 'G', 'ş': 's', 'Ş': 'S', 'ı': 'i', 'İ': 'I', 'ö': 'o', 'Ö': 'O', 'ü': 'u', 'Ü': 'U', 'ç': 'c', 'Ç': 'C' };
  return String(str).replace(/[ğĞşŞıİöÖüÜçÇ]/g, ch => map[ch] || ch).replace(/[^\x20-\x7E\n]/g, '?');
}

export async function exportAnnotatedPdf(doc, storeData, rotations, { StandardFonts, degrees, rgb, onProgress }) {
  const norm = normalizeAnnotations(storeData);
  const pages = doc.getPages();
  const toRgb = hex => {
    const t = hexToRgbTuple(hex);
    return t ? rgb(t[0], t[1], t[2]) : undefined;
  };

  let fontSans = null, fontBold = null, fontItalic = null, fontSerif = null, fontMono = null;
  const getFont = async (family, bold, italic) => {
    if (family === 'serif') return fontSerif || (fontSerif = await doc.embedFont(StandardFonts.TimesRoman));
    if (family === 'mono') return fontMono || (fontMono = await doc.embedFont(StandardFonts.Courier));
    if (bold) return fontBold || (fontBold = await doc.embedFont(StandardFonts.HelveticaBold));
    if (italic) return fontItalic || (fontItalic = await doc.embedFont(StandardFonts.HelveticaOblique));
    return fontSans || (fontSans = await doc.embedFont(StandardFonts.Helvetica));
  };

  const annotatedEntries = Object.entries(norm.pages);
  for (let idx = 0; idx < annotatedEntries.length; idx++) {
    // Her çizimli sayfadan önce ilerleme bildirilir (idx sayfa tamamlandı, toplam annotatedEntries.length).
    onProgress?.(idx, annotatedEntries.length);
    const [pageKey, items] = annotatedEntries[idx];
    const p = pages[Number(pageKey) - 1];
    if (!p || !Array.isArray(items)) continue;
    for (const item of items) {
      const opacity = typeof item.opacity === 'number' ? item.opacity : 1;
      if (item.type === 'pen' || item.type === 'sketch' || (item.type === 'highlighter' && item.mode === 'freehand')) {
        const pts = item.points || [];
        const col = toRgb(item.color || '#ac315d');
        const thick = item.thickness || (item.type === 'highlighter' ? 14 : 2.6);
        const op = item.type === 'highlighter' ? Math.min(0.65, item.opacity ?? 0.36) : opacity;
        if (pts.length === 1) {
          p.drawCircle({ x: pts[0][0], y: pts[0][1], size: thick / 2, color: col, opacity: op });
        }
        for (let i = 1; i < pts.length; i++) {
          p.drawLine({ start: { x: pts[i - 1][0], y: pts[i - 1][1] }, end: { x: pts[i][0], y: pts[i][1] }, thickness: thick, color: col, opacity: op, lineCap: 1 });
        }
      } else if (item.type === 'highlighter' && item.rects) {
        const col = toRgb(item.color || '#facc15');
        const op = Math.min(0.55, item.opacity ?? 0.36);
        for (const [x, y, w, h] of item.rects) {
          p.drawRectangle({ x, y, width: w, height: h, color: col, opacity: op });
        }
      } else if ((item.type === 'underline' || item.type === 'strike') && item.rects) {
        const col = toRgb(item.color || '#dc2626');
        for (const [x, y, w, h] of item.rects) {
          const ly = item.type === 'underline' ? y + Math.max(1, h * 0.1) : y + h * 0.48;
          p.drawLine({ start: { x, y: ly }, end: { x: x + w, y: ly }, thickness: Math.max(1.2, h * 0.1), color: col, opacity });
        }
      } else if (item.type === 'rect') {
        p.drawRectangle({
          x: item.x, y: item.y, width: item.w, height: item.h,
          borderColor: toRgb(item.stroke || '#6b21a8'),
          borderWidth: item.thickness ?? 2,
          color: item.fill && item.fill !== 'transparent' ? toRgb(item.fill) : undefined,
          opacity: item.fill && item.fill !== 'transparent' ? opacity * 0.35 : opacity,
          borderOpacity: opacity
        });
      } else if (item.type === 'circle') {
        p.drawEllipse({
          x: item.x + item.w / 2, y: item.y + item.h / 2,
          xScale: Math.abs(item.w) / 2, yScale: Math.abs(item.h) / 2,
          borderColor: toRgb(item.stroke || '#2563eb'),
          borderWidth: item.thickness ?? 2,
          color: item.fill && item.fill !== 'transparent' ? toRgb(item.fill) : undefined,
          opacity: item.fill && item.fill !== 'transparent' ? opacity * 0.35 : opacity,
          borderOpacity: opacity
        });
      } else if (item.type === 'line' || item.type === 'arrow') {
        const col = toRgb(item.stroke || '#dc2626');
        const thick = item.thickness ?? 2.5;
        p.drawLine({ start: { x: item.x1, y: item.y1 }, end: { x: item.x2, y: item.y2 }, thickness: thick, color: col, opacity, lineCap: 1 });
        if (item.type === 'arrow') {
          const ang = Math.atan2(item.y2 - item.y1, item.x2 - item.x1);
          const head = Math.max(9, thick * 4);
          const a1 = ang + Math.PI * 0.82, a2 = ang - Math.PI * 0.82;
          p.drawLine({ start: { x: item.x2, y: item.y2 }, end: { x: item.x2 + Math.cos(a1) * head, y: item.y2 + Math.sin(a1) * head }, thickness: thick, color: col, opacity, lineCap: 1 });
          p.drawLine({ start: { x: item.x2, y: item.y2 }, end: { x: item.x2 + Math.cos(a2) * head, y: item.y2 + Math.sin(a2) * head }, thickness: thick, color: col, opacity, lineCap: 1 });
        }
      } else if (item.type === 'freeform' && item.points?.length > 1) {
        const col = toRgb(item.stroke || '#6b21a8');
        const thick = item.thickness ?? 2.5;
        const pts = item.points;
        for (let i = 1; i < pts.length; i++) {
          p.drawLine({ start: { x: pts[i - 1][0], y: pts[i - 1][1] }, end: { x: pts[i][0], y: pts[i][1] }, thickness: thick, color: col, opacity, lineCap: 1 });
        }
        if (item.closed && pts.length > 2) {
          p.drawLine({ start: { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] }, end: { x: pts[0][0], y: pts[0][1] }, thickness: thick, color: col, opacity, lineCap: 1 });
        }
      } else if (item.type === 'textbox') {
        if (item.bg && item.bg !== 'transparent') {
          p.drawRectangle({ x: item.x, y: item.y, width: item.w, height: item.h, color: toRgb(item.bg), opacity: opacity * 0.9 });
        }
        const font = await getFont(item.fontFamily, item.bold, item.italic);
        const fs = item.fontSize || 14;
        const col = toRgb(item.color || '#1f1b24');
        const width = Math.max(10, item.w - 12);
        const measure = line => font.widthOfTextAtSize(line, fs);
        const lines = wrapAnnotationText(asciiSafe(item.text || ''), measure, width);
        let cy = item.y + item.h - fs - 4;
        for (const line of lines) {
          if (cy < item.y) break;
          if (line) {
            const lineWidth = measure(line);
            const offset = item.align === 'center' ? (width - lineWidth) / 2 : item.align === 'right' ? width - lineWidth : 0;
            const x = item.x + 6 + offset;
            p.drawText(line, { x, y: cy, size: fs, font, color: col, opacity });
            if (item.underline) p.drawLine({ start: { x, y: cy - 2 }, end: { x: x + lineWidth, y: cy - 2 }, thickness: 1, color: col, opacity });
          }
          cy -= fs * 1.28;
        }
      } else if (item.type === 'note') {
        const col = toRgb(item.color || '#fef08a');
        p.drawRectangle({ x: item.x - 10, y: item.y - 10, width: 20, height: 20, color: col, borderColor: rgb(0.42, 0.13, 0.66), borderWidth: 1.5, opacity });
        if (item.text?.trim()) {
          const annotation = doc.context.obj({
            Type: 'Annot', Subtype: 'Text', Name: 'Comment',
            Rect: [item.x - 10, item.y - 10, item.x + 10, item.y + 10],
            Contents: PDFHexString.fromText(item.text),
            C: hexToRgbTuple(item.color || '#fef08a') || [1, 0.94, 0.54],
          });
          p.node.addAnnot(doc.context.register(annotation));
        }
      } else if (item.type === 'signature' && item.strokes) {
        const col = toRgb(item.color || '#1f1b24');
        for (const st of item.strokes) {
          for (let i = 1; i < st.length; i++) {
            const x1 = item.x + st[i - 1][0] * item.w;
            const y1 = item.y + (1 - st[i - 1][1]) * item.h;
            const x2 = item.x + st[i][0] * item.w;
            const y2 = item.y + (1 - st[i][1]) * item.h;
            p.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 2, color: col, opacity, lineCap: 1 });
          }
        }
      }
    }
  }

  for (const [pageKey, extraRot] of Object.entries(rotations || {})) {
    const p = pages[Number(pageKey) - 1];
    if (p && extraRot) p.setRotation(degrees((p.getRotation().angle + extraRot + 360) % 360));
  }
}
