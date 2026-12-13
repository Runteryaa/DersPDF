import { createStore, get, set, entries } from 'idb-keyval';

const catalog = createStore('derspdf-catalog','books');
const files = createStore('derspdf-files','content');
const study = createStore('derspdf-study','records');
const el = id => document.getElementById(id);
const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8,'0')).join('');
let books = [], goals = [], filter = 'Tümü', pending, session, readerId;

function subjects() {
  return [...new Set(['Matematik','Türkçe',...books.map(b=>b.subject),...goals.map(g=>g.subject),'+'])];
}
function options(select, values) {
  select.replaceChildren(...values.map(value => new Option(value === '+' ? '+ · Sonra düzenle' : value,value)));
}
function duration(ms) {
  const seconds = Math.floor(ms/1000);
  return seconds < 60 && seconds > 0 ? seconds+' sn' : Math.floor(seconds/60)+' dk';
}
export async function library(openBook, run) {
  async function refresh() {
    books = (await entries(catalog)).map(([,v])=>v).sort((a,b)=>b.used-a.used);
    const records = await entries(study);
    goals = records.filter(([k])=>k.startsWith('goal:')).map(([,v])=>v);
    const start = new Date(); start.setHours(0,0,0,0);
    const end = new Date(start); end.setDate(end.getDate()+1);
    let total = 0;
    const totals = new Map();
    for (const [key,r] of records) {
      if (!key.startsWith('session:')) continue;
      const ms = Math.max(0,Math.min(r.end,+end)-Math.max(r.start,+start));
      total += ms; totals.set(r.subject,(totals.get(r.subject)||0)+ms);
    }
    el('total').textContent = duration(total);
    el('date').textContent = new Intl.DateTimeFormat('tr',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
    options(el('subjects'),subjects());
    options(el('tags'),[...new Set(['TYT','AYT',...books.map(b=>b.sub).filter(Boolean)])]);
    el('progress').replaceChildren(...goals.map(g=>{
      const row=document.createElement('div'), bar=document.createElement('progress');
      const done=totals.get(g.subject)||0;
      row.className='goal'; row.textContent=g.subject+' · '+duration(done)+' / '+g.minutes+' dk';
      bar.max=g.minutes*60000;bar.value=done;bar.setAttribute('aria-label',g.subject);row.append(bar);return row;
    }));
    renderShelf();
  }
  function renderShelf() {
    el('filters').replaceChildren(...['Tümü',...subjects()].map(label=>{
      const btn=document.createElement('button');btn.textContent=label;btn.setAttribute('aria-pressed',filter===label);
      btn.onclick=()=>{filter=label;renderShelf();};return btn;
    }));
    const visible=books.filter(b=>filter==='Tümü'||b.subject===filter);
    el('books').replaceChildren(...visible.map(b=>{
      const btn=document.createElement('button'), text=document.createElement('span');
      const title=document.createElement('b'), detail=document.createElement('small');
      btn.className='book'; title.textContent=b.name;detail.textContent=[b.subject,b.sub].filter(Boolean).join(' › ');
      text.append(title,detail);btn.append(text);
      btn.onclick=()=>run(async()=>{
        const bytes=await get(b.id,files), saved=await get('reader:'+b.id,files);
        await openBook(bytes,b.name,b,saved);
        await set(b.id,{...b,used:Date.now()},catalog);
      });return btn;
    }));
    if (!visible.length) el('books').textContent=books.length?'Bu derste henüz kitap yok.':'İlk kitabını eklemek için PDF seç.';
  }
  function stage(bytes,name) {
    pending={bytes,name};el('importName').textContent=name;el('category').value=filter==='Tümü'?'+':filter;
    el('sub').value='';el('count').checked=true;updateFields();el('importDialog').showModal();
  }
  function updateFields() {
    const later=el('category').value.trim()==='+';
    el('subLabel').hidden=later;el('countLabel').hidden=!later;
  }
  el('category').oninput=updateFields;
  el('importForm').onsubmit=e=>{
    e.preventDefault();run(async()=>{
      const subject=el('category').value.trim();if (!subject||!pending) return;
      const id=newId(), {name,bytes}=pending;
      const meta={id,name,subject,sub:subject==='+'?'':el('sub').value.trim(),count:subject!=='+'||el('count').checked,used:Date.now()};
      await set(id,bytes,files);await set(id,meta,catalog);
      pending=null;filter=subject;el('importDialog').close();await home();el('status').textContent=name+' kitaplığına eklendi.';
    });
  };
  el('editGoal').onclick=()=>{el('goalSubject').value=filter==='Tümü'?'Matematik':filter;loadGoal();el('goalDialog').showModal();};
  function loadGoal(){el('minutes').value=goals.find(g=>g.subject===el('goalSubject').value)?.minutes||30;}
  el('goalSubject').oninput=loadGoal;
  el('goalForm').onsubmit=e=>{e.preventDefault();run(async()=>{
    const subject=el('goalSubject').value.trim();if(!subject)return;
    await set('goal:'+subject,{subject,minutes:Number(el('minutes').value)},study);el('goalDialog').close();await refresh();
  });};
  document.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
  function checkpoint() {
    if (!session) return;
    const end=Date.now();
    el('elapsed').textContent=duration(end-session.start);
    return set(session.id,{...session,end},study);
  }
  async function stop(){
    if(!session)return;
    const write=checkpoint();session=null;await write;el('timer').textContent='Çalışmayı başlat';el('sessionSubject').disabled=false;
  }
  el('timer').onclick=()=>run(async()=>{
    if(session){await stop();return;}
    const subject=el('sessionSubject').value;
    session={id:'session:'+newId(),subject,sub:subject===readerId?.subject?readerId.sub:'',start:Date.now()};
    el('timer').textContent='Çalışmayı bitir';el('sessionSubject').disabled=true;await checkpoint();
  });
  setInterval(()=>{if(session)checkpoint().catch(e=>el('status').textContent=e.message);},1000);
  function reader(meta,name) {
    readerId=meta;
    el('home').hidden=true;el('workspace').hidden=false;
    el('bookTitle').textContent=name.replace(/\.pdf$/i,'');
    options(el('sessionSubject'),[...new Set(['Genel',...subjects()])]);
    el('sessionSubject').value=meta?.subject||'Genel';el('timer').disabled=meta?.count===false;
    el('elapsed').textContent=meta?.count===false?'Bu kitapta süre kaydı kapalı.':'';
    el('keep').hidden=!!meta;
  }
  async function home(){
    await stop(); readerId=null;
    el('workspace').hidden=true;el('home').hidden=false;
    if(location.search)history.replaceState(null,'',location.pathname);
    await refresh();
  }
  el('back').onclick=()=>run(async()=>{await home();el('status').textContent='';});
  await refresh();
  return {stage,reader,save(page,strokes){
    if(readerId) return set('reader:'+readerId.id,{page,strokes},files).catch(e=>el('status').textContent='Okuma kaydedilemedi. '+e.message);
  }};
}
