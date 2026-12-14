import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import { PanResponder, Pressable, Text, View } from 'react-native';
import Svg,{Line,Path} from 'react-native-svg';
import { Eraser, GripVertical as Grip, Maximize2, PenLine, Trash2, Undo2, X } from 'lucide-react-native';
import { getScratch, saveScratch } from './store';
import { haptic } from './ui';

const COLORS=['#26202E','#2563EB','#DC2626','#16A34A'];
const PEN_PX=2.6;
const ERASE_PX=16;
const RULE_GAP=30;

// Noktalar genişliğe göre normalleştirilir (x,y birimi = panel genişliği):
// panel döndürülünce ya da boyutu değişince çizim yerinde kalır.
function toPath(p,width){
  if(!p||p.length<2)return '';
  let d=`M${(p[0]*width).toFixed(1)} ${(p[1]*width).toFixed(1)}`;
  if(p.length===2)return d+` L${(p[0]*width+0.1).toFixed(1)} ${(p[1]*width).toFixed(1)}`;
  for(let i=2;i<p.length;i+=2)d+=` L${(p[i]*width).toFixed(1)} ${(p[i+1]*width).toFixed(1)}`;
  return d;
}

const StrokePath=React.memo(function StrokePath({stroke,width}){
  return <Path d={toPath(stroke.p,width)} stroke={stroke.c} strokeWidth={Math.max(1,stroke.w*width)} strokeLinecap="round" strokeLinejoin="round" fill="none"/>;
},(a,b)=>a.stroke===b.stroke&&a.width===b.width);

function ToolButton({icon:Icon,label,on,onPress,disabled,danger}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:!!on,disabled:!!disabled}} disabled={disabled} onPress={onPress} hitSlop={4}
    style={({pressed})=>[{width:36,height:36,borderRadius:12,alignItems:'center',justifyContent:'center',
      backgroundColor:on?'#58CC02':'#F1EBF8',borderBottomWidth:3,borderBottomColor:on?'#58A700':'#D9CCE8',opacity:disabled?0.35:1},pressed&&{transform:[{translateY:2}],borderBottomWidth:1}]}>
    <Icon size={18} color={on?'#FFFFFF':danger?'#DC2626':'#6D28D9'}/>
  </Pressable>;
}

