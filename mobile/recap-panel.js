import React,{useMemo,useRef,useState} from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import Svg,{Defs,LinearGradient,Rect,Stop} from 'react-native-svg';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { Lock, Share2 } from 'lucide-react-native';
import { Button, EntryMotion, haptic, Mascot, useTheme } from './ui';
import { recapData } from './store';

const MONTHS=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];

function formatDur(ms){
  if(!ms||ms<=0)return '0 dk';
  // Ana ekrandaki formatDuration ile aynı kural: dakika aşağı yuvarlanır, 1 dk altı saniye gösterilir.
  if(ms<60000)return Math.floor(ms/1000)+' sn';
  const min=Math.floor(ms/60000),h=Math.floor(min/60),m=min%60;
  if(h>0&&m>0)return `${h} sa ${m} dk`;
  if(h>0)return `${h} sa`;
  return `${m} dk`;
}

const dayStart=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();

// Dönemler: son 7 gün / bu ay / bu yıl ve bir önceki eşdeğeri (karşılaştırma için).
function periodRange(kind,now=new Date()){
  if(kind==='week'){
    const since=dayStart(now)-6*86400000;
    return {since,until:now.getTime(),prevSince:since-7*86400000,prevUntil:since,label:'Son 7 gün',vs:'önceki 7 güne göre'};
  }
  if(kind==='month'){
    const since=new Date(now.getFullYear(),now.getMonth(),1).getTime();
    const prevSince=new Date(now.getFullYear(),now.getMonth()-1,1).getTime();
    return {since,until:now.getTime(),prevSince,prevUntil:since,label:`${MONTHS[now.getMonth()]} ${now.getFullYear()}`,vs:'geçen aya göre'};
  }
  const since=new Date(now.getFullYear(),0,1).getTime();
  const prevSince=new Date(now.getFullYear()-1,0,1).getTime();
  return {since,until:now.getTime(),prevSince,prevUntil:since,label:`${now.getFullYear()} yılı`,vs:'geçen yıla göre'};
}

function useRecap(kind){
  return useMemo(()=>{
    const range=periodRange(kind);
    const cur=recapData(range.since,range.until);
    const prev=recapData(range.prevSince,range.prevUntil);
    const delta=prev.totalMs>0?Math.round((cur.totalMs-prev.totalMs)/prev.totalMs*100):null;
    return {range,cur,prev,delta};
  },[kind]);
}

function hourLabel(h){
  if(h===null||h===undefined)return '—';
  const pad=n=>String(n).padStart(2,'0');
  return `${pad(h)}:00 – ${pad((h+1)%24)}:00`;
}

