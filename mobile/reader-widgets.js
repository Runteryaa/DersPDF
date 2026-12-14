import React,{useEffect,useRef,useState} from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import Svg,{Circle,Defs,Line,LinearGradient,Path,Rect,Stop} from 'react-native-svg';
import { Button, DURI_NAME, EggText, LiquidGlass, Mascot, haptic, useScrollLock } from './ui';
import { isEasterEgg } from './duri-dialogue';

export function DuriSpeech({line,mood='cheer',subtitle,children,onDismiss}){
  const [visible,setVisible]=useState(false);
  const [spoken,setSpoken]=useState('');
  const [shownMood,setShownMood]=useState(mood);
  const entry=useRef(new Animated.Value(0)).current;
  const mouthOpening=useRef(new Animated.Value(0)).current;

  useEffect(()=>{
    let active=true, typing, animation, mouth;
    const motion={useNativeDriver:true,isInteraction:false};
    if(!line){
      animation=Animated.timing(entry,{toValue:0,duration:240,useNativeDriver:true,isInteraction:false});
      animation.start(({finished})=>{if(finished&&active)setVisible(false);});
    }else{
      setVisible(true);
      setShownMood(mood);
      setSpoken('');
      animation=Animated.timing(entry,{toValue:1,duration:230,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});
      animation.start();
      AccessibilityInfo.isReduceMotionEnabled().catch(()=>false).then(reduced=>{
        if(!active)return;
        if(reduced){setSpoken(line);return;}
        const chars=Array.from(line);
        const lettersPerTick=Math.max(1,Math.ceil(chars.length/38));
        let count=0,tick=0;
        typing=setInterval(()=>{
          const chunk=chars.slice(count,count+lettersPerTick).join('');
          count+=lettersPerTick;
          setSpoken(chars.slice(0,count).join(''));
          if(count>=chars.length){
            clearInterval(typing);
            mouth?.stop();
            mouth=Animated.timing(mouthOpening,{toValue:0,duration:65,...motion});
            mouth.start();
          }else if(tick%5===0&&/[a-zçğıöşü0-9]/i.test(chunk)){
            mouth?.stop();
            mouth=Animated.sequence([
              Animated.timing(mouthOpening,{toValue:/[aeıioöuü]/i.test(chunk)?1:0.67,duration:37,...motion}),
              Animated.timing(mouthOpening,{toValue:0,duration:79,...motion}),
            ]);
            mouth.start();
          }
          tick++;
        },24);
      });
    }
    return ()=>{active=false;clearInterval(typing);animation?.stop();mouth?.stop();mouthOpening.setValue(0);};
  },[line,mood,entry,mouthOpening]);

  if(!visible)return null;
  return <Animated.View pointerEvents={line&&children?'auto':'none'} style={{width:'100%',maxWidth:560,opacity:entry,
    transform:[{translateY:entry.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}}>
    <LiquidGlass style={styles.speech}>
      {onDismiss&&<Pressable accessibilityRole="button" accessibilityLabel="Balonu kapat" onPress={onDismiss} hitSlop={10} style={styles.dismiss}>
        <X size={14} color="#C8AED9"/>
      </Pressable>}
      <Mascot size={42} mood={shownMood} animate={false} mouthOpening={mouthOpening}/>
      <View style={{flex:1,minWidth:0}}>
        <Text style={styles.speaker}>{DURI_NAME}</Text>
        <View>
          {isEasterEgg(line)?<EggText text={line} size={20}/>:<>
          <Text style={[styles.dialogue,{opacity:0}]} accessible={false} importantForAccessibility="no">{line||spoken}</Text>
          <Text accessibilityLabel={line||spoken} style={[styles.dialogue,StyleSheet.absoluteFill]}>{spoken}</Text></>}
        </View>
        {!!subtitle&&<Text style={styles.speaker}>{subtitle}</Text>}
        {children}
      </View>
    </LiquidGlass>
  </Animated.View>;
}

export function DuriLoading(){
  const dots=useRef([0,1,2].map(()=>new Animated.Value(0))).current;
  useEffect(()=>{
    const loops=dots.map((dot,index)=>Animated.loop(Animated.sequence([
      Animated.delay(index*130),
      Animated.timing(dot,{toValue:1,duration:245,useNativeDriver:true,isInteraction:false}),
      Animated.timing(dot,{toValue:0,duration:245,useNativeDriver:true,isInteraction:false}),
      Animated.delay((2-index)*130+80),
    ])));
    let active=true;
    AccessibilityInfo.isReduceMotionEnabled().catch(()=>false).then(reduced=>{
      if(active&&!reduced)loops.forEach(loop=>loop.start());
    });
    return ()=>{active=false;loops.forEach(loop=>loop.stop());};
  },[dots]);
  return <View accessible accessibilityLabel="Belge yükleniyor" style={styles.loader}>
    <View style={styles.dots}>{dots.map((dot,index)=><Animated.View key={index} style={{transform:[
      {translateY:dot.interpolate({inputRange:[0,1],outputRange:[0,-9]})},
    ]}}><Mascot size={32} animate={false}/></Animated.View>)}</View>
    <Text style={styles.speaker}>Duri belgeyi açıyor</Text>
  </View>;
}

function colorAt(h,s,v){
  const channel=n=>{
    const k=(n+h/60)%6;
    return Math.round(v*(1-s*Math.max(0,Math.min(k,4-k,1)))*255).toString(16).padStart(2,'0');
  };
  return '#'+channel(5)+channel(3)+channel(1);
}

function colorPoint(hex){
  if(!/^#[0-9a-f]{6}$/i.test(hex||''))return {h:265,s:0.75,v:0.84};
  const [r,g,b]=[1,3,5].map(index=>parseInt(hex.slice(index,index+2),16)/255);
  const max=Math.max(r,g,b),range=max-Math.min(r,g,b);
  const h=!range?0:max===r?(g-b)/range:max===g?2+(b-r)/range:4+(r-g)/range;
  return {h:(60*h+360)%360,s:max?range/max:0,v:max};
}

const ColorField=React.memo(function ColorField({hue}){
  return <Svg width="100%" height="100%">
    <Defs>
      <LinearGradient id="tint" x1="0%" x2="100%" y1="0%" y2="0%"><Stop offset="0" stopColor="#fff"/><Stop offset="1" stopColor={colorAt(hue,1,1)}/></LinearGradient>
      <LinearGradient id="shade" x1="0%" x2="0%" y1="0%" y2="100%"><Stop offset="0" stopColor="#000" stopOpacity="0"/><Stop offset="1" stopColor="#000"/></LinearGradient>
    </Defs>
    <Rect width="100%" height="100%" fill="url(#tint)"/>
    <Rect width="100%" height="100%" fill="url(#shade)"/>
  </Svg>;
});

export const VisualColorPicker=React.memo(function VisualColorPicker({onSave,onChange,initialColor,saveLabel='Rengi kaydet'}){
  const {lock,unlock}=useScrollLock();
  const [initial]=useState(()=>colorPoint(initialColor));
  const [hue,setHue]=useState(initial.h);
  const [point,setPoint]=useState(initial);
  const surface=useRef({width:0,height:0});
  const draftPoint=useRef(null);
  const [cursor]=useState(()=>new Animated.ValueXY());
  const selected=colorAt(hue,point.s,point.v);
  function positionCursor({s,v}){
    const {width,height}=surface.current;
    cursor.setValue({x:width*s,y:height*(1-v)});
  }

  function moveCursor(event){
    const {locationX,locationY}=event.nativeEvent;
    const {width,height}=surface.current;
    const clamp=value=>Math.max(0,Math.min(1,value));
    if(!width||!height||!Number.isFinite(locationX)||!Number.isFinite(locationY))return;
    const next={s:clamp(locationX/width),v:1-clamp(locationY/height)};
    draftPoint.current=next;
    positionCursor(next);
  }

  function commitColor(event){
    unlock();
    moveCursor(event);
    const next=draftPoint.current;
    draftPoint.current=null;
    if(!next)return;
    setPoint(next);
    onChange?.(colorAt(hue,next.s,next.v));
  }

  const stripW=useRef(0);
  const hueRef=useRef(hue);hueRef.current=hue;
  function hueFrom(event){
    const w=stripW.current;
    const x=event.nativeEvent.locationX;
    if(!w||!Number.isFinite(x))return hueRef.current;
    return Math.max(0,Math.min(359.9,x/w*360));
  }
  function moveHue(event){setHue(hueFrom(event));}
  function releaseHue(event){
    unlock();
    const next=hueFrom(event);
    setHue(next);
    onChange?.(colorAt(next,point.s,point.v));
  }

  return <View style={{gap:8}}>
    <View style={styles.hueStrip} onLayout={({nativeEvent})=>{stripW.current=nativeEvent.layout.width;}}
      accessibilityRole="adjustable" accessibilityLabel="Renk tonu"
      onStartShouldSetResponder={()=>true} onMoveShouldSetResponder={()=>true}
      onResponderTerminationRequest={()=>false} onResponderGrant={e=>{lock();moveHue(e);}} onResponderMove={moveHue}
      onResponderRelease={releaseHue} onResponderTerminate={unlock}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs><LinearGradient id="rainbow" x1="0%" x2="100%" y1="0%" y2="0%">
            {[0,60,120,180,240,300,360].map(h=><Stop key={h} offset={h/360} stopColor={colorAt(h%360,1,1)}/>)}
          </LinearGradient></Defs>
          <Rect width="100%" height="100%" fill="url(#rainbow)"/>
        </Svg>
        <View style={[styles.hueThumb,{left:`${hue/360*100}%`,backgroundColor:colorAt(hue,1,1)}]}/>
      </View>
    </View>
    <View style={styles.swatchSurface} onLayout={({nativeEvent})=>{
      surface.current=nativeEvent.layout;
      positionCursor(draftPoint.current||point);
    }}
      onStartShouldSetResponder={()=>true} onMoveShouldSetResponder={()=>true}
      onResponderTerminationRequest={()=>false} onResponderGrant={e=>{lock();moveCursor(e);}} onResponderMove={moveCursor}
      onResponderRelease={commitColor} onResponderTerminate={()=>{unlock();draftPoint.current=null;positionCursor(point);}}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <ColorField hue={hue}/>
        <Animated.View style={[styles.cursor,{left:0,top:0,transform:cursor.getTranslateTransform(),backgroundColor:selected}]}/>
      </View>
    </View>
    <View style={styles.hexRow}>
      <View style={[styles.hexChip,{backgroundColor:selected}]}/>
      <Text style={styles.hexText}>{selected.toUpperCase()}</Text>
      <Text style={styles.hexRgb}>{[1,3,5].map(i=>parseInt(selected.slice(i,i+2),16)).join(' · ')}</Text>
    </View>
    {onSave&&<Button title={saveLabel} onPress={()=>onSave(selected)}/>}
  </View>;
});

export function InkPreviewCard({mode='stroke',color='#ac315d',fill='transparent',thickness=2.8,opacity=1,styleId='solid',eraserSize=20}){
  const dash=styleId==='dashed'?'8 6':styleId==='dotted'?'2 5':undefined;
  const strokeCap=styleId==='dotted'?'round':'round';
  const clampedWidth=mode==='stroke'?Math.max(0.8,Math.min(26,Number(thickness)||2)):Math.max(0.8,Math.min(10,Number(thickness)||2));
  const darkCheck=/^#?(fff|f8fafc|f3eefa|fef08a)/i.test(color||'');

  return <View accessible accessibilityLabel="Canlı araç önizlemesi" style={[styles.previewBox,darkCheck&&{backgroundColor:'#322645'}]}>
    <Svg width="100%" height={56} viewBox="0 0 260 56">
      <Line x1="0" y1="28" x2="260" y2="28" stroke={darkCheck?'rgba(255,255,255,0.12)':'rgba(107,33,168,0.12)'} strokeWidth="1" strokeDasharray="4 4"/>
      {mode==='eraser'?<>
        <Path d="M 24 38 C 78 12, 134 44, 236 18" fill="none" stroke="#6B21A8" strokeWidth="4" strokeLinecap="round" strokeOpacity="0.45"/>
        <Circle cx="130" cy="28" r={Math.max(4,Math.min(22,(Number(eraserSize)||20)*0.48))}
          fill="rgba(255,255,255,0.92)" stroke="#6B21A8" strokeWidth="2" strokeDasharray="4 3"/>
      </>:mode==='shape'?<>
        <Rect x="26" y="11" width="118" height="34" rx="6"
          fill={fill==='transparent'?'none':fill} fillOpacity={fill==='transparent'?0:opacity}
          stroke={color==='transparent'?'none':color} strokeOpacity={opacity}
          strokeWidth={clampedWidth} strokeDasharray={dash}/>
        <Line x1="168" y1="42" x2="234" y2="14"
          stroke={color==='transparent'?'#6B21A8':color} strokeOpacity={opacity}
          strokeWidth={clampedWidth} strokeDasharray={dash} strokeLinecap={strokeCap}/>
      </>:<>
        <Path d="M 20 38 C 68 8, 122 48, 178 22 S 226 16, 240 24" fill="none"
          stroke={color} strokeOpacity={opacity} strokeWidth={clampedWidth}
          strokeDasharray={dash} strokeLinecap={strokeCap} strokeLinejoin="round"/>
      </>}
    </Svg>
  </View>;
}

export function DragSlider({label,valueText,value,min,max,step=0.1,accent='#FFC59E',onChange,onCommit}){
  const [dragging,setDragging]=useState(false);
  const trackLayout=useRef({width:1});
  const originX=useRef(null);
  const lastVal=useRef(value);

  const range=Math.max(0.0001,max-min);
  const ratio=Math.max(0,Math.min(1,(value-min)/range));
  if(!dragging)lastVal.current=value;

  function snap(r){
    const clamped=Math.max(0,Math.min(1,r));
    const raw=min+clamped*range;
    const stepped=Math.round((raw-min)/step)*step+min;
    const rounded=Math.max(min,Math.min(max,Math.round(stepped*100)/100));
    if(rounded!==lastVal.current){
      if(rounded===min||rounded===max)haptic.pick();
      lastVal.current=rounded;
      onChange?.(rounded);
    }
  }

  function onGrant(evt){
    const {locationX,pageX}=evt.nativeEvent;
    const w=Math.max(1,trackLayout.current.width);
    originX.current=pageX-locationX;
    setDragging(true);
    haptic.tap();
    snap(locationX/w);
  }

  function onMove(evt){
    const {pageX,locationX}=evt.nativeEvent;
    const w=Math.max(1,trackLayout.current.width);
    const rel=originX.current!==null?(pageX-originX.current):locationX;
    snap(rel/w);
  }

  function onEnd(){
    setDragging(false);
    originX.current=null;
    onCommit?.(lastVal.current);
  }

  return <View style={styles.sliderWrap} accessibilityRole="adjustable" accessibilityLabel={label}
    accessibilityValue={{min,max,now:value,text:valueText}}>
    <View style={styles.sliderHead}>
      <Text style={styles.sliderLabel}>{label}</Text>
      <View style={[styles.sliderBadge,dragging&&{borderColor:accent}]}>
        <Text style={[styles.sliderVal,dragging&&{color:accent}]}>{valueText}</Text>
      </View>
    </View>
    <View style={styles.sliderTouch}
      onLayout={({nativeEvent})=>{trackLayout.current=nativeEvent.layout;}}
      onStartShouldSetResponder={()=>true}
      onMoveShouldSetResponder={()=>true}
      onResponderTerminationRequest={()=>false}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onEnd}
      onResponderTerminate={onEnd}>
      <View pointerEvents="none" style={styles.sliderTrack}>
        <View style={[styles.sliderFill,{width:`${ratio*100}%`,backgroundColor:accent}]}/>
      </View>
      <View pointerEvents="none" style={[styles.sliderThumbWrap,{left:`${ratio*100}%`}]}>
        <View style={[styles.sliderThumb,{borderColor:accent},dragging&&styles.sliderThumbActive]}/>
      </View>
    </View>
  </View>;
}

const styles=StyleSheet.create({
  speech:{borderRadius:16,padding:11,flexDirection:'row',alignItems:'flex-start',gap:9},
  dismiss:{position:'absolute',top:6,right:6,zIndex:2,width:26,height:26,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.08)'},
  speaker:{color:'#DFCBEA',fontSize:12,fontWeight:'700'},
  dialogue:{color:'#FAF5FF',fontSize:15,lineHeight:20,fontWeight:'700'},
  loader:{alignItems:'center',gap:10},
  dots:{flexDirection:'row',justifyContent:'center',flexWrap:'wrap',gap:5},
  hue:{width:22,height:22,borderRadius:11,borderWidth:2,borderColor:'transparent'},
  hueStrip:{height:26,borderRadius:13,overflow:'hidden'},
  hueThumb:{position:'absolute',top:2,width:22,height:22,borderRadius:11,marginLeft:-11,borderWidth:3,borderColor:'#FFF'},
  hexRow:{flexDirection:'row',alignItems:'center',gap:8},
  hexChip:{width:22,height:22,borderRadius:11,borderWidth:2,borderColor:'rgba(128,128,128,0.5)'},
  hexText:{fontWeight:'800',fontSize:13,color:'#6B21A8'},
  hexRgb:{marginLeft:'auto',fontSize:12,fontWeight:'600',color:'#8A8296'},
  swatchSurface:{height:150,overflow:'hidden',borderRadius:10},
  cursor:{position:'absolute',width:14,height:14,borderRadius:7,marginLeft:-7,marginTop:-7,borderWidth:2,borderColor:'#FFF'},
  previewBox:{height:56,borderRadius:14,backgroundColor:'#FAF7F2',borderWidth:1,borderColor:'rgba(255,255,255,0.22)',overflow:'hidden',justifyContent:'center'},
  sliderWrap:{gap:4},
  sliderHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  sliderLabel:{color:'#D8C7E6',fontSize:11,fontWeight:'700'},
  sliderBadge:{paddingHorizontal:8,paddingVertical:2,borderRadius:9,backgroundColor:'rgba(255,255,255,0.10)',borderWidth:1,borderColor:'rgba(255,255,255,0.16)'},
  sliderVal:{color:'#FAF5FF',fontSize:11,fontWeight:'800',fontVariant:['tabular-nums']},
  sliderTouch:{height:36,justifyContent:'center',position:'relative'},
  sliderTrack:{height:8,borderRadius:4,backgroundColor:'rgba(255,255,255,0.16)',overflow:'hidden'},
  sliderFill:{height:8,borderRadius:4},
  sliderThumbWrap:{position:'absolute',marginLeft:-11,width:22,height:22,alignItems:'center',justifyContent:'center'},
  sliderThumb:{width:22,height:22,borderRadius:11,backgroundColor:'#FAF5FF',borderWidth:3,boxShadow:'0 2px 6px rgba(0,0,0,0.45)'},
  sliderThumbActive:{transform:[{scale:1.16}]}
});