// Plus: kitabın sayfasına bağlı karalama alanı. Çözerken kenarda deneme-yanılma yapılır;
// PDF'e çizim eklenmez, otomatik kaydedilir ve aynı sayfaya dönünce geri gelir.
export function Scratchpad({bookId,page,cardSize,onResize,onClose,dragHandlers}){
  const [strokes,setStrokes]=useState([]);
  const [live,setLive]=useState(null);
  const [tool,setTool]=useState('pen');
  const [color,setColor]=useState(COLORS[0]);
  const [size,setSize]=useState({w:0,h:0});

  const strokesRef=useRef([]);
  const history=useRef([]);
  const eraseRecorded=useRef(false);
  const dirty=useRef(false);
  const saveTimer=useRef(null);
  const pageRef=useRef(page);
  const liveRef=useRef(null);
  const frame=useRef(0);
  const toolRef=useRef(tool),colorRef=useRef(color),widthRef=useRef(0);
  toolRef.current=tool;colorRef.current=color;widthRef.current=size.w;
  pageRef.current=page;

  const commit=useCallback((next,{record=true}={})=>{
    if(record){history.current.push(strokesRef.current);if(history.current.length>30)history.current.shift();}
    strokesRef.current=next;
    setStrokes(next);
    dirty.current=true;
  },[]);

  const flush=useCallback(pg=>{
    clearTimeout(saveTimer.current);
    if(!dirty.current)return;
    dirty.current=false;
    saveScratch(bookId,pg,{v:1,strokes:strokesRef.current});
  },[bookId]);
  const saveSoon=useCallback(()=>{
    clearTimeout(saveTimer.current);
    saveTimer.current=setTimeout(()=>flush(pageRef.current),700);
  },[flush]);

  // Sayfa değişince eskisini kaydet, yenisini yükle.
  useEffect(()=>{
    const pg=page;
    const data=getScratch(bookId,pg);
    const next=Array.isArray(data?.strokes)?data.strokes:[];
    strokesRef.current=next;history.current=[];dirty.current=false;
    setStrokes(next);setLive(null);liveRef.current=null;
    return ()=>flush(pg);
  },[bookId,page]);

  const eraseAt=useCallback((x,y)=>{
    const w=widthRef.current||1;
    const r=ERASE_PX/w,nx=x/w,ny=y/w;
    const kept=strokesRef.current.filter(s=>{
      for(let i=0;i<s.p.length;i+=2){
        const dx=s.p[i]-nx,dy=s.p[i+1]-ny;
        if(dx*dx+dy*dy<=r*r)return false;
      }
      return true;
    });
    if(kept.length!==strokesRef.current.length){
      commit(kept,{record:!eraseRecorded.current});
      eraseRecorded.current=true;
    }
  },[commit]);
  const pan=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onMoveShouldSetPanResponder:()=>true,
    onPanResponderTerminationRequest:()=>false,
    onPanResponderGrant:e=>{
      const {locationX:x,locationY:y}=e.nativeEvent,w=widthRef.current||1;
      if(toolRef.current==='eraser'){eraseRecorded.current=false;eraseAt(x,y);return;}
      liveRef.current={c:colorRef.current,w:PEN_PX/w,p:[x/w,y/w]};
      setLive({...liveRef.current});
    },
    onPanResponderMove:e=>{
      const {locationX:x,locationY:y}=e.nativeEvent,w=widthRef.current||1;
      if(toolRef.current==='eraser'){eraseAt(x,y);return;}
      const s=liveRef.current;if(!s)return;
      const n=s.p.length;
      const dx=x/w-s.p[n-2],dy=y/w-s.p[n-1];
      if(dx*dx+dy*dy<0.0000025)return;
      s.p.push(x/w,y/w);
      if(!frame.current)frame.current=requestAnimationFrame(()=>{frame.current=0;if(liveRef.current)setLive({...liveRef.current,p:liveRef.current.p.slice()});});
    },
    onPanResponderRelease:()=>finish(),
    onPanResponderTerminate:()=>finish()
  }),[eraseAt]);

  // Sağ alt köşeden tutup büyüt/küçült. Kâğıt boyutu kalıcı değil; sayfa çizimleri genişliğe göre ölçeklenir.
  const resizeStart=useRef(null);
  const cardRef=useRef(cardSize);cardRef.current=cardSize;
  const resizer=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onPanResponderTerminationRequest:()=>false,
    onPanResponderGrant:()=>{resizeStart.current={...cardRef.current};},
    onPanResponderMove:(_e,{dx,dy})=>{
      const st=resizeStart.current;
      if(st&&onResize)onResize({w:Math.max(220,Math.min(520,st.w+dx)),h:Math.max(180,Math.min(640,st.h+dy))});
    },
    onPanResponderRelease:()=>{resizeStart.current=null;},
    onPanResponderTerminate:()=>{resizeStart.current=null;},
  }),[onResize]);

  function finish(){
    const s=liveRef.current;
    liveRef.current=null;
    if(frame.current){cancelAnimationFrame(frame.current);frame.current=0;}
    setLive(null);
    if(s&&s.p.length>=2)commit([...strokesRef.current,{c:s.c,w:s.w,p:s.p.map(v=>Math.round(v*10000)/10000)}]);
    saveSoon();
  }

  function undo(){
    const prev=history.current.pop();
    if(!prev)return;
    haptic.tap();
    strokesRef.current=prev;setStrokes(prev);dirty.current=true;saveSoon();
  }
  function clearAll(){
    if(!strokesRef.current.length)return;
    haptic.tap();
    commit([]);saveSoon();
  }

  const width=size.w;
  const rules=useMemo(()=>{
    const out=[];
    for(let y=RULE_GAP;y<size.h;y+=RULE_GAP)out.push(y);
    return out;
  },[size.h]);

  return <View style={{flex:1,gap:8}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:6}}>
      {dragHandlers&&<View {...dragHandlers} accessibilityLabel="Karalamayı taşı" style={{width:30,height:36,alignItems:'center',justifyContent:'center'}}>
        <Grip size={18} color="#9C8BAE"/>
      </View>}
      <Text numberOfLines={1} style={{flex:1,minWidth:0,color:'#291D35',fontWeight:'900',fontSize:14}}>Sayfa {page}</Text>
      <ToolButton icon={PenLine} label="Kalem" on={tool==='pen'} onPress={()=>setTool('pen')}/>
      <ToolButton icon={Eraser} label="Silgi" on={tool==='eraser'} onPress={()=>setTool('eraser')}/>
      <ToolButton icon={Undo2} label="Geri al" onPress={undo}/>
      <ToolButton icon={Trash2} label="Hepsini sil" danger disabled={!strokes.length} onPress={clearAll}/>
      <ToolButton icon={X} label="Karalamayı kapat" onPress={()=>{flush(pageRef.current);onClose();}}/>
    </View>
    {tool==='pen'&&<View style={{flexDirection:'row',gap:10,alignItems:'center'}}>
      {COLORS.map(c=><Pressable key={c} accessibilityRole="button" accessibilityLabel={`Renk ${c}`} accessibilityState={{selected:c===color}} hitSlop={6} onPress={()=>setColor(c)}
        style={{width:24,height:24,borderRadius:12,backgroundColor:c,borderWidth:c===color?3:1.5,borderColor:c===color?'#58CC02':'#FFFFFF'}}/>)}
    </View>}
    <View {...pan.panHandlers} onLayout={e=>setSize({w:e.nativeEvent.layout.width,h:e.nativeEvent.layout.height})}
      style={{flex:1,borderRadius:16,backgroundColor:'#FFFDF7',borderWidth:1.5,borderColor:'#E4D9F0',overflow:'hidden'}}>
      {width>0&&<Svg width="100%" height="100%" pointerEvents="none">
        {rules.map(y=><Line key={y} x1="0" y1={y} x2={width} y2={y} stroke="#EADFF5" strokeWidth="1"/>)}
        {strokes.map((s,i)=><StrokePath key={i} stroke={s} width={width}/>)}
        {live&&<StrokePath stroke={live} width={width}/>}
      </Svg>}
      {!strokes.length&&!live&&<View pointerEvents="none" style={{position:'absolute',inset:0,alignItems:'center',justifyContent:'center'}}>
        <Text style={{color:'#B7A6CB',fontWeight:'800',fontSize:13}}>Buraya karala · PDF'e işlemez</Text>
      </View>}
    </View>
    <View {...resizer.panHandlers} accessibilityRole="adjustable" accessibilityLabel="Karalama alanının boyutunu değiştir" hitSlop={10}
      style={{position:'absolute',right:-6,bottom:-6,width:30,height:30,alignItems:'center',justifyContent:'center'}}>
      <Maximize2 size={15} color="#9C8BAE"/>
    </View>
  </View>;
}