// Paylaşılabilir kart: sabit boyutlu, tema renklerinden bağımsız (görsel olarak sabit çıkar).
function RecapCard({data,cardRef}){
  const {range,cur,delta}=data;
  const rows=[
    ['En çok çalıştığın ders',cur.topSubject?cur.topSubject.name:'—'],
    ['En verimli saatin',hourLabel(cur.bestHour)],
    ['Aktif gün',`${cur.activeDays} gün`],
    ['Çözdüğün Takıldım sorusu',`${cur.solved}`],
    ...(cur.topBook?[['En çok vakit verdiğin kitap',cur.topBook]]:[])
  ];
  return <View ref={cardRef} collapsable={false} style={{width:300,borderRadius:28,overflow:'hidden',alignSelf:'center'}}>
    <Svg style={{position:'absolute',left:0,top:0}} width="100%" height="100%">
      <Defs><LinearGradient id="recapBg" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#7C3AED"/><Stop offset="0.6" stopColor="#6D28D9"/><Stop offset="1" stopColor="#4C1D95"/>
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#recapBg)"/>
    </Svg>
    <View style={{padding:20,gap:14}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
        <Text style={{color:'#E9D5FF',fontWeight:'900',fontSize:13,letterSpacing:1}}>DERSPDF ÖZET</Text>
        <Text style={{color:'#FFFFFF',fontWeight:'800',fontSize:13}}>{range.label}</Text>
      </View>
      <View style={{alignItems:'center',gap:4}}>
        <Mascot size={78} mood="cheer" animate={false}/>
        <Text style={{color:'#E9D5FF',fontWeight:'800',fontSize:14}}>Bu dönem toplam</Text>
        <Text style={{color:'#FFFFFF',fontWeight:'900',fontSize:36,fontVariant:['tabular-nums']}}>{formatDur(cur.totalMs)}</Text>
        <Text style={{color:'#E9D5FF',fontWeight:'700',fontSize:13}}>çalıştın</Text>
        {delta!==null&&<View style={{marginTop:4,paddingHorizontal:12,paddingVertical:5,borderRadius:14,backgroundColor:delta>=0?'#58CC02':'#FF9600'}}>
          <Text style={{color:'#FFFFFF',fontWeight:'900',fontSize:12}}>{delta>=0?'▲':'▼'} %{Math.abs(delta)} {range.vs}</Text>
        </View>}
      </View>
      <View style={{gap:8}}>
        {rows.map(([k,v])=><View key={k} style={{padding:10,borderRadius:16,backgroundColor:'rgba(255,255,255,0.14)'}}>
          <Text style={{color:'#DDD0F5',fontWeight:'700',fontSize:11}}>{k}</Text>
          <Text numberOfLines={1} style={{color:'#FFFFFF',fontWeight:'900',fontSize:16}}>{v}</Text>
        </View>)}
      </View>
      <Text style={{color:'#C4B5FD',fontWeight:'700',fontSize:11,textAlign:'center'}}>DersPDF ile çalıştım</Text>
    </View>
  </View>;
}

export function RecapPanel({plus,onNeedPlus}){
  const {c:tc,s:ts}=useTheme();
  const [kind,setKind]=useState('week');
  const [busy,setBusy]=useState(false);
  const data=useRecap(kind);
  const cardRef=useRef(null);
  const {cur}=data;
  const empty=cur.totalMs<=0;

  async function share(){
    if(busy)return;
    setBusy(true);
    try{
      if(!(await Sharing.isAvailableAsync())){Alert.alert('Paylaşım yok','Bu cihazda paylaşım açılamıyor.');return;}
      const uri=await captureRef(cardRef,{format:'png',quality:1,result:'tmpfile'});
      await Sharing.shareAsync(uri,{mimeType:'image/png',dialogTitle:'DersPDF özetini paylaş'});
      releaseCapture(uri);
    }catch(e){
      Alert.alert('Paylaşılamadı','Kart hazırlanırken bir sorun oldu. Tekrar dene.');
    }finally{setBusy(false);}
  }

  return <View style={{gap:14}}>
    <View style={ts.row}>
      {[['week','Hafta'],['month','Ay'],['year','Yıl']].map(([k,l])=>
        <Button key={k} title={l} selected={kind===k} onPress={()=>{haptic.pick();setKind(k);}}/>)}
    </View>
    <EntryMotion motionKey={kind} style={{gap:14}}>
    {empty?<View style={{alignItems:'center',gap:8,paddingVertical:20}}>
      <Mascot size={64} mood="calm"/>
      <Text style={[ts.field,{textAlign:'center'}]}>Bu dönemde çalışma kaydı yok</Text>
      <Text style={[ts.meta,{textAlign:'center'}]}>Sayacı çalıştırarak PDF’lerinde zaman geçirdikçe özetin burada oluşur.</Text>
    </View>:plus?<>
      <RecapCard data={data} cardRef={cardRef}/>
      <Button title={busy?'Hazırlanıyor…':'Kartı paylaş'} icon={Share2} primary disabled={busy} onPress={share}/>
    </>:<>
      <View style={[ts.card,{gap:10}]}>
        <Text style={ts.title}>{formatDur(cur.totalMs)}</Text>
        <Text style={ts.meta}>{data.range.label} · {cur.activeDays} aktif gün</Text>
        {data.delta!==null&&<Text style={ts.bodyText}>{data.delta>=0?'▲':'▼'} %{Math.abs(data.delta)} {data.range.vs}</Text>}
        {cur.topSubject&&<Text style={ts.bodyText}>En çok çalıştığın ders: {cur.topSubject.name}</Text>}
        <Text style={ts.bodyText}>En verimli saatin: {hourLabel(cur.bestHour)}</Text>
        <Text style={ts.bodyText}>Çözdüğün Takıldım sorusu: {cur.solved}</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={onNeedPlus} style={[ts.card,{flexDirection:'row',alignItems:'center',gap:10}]}>
        <Lock size={18} color={tc.plum}/>
        <View style={{flex:1}}><Text style={ts.field}>Paylaşılabilir özet kartı</Text><Text style={ts.meta}>Duri’li güzel kartı arkadaşlarınla paylaşmak için DersPDF Plus.</Text></View>
      </Pressable>
    </>}
    </EntryMotion>
  </View>;
}
