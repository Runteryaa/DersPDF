import React,{useEffect,useRef,useState} from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { loadReaderHtml,readPdfChunk } from './reader-source';
import { File, Paths } from 'expo-file-system';
import { fileFor } from './store';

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

export function BookCoverCapture(props){
  return props.job?<CoverJob key={props.job.key} {...props}/>:null;
}

function CoverJob({job,onCaptured,onFailed}){
  const webRef=useRef(null);
  const session=useRef(null);
  const settledRef=useRef(false);
  const [source,setSource]=useState(null);

  useEffect(()=>{
    let alive=true;
    settledRef.current=false;

    const timer=setTimeout(()=>{
      if(alive&&!settledRef.current){
        settledRef.current=true;
        onFailed?.(job.bookId,'timeout');
      }
    },14000);

    // A quick return to the library should not start another PDF read during a book switch.
    const start=setTimeout(async()=>{
      try{
        const file=fileFor(job.bookId);
        const length=file.size;
        if(!length)throw Error('PDF okunamadı.');
        const html=await loadReaderHtml();
        if(!alive||settledRef.current)return;
        session.current={file,length,id:null,request:0};
        setSource({html});
      }catch(e){
        if(alive&&!settledRef.current){
          settledRef.current=true;
          onFailed?.(job.bookId,e?.message||'load_error');
        }
      }
    },job.manual?0:700);

    return ()=>{alive=false;clearTimeout(start);clearTimeout(timer);session.current=null;settledRef.current=true;};
  },[job?.key]);

  function fail(reason){
    if(settledRef.current)return;
    settledRef.current=true;
    onFailed?.(job.bookId,reason);
  }

  async function onMessage(event){
    if(!job||settledRef.current)return;
    let m;
    try{m=JSON.parse(event.nativeEvent.data);}catch{return;}
    const active=session.current;
    if(!active||!m)return;
    const send=value=>webRef.current?.injectJavaScript('window.command('+JSON.stringify(value)+');true;');
    if(m.type==='ready'&&m.session&&!active.id){
      active.id=m.session;
      send({type:'cover',session:m.session,length:active.length,page:job.page});
      return;
    }
    if(m.type==='pdfBlock'&&m.session===active.id){
      const {request,offset,length}=m;
      if(!Number.isSafeInteger(request)||request<=active.request)return;
      active.request=request;
      try{
        const data=await readPdfChunk(active.file,active.length,offset,length);
        if(active===session.current&&!settledRef.current&&active.request===request)
          send({type:'pdfBlock',request,offset,data});
      }catch{fail('read_error');}
      return;
    }
    if(m.type==='cover'&&m.uri){
      settledRef.current=true;
      const targetPage=Math.max(1,Number(m.page)||job.page||1);
      const totalPages=Math.max(1,Number(m.total)||targetPage);
      let savedUri;
      try{
        const comma=m.uri.indexOf(',');
        if(comma>0){
          const bytes=base64ToBytes(m.uri.slice(comma+1));
          const file=new File(Paths.document,`cover-hd-${job.bookId}-p${targetPage}-${Date.now()}.jpg`);
          file.writeSync(bytes);
          savedUri=file.uri;
        }
        if(!savedUri)throw Error('cover_write_failed');
        onCaptured?.(job.bookId,savedUri,targetPage,totalPages);
      }catch{onFailed?.(job.bookId,'cover_write_failed');}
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
      onError={()=>fail('load_error')}
      onRenderProcessGone={()=>fail('renderer_gone')}
      onContentProcessDidTerminate={()=>fail('renderer_gone')}
      style={styles.webview}
    />
  </View>;
}

const styles=StyleSheet.create({
  host:{position:'absolute',width:2,height:2,left:-200,top:-200,opacity:0.01,overflow:'hidden'},
  webview:{width:2,height:2}
});
