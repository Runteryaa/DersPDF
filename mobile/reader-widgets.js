import React,{useEffect,useRef,useState} from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg,{Defs,LinearGradient,Rect,Stop} from 'react-native-svg';
import { Button, DURI_NAME, LiquidGlass, Mascot } from './ui';

export function DuriSpeech({line,mood='cheer',subtitle,children}){
  const [visible,setVisible]=useState(false);
  const [spoken,setSpoken]=useState('');
  const [shownMood,setShownMood]=useState(mood);
  const entry=useRef(new Animated.Value(0)).current;
  const voice=useRef(new Animated.Value(0)).current;

  useEffect(()=>{
    let active=true, typing, animation, wobble;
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
        let count=0;
        wobble=Animated.loop(Animated.sequence([-1,1,0].map(value=>Animated.timing(voice,{
          toValue:value,duration:58,useNativeDriver:true,isInteraction:false,
        }))));
        wobble.start();
        typing=setInterval(()=>{
          count+=Math.max(1,Math.ceil(chars.length/38));
          setSpoken(chars.slice(0,count).join(''));
          if(count>=chars.length){clearInterval(typing);wobble.stop();voice.setValue(0);}
        },24);
      });
    }
    return ()=>{active=false;clearInterval(typing);animation?.stop();wobble?.stop();voice.setValue(0);};
  },[line,mood,entry,voice]);

  if(!visible)return null;
  return <Animated.View pointerEvents={line&&children?'auto':'none'} style={{width:'100%',maxWidth:560,opacity:entry,
    transform:[{translateY:entry.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}}>
    <LiquidGlass style={styles.speech}>
      <Animated.View style={{transform:[{rotate:voice.interpolate({inputRange:[-1,1],outputRange:['-3deg','3deg']})}]}}>
        <Mascot size={42} mood={shownMood} animate={false}/>
      </Animated.View>
      <View style={{flex:1,minWidth:0}}>
        <Text style={styles.speaker}>{DURI_NAME}</Text>
        <View>
          <Text style={[styles.dialogue,{opacity:0}]} accessible={false} importantForAccessibility="no">{line||spoken}</Text>
          <Text accessibilityLabel={line||spoken} style={[styles.dialogue,StyleSheet.absoluteFill]}>{spoken}</Text>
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

export function VisualColorPicker({onSave}){
  const [hue,setHue]=useState(265);
  const [point,setPoint]=useState({s:0.75,v:0.84});
  const surface=useRef({width:1,height:1});
  const selected=colorAt(hue,point.s,point.v);
  function pick(event){
    const {locationX,locationY}=event.nativeEvent;
    const {width,height}=surface.current;
    const clamp=value=>Math.max(0,Math.min(1,value));
    setPoint({s:clamp(locationX/width),v:1-clamp(locationY/height)});
  }
  return <View style={{gap:8}}>
    <View style={styles.dots}>
      {[0,30,56,105,156,188,218,250,285,320].map(value=><Pressable key={value}
        accessibilityRole="button" accessibilityLabel={`Renk tonu ${value}`} accessibilityState={{selected:value===hue}}
        onPress={()=>setHue(value)} style={[styles.hue,{backgroundColor:colorAt(value,0.85,0.98)},value===hue&&{borderColor:'#FFF'}]}/>)}
    </View>
    <View style={styles.swatchSurface} onLayout={({nativeEvent})=>{surface.current=nativeEvent.layout;}}
      onStartShouldSetResponder={()=>true} onMoveShouldSetResponder={()=>true}
      onResponderTerminationRequest={()=>false} onResponderGrant={pick} onResponderMove={pick}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="tint" x1="0%" x2="100%" y1="0%" y2="0%"><Stop offset="0" stopColor="#fff"/><Stop offset="1" stopColor={colorAt(hue,1,1)}/></LinearGradient>
            <LinearGradient id="shade" x1="0%" x2="0%" y1="0%" y2="100%"><Stop offset="0" stopColor="#000" stopOpacity="0"/><Stop offset="1" stopColor="#000"/></LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#tint)"/>
          <Rect width="100%" height="100%" fill="url(#shade)"/>
        </Svg>
        <View style={[styles.cursor,{left:`${point.s*100}%`,top:`${(1-point.v)*100}%`,backgroundColor:selected}]}/>
      </View>
    </View>
    <Button title="Rengi kaydet" onPress={()=>onSave(selected)}/>
  </View>;
}

const styles=StyleSheet.create({
  speech:{borderRadius:16,padding:11,flexDirection:'row',alignItems:'flex-start',gap:9},
  speaker:{color:'#DFCBEA',fontSize:12,fontWeight:'700'},
  dialogue:{color:'#FAF5FF',fontSize:15,lineHeight:20,fontWeight:'700'},
  loader:{alignItems:'center',gap:10},
  dots:{flexDirection:'row',justifyContent:'center',flexWrap:'wrap',gap:5},
  hue:{width:22,height:22,borderRadius:11,borderWidth:2,borderColor:'transparent'},
  swatchSurface:{height:104,overflow:'hidden',borderRadius:10},
  cursor:{position:'absolute',width:14,height:14,borderRadius:7,marginLeft:-7,marginTop:-7,borderWidth:2,borderColor:'#FFF'},
});
