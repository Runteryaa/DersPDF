import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import { library } from './library.js';

GlobalWorkerOptions.workerSrc = worker;
const el = id => document.getElementById(id);
const paper = el('paper'), ink = el('ink'), ctx = ink.getContext('2d');
let book, original, filename, viewport, pageNumber = 1, busy = false;
let strokes = new Map(), active, documentTask;

function controls() {
  el('file').disabled = el('demo').disabled = busy;
  el('actions').disabled = !book || busy;
  el('prev').disabled = busy || !book || pageNumber === 1;
  el('next').disabled = busy || !book || pageNumber === book.numPages;
  el('undo').disabled = busy || !strokes.get(pageNumber)?.length;
}
async function task(action) {
  if (busy) return;
  busy = true;
  active = null;
  controls();
  try { await action(); }
  catch (error) { el('status').textContent = 'İşlem tamamlanamadı. ' + error.message; }
  finally { busy = false; controls(); }
}
function paint() {
  ctx.clearRect(0, 0, ink.width, ink.height);
  ctx.strokeStyle = ctx.fillStyle = '#ac315d';
  ctx.lineWidth = 2.6 * viewport.scale;
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const line of strokes.get(pageNumber) || []) {
    const [first, ...rest] = line.map(p => viewport.convertToViewportPoint(...p));
    ctx.beginPath();
    if (!rest.length) { ctx.arc(...first,ctx.lineWidth / 2,0,2*Math.PI); ctx.fill(); continue; }
    ctx.moveTo(...first);
    for (const point of rest) ctx.lineTo(...point);
    ctx.stroke();
  }
}
async function render(doc, number) {
  const page = await doc.getPage(number);
  const base = page.getViewport({scale:1});
  const view = page.getViewport({scale:Math.min(1600/base.width, 2200/base.height)});
  const buffer = document.createElement('canvas');
  buffer.width = Math.ceil(view.width); buffer.height = Math.ceil(view.height);
  await page.render({canvasContext:buffer.getContext('2d'),viewport:view}).promise;
  paper.width = ink.width = buffer.width; paper.height = ink.height = buffer.height;
  paper.getContext('2d').drawImage(buffer,0,0);
  viewport = view; pageNumber = number;
  el('page').textContent = number + ' / ' + doc.numPages;
  el('sheet').hidden = false; el('empty').hidden = true;
}
async function open(bytes, name, meta, saved) {
  const loading = getDocument({data:bytes.slice(),isEvalSupported:false});
  const doc = await loading.promise;
  try { await render(doc,saved?.page || 1); } catch (error) { await loading.destroy(); throw error; }
  const previous = documentTask;
  documentTask = loading;
  book = doc; original = bytes; filename = name; strokes = saved?.strokes || new Map();
  shelf.reader(meta,name); paint();
  clearShare();
  el('status').textContent = name;
  if (previous) await previous.destroy();
}
const shelf = await library(open,task);
el('keep').onclick = () => shelf.stage(original,filename);
el('file').onchange = e => task(async () => {
  const file = e.target.files[0]; e.target.value = '';
  if (file) {
    const bytes=new Uint8Array(await file.arrayBuffer());
    const preview=getDocument({data:bytes.slice(),isEvalSupported:false});
    try {await preview.promise;} finally {await preview.destroy();}
    shelf.stage(bytes,file.name);
  }
});
el('demo').onclick = () => task(async () => {
  const pdf = await PDFDocument.create(), p = pdf.addPage([480,540]);
  p.drawText('Matematik', {x:40,y:460,size:32});
  p.drawText('3x + 4 = 19', {x:40,y:370,size:22});
  p.drawText('x = ?', {x:40,y:318,size:20});
  p.drawText('A) 3           B) 4           C) 5           D) 6', {x:40,y:250,size:16});
  await open(await pdf.save(),'Matematik.pdf');
});
for (const [button, delta] of [['prev',-1],['next',1]]) {
  el(button).onclick = () => task(async () => { await render(book,pageNumber+delta); paint(); await shelf.save(pageNumber,strokes); });
}
function point(e) {
  const box = ink.getBoundingClientRect();
  return viewport.convertToPdfPoint((e.clientX-box.left)*ink.width/box.width,(e.clientY-box.top)*ink.height/box.height);
}
ink.onpointerdown = e => {
  if (busy || active || e.button !== 0) return;
  const points = [point(e)];
  if (!strokes.has(pageNumber)) strokes.set(pageNumber,[]);
  strokes.get(pageNumber).push(points);
  active = {id:e.pointerId,points}; ink.setPointerCapture(e.pointerId); paint(); controls();
};
ink.onpointermove = e => { if (active?.id === e.pointerId) { active.points.push(point(e)); paint(); } };
ink.onlostpointercapture = () => { active = null; shelf.save(pageNumber,strokes); };
el('undo').onclick = () => { strokes.get(pageNumber)?.pop(); paint(); controls(); shelf.save(pageNumber,strokes); };
async function copyBytes(marked) {
  let bytes = original;
  if (marked && strokes.size) {
    const pdf = await PDFDocument.load(original);
    const pages = pdf.getPages(), color = rgb(172/255,49/255,93/255);
    for (const [number,lines] of strokes) {
      const page = pages[number-1];
      for (const line of lines) {
        if (line.length === 1) page.drawCircle({x:line[0][0],y:line[0][1],size:1.3,color});
        for (let i=1;i<line.length;i++) {
          const [x,y] = line[i-1], [ex,ey] = line[i];
          page.drawLine({start:{x,y},end:{x:ex,y:ey},thickness:2.6,color,lineCap:1});
        }
      }
    }
    bytes = await pdf.save();
  }
  return bytes;
}
async function exportCopy(marked) {
  const bytes = await copyBytes(marked);
  const name = filename.replace(/\.pdf$/i,'') + (marked ? '-cizimli' : '-temiz') + '.pdf';
  const file = new File([bytes],name,{type:'application/pdf'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file); link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),60000);
  el('status').textContent = name + ' indirilmeye hazırlandı.';
}
const markedEdition = () => el('edition').value === 'marked';
function clearShare() {
  el('result').hidden = el('address').hidden = true;
  el('address').value = '';
}
ink.addEventListener('pointerdown',clearShare);
el('undo').addEventListener('click',clearShare);
el('download').onclick = () => task(() => exportCopy(markedEdition()));
el('edition').onchange = clearShare;
async function createLink(local) {
  let origin = location.origin;
  if (local) {
    const receiver = await fetch('/api/local-receiver',{method:'POST',headers:{'X-DersPDF':'qr'}});
    if (!receiver.ok) throw Error('Yerel ağ açılamadı. Wi-Fi veya Ethernet bağlantısını kontrol et.');
    origin = (await receiver.json()).origin;
  }
  const response = await fetch('/api/shares',{method:'POST',headers:{'Content-Type':'application/pdf'},body:await copyBytes(markedEdition())});
  if (!response.ok) throw Error(response.status === 413 ? 'Bu prototip en fazla 64 MB destekliyor.' : 'Bağlantı oluşturulamadı.');
  const {id} = await response.json();
  const link = new URL('/',origin);
  link.searchParams.set('kitap',id);
  return link.href;
}
el('marked').onclick = () => task(async () => {
  clearShare();
  el('status').textContent = 'QR hazırlanıyor…';
  el('address').value = await createLink(true);
  await QRCode.toCanvas(el('qr'),el('address').value,{width:320,margin:4});
  el('result').hidden = false;
  el('status').textContent = 'Kitap yerel ağdan alınmaya hazır.';
});
el('send').onclick = () => task(async () => {
  const url = el('address').value || await createLink(false);
  el('address').value = url;
  el('address').hidden = false;
  if (navigator.share) {
    try { await navigator.share({title:'DersPDF',url}); return; }
    catch (error) { if (error.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); el('status').textContent = 'Bağlantı kopyalandı.'; }
  catch { el('address').select(); el('status').textContent = 'Seçili bağlantıyı kopyalayabilirsin.'; }
});
if (navigator.canShare?.({files:[new File([''],'kitap.pdf',{type:'application/pdf'})]})) {
  el('nearby').hidden = false;
  el('nearby').onclick = () => task(async () => {
    const file = new File([await copyBytes(markedEdition())],filename,{type:'application/pdf'});
    try { await navigator.share({files:[file]}); }
    catch (error) { if (error.name !== 'AbortError') throw error; }
  });
}
const sharedId = new URLSearchParams(location.search).get('kitap');
controls();
if (sharedId) task(async () => {
  el('status').textContent = 'Paylaşılan kitap açılıyor…';
  const response = await fetch('/api/shares/'+encodeURIComponent(sharedId));
  if (!response.ok) throw Error('Paylaşılan kitaba ulaşılamadı.');
  await open(new Uint8Array(await response.arrayBuffer()),'Paylaşılan kitap.pdf');
});
