import React,{useEffect,useRef,useState} from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import { fileFor } from './store';

let cachedHdCoverHtmlPromise=null;
async function getCoverRendererHtml(){
  if(!cachedHdCoverHtmlPromise){
    cachedHdCoverHtmlPromise=(async()=>{
      const asset=await Asset.fromModule(require('./pdf.reader')).downloadAsync();
      const rawHtml=await new File(asset.localUri).text();
      const modMatch=rawHtml.match(/import\('(data:text\/javascript;base64,[^']+)'\)/);
      const wrkMatch=rawHtml.match(/workerSrc='(data:text\/javascript;base64,[^']+)'/);
      if(!modMatch||!wrkMatch)throw Error('pdfjs_bundle_missing');
      const modUrl=modMatch[1],wrkUrl=wrkMatch[1];
      return `<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#fff"><script type="module">
const send=(type,p={})=>window.ReactNativeWebView.postMessage(JSON.stringify({type,...p}));
try{
  const pdfjs=await import('${modUrl}');
  pdfjs.GlobalWorkerOptions.workerSrc='${wrkUrl}';
  window.renderCover=async function({data,page}){
    try{
      const raw=atob(data),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      const doc=await pdfjs.getDocument({data:bytes,disableAutoFetch:true,disableStream:true}).promise;
      const total=doc.numPages||1;
      const target=Math.max(1,Math.min(Number(page)||1,total));
      const p=await doc.getPage(target);
      const rot=(p.rotate+360)%360;
      const base=p.getViewport({scale:1,rotation:rot});
      const scale=680/Math.max(1,base.width);
      const view=p.getViewport({scale,rotation:rot});
      const c=document.createElement('canvas');
      c.width=Math.ceil(view.width);
      c.height=Math.ceil(view.height);
      const ctx=c.getContext('2d',{alpha:false});
      ctx.fillStyle='#FFFFFF';
      ctx.fillRect(0,0,c.width,c.height);
      await p.render({canvasContext:ctx,viewport:view}).promise;
      send('thumb',{page:target,total,uri:c.toDataURL('image/jpeg',0.90)});
      try{await doc.destroy();}catch{}
    }catch(e){send('error',{message:e?.message||'cover_render_failed'});}
  };
  send('ready');
}catch(e){send('error',{message:e?.message||'pdfjs_init_failed'});}
</script></body></html>`;
    })().catch(e=>{cachedHdCoverHtmlPromise=null;throw e;});
  }
  return cachedHdCoverHtmlPromise;
}

const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64ToBytes(b64){
  const clean=b64.replace(/[^A-Za-z0-9+/=]/g,'');
  let len=Math.floor((clean.length*3)/4);
  if(clean.endsWith('=='))len-=2;
  else if(clean.endsWith('='))len-=1;
  const out=new Uint8Array(Math.max(0,len));
  let p=0;
  for(let i=0;i<clean.length;i+=4){
    const a=B64.indexOf(clean[i]);
    const b=B64.indexOf(clean[i+1]);
    const c=clean[i+2]==='='?0:B64.indexOf(clean[i+2]);
    const d=clean[i+3]==='='?0:B64.indexOf(clean[i+3]);
    const n=(a<<18)|(b<<12)|(c<<6)|d;
    if(p<out.length)out[p++]=(n>>16)&255;
    if(p<out.length&&clean[i+2]!=='=')out[p++]=(n>>8)&255;
    if(p<out.length&&clean[i+3]!=='=')out[p++]=(n&255);
  }
  return out;
}

export function BookCoverCapture({job,onCaptured,onFailed}){
  const webRef=useRef(null);
  const payloadRef=useRef(null);
  const settledRef=useRef(false);
  const [source,setSource]=useState(null);

  useEffect(()=>{
    if(!job){setSource(null);return;}
    let alive=true;
    settledRef.current=false;
    setSource(null);

    const timer=setTimeout(()=>{
      if(alive&&!settledRef.current){
        settledRef.current=true;
        onFailed?.(job.bookId,'timeout');
      }
    },14000);

    // A quick return to the library should not start another PDF read during a book switch.
    const start=setTimeout(async()=>{
      try{
        const [html,data]=await Promise.all([getCoverRendererHtml(),fileFor(job.bookId).base64()]);
        if(!alive)return;
        payloadRef.current={data,page:Math.max(1,Number(job.page)||1)};
        setSource({html});
      }catch(e){
        if(alive&&!settledRef.current){
          settledRef.current=true;
          onFailed?.(job.bookId,e?.message||'load_error');
        }
      }
    },job.manual?0:700);

    return ()=>{alive=false;clearTimeout(start);clearTimeout(timer);payloadRef.current=null;};
  },[job?.key]);

  function onMessage(event){
    if(!job||settledRef.current)return;
    let m;
    try{m=JSON.parse(event.nativeEvent.data);}catch{return;}
    if(m.type==='ready'&&payloadRef.current){
      webRef.current?.injectJavaScript('window.renderCover&&window.renderCover('+JSON.stringify(payloadRef.current)+');true;');
      return;
    }
    if(m.type==='thumb'&&m.uri){
      settledRef.current=true;
      const targetPage=Math.max(1,Number(m.page)||job.page||1);
      const totalPages=Math.max(1,Number(m.total)||targetPage);
      let savedUri=m.uri;
      try{
        const comma=m.uri.indexOf(',');
        if(comma>0){
          const bytes=base64ToBytes(m.uri.slice(comma+1));
          const file=new File(Paths.document,`cover-hd-${job.bookId}-p${targetPage}-${Date.now()}.jpg`);
          file.writeSync(bytes);
          savedUri=file.uri;
        }
      }catch{}
      onCaptured?.(job.bookId,savedUri,targetPage,totalPages);
      return;
    }
    if(m.type==='error'){
      settledRef.current=true;
      onFailed?.(job.bookId,m.message||'render_error');
    }
  }

  if(!job||!source)return null;

  return <View pointerEvents="none" accessibilityElementsHidden style={styles.host}>
    <WebView
      key={job.key}
      ref={webRef}
      source={source}
      originWhitelist={['*']}
      javaScriptEnabled
      onMessage={onMessage}
      style={styles.webview}
    />
  </View>;
}

const styles=StyleSheet.create({
  host:{position:'absolute',width:2,height:2,left:-200,top:-200,opacity:0.01,overflow:'hidden'},
  webview:{width:2,height:2}
});
