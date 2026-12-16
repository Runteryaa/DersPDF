import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Pressable, StyleSheet, View } from 'react-native';
import { BookOpen, Sparkle } from 'lucide-react-native';
import { PlusDuri } from './duri-plus-mascot';

const TOUR_MS=2700;
const WARP_FRAMES=[
  // Milliseconds, stop, opacity, scale, vertical offset (relative to the stop).
  [0,'home',0,0.35,24],
  [130,'home',0,0.35,24],
  [345,'home',1,1.05,-8],
  [470,'home',1,1,0],
  [605,'home',1,1,0],
  [750,'home',0,0.42,-14],
  [751,'paid',0,0.62,8],
  [930,'paid',1,1.1,-4],
  [1030,'paid',1,1,0],
  [1230,'paid',1,1,0],
  [1370,'paid',0,0.55,-10],
  [1371,'rewards',0,0.62,8],
  [1545,'rewards',1,1.1,-4],
  [1640,'rewards',1,1,0],
  [1850,'rewards',1,1,0],
  [2000,'rewards',0,0.55,-10],
  [2001,'home',0,0.48,12],
  [2220,'home',1,1.06,-9],
  [2370,'home',1,0.99,3],
  [2550,'home',1,1,0],
  [TOUR_MS,'home',1,1,0],
];
const BURSTS=[
  {stop:'home',at:70,color:'#FFDF93'},
  {stop:'home',at:580,color:'#E2BEFF'},
  {stop:'paid',at:745,color:'#FFCB6E'},
  {stop:'paid',at:1220,color:'#FFCF79'},
  {stop:'rewards',at:1365,color:'#92FFF1'},
  {stop:'rewards',at:1840,color:'#A6FFF5'},
  {stop:'home',at:1995,color:'#FFD68B'},
];
const TRAILS=[
  {from:'home',to:'paid',at:690,color:'#FFDF91'},
  {from:'paid',to:'rewards',at:1310,color:'#BDFEF6'},
  {from:'rewards',to:'home',at:1940,color:'#F6CEFF'},
];
const nativeMotion={useNativeDriver:true,isInteraction:false};
const home={x:0,y:0,scale:1};

function interpolate(value,times,values){
  return value.interpolate({inputRange:times.map(t=>t/TOUR_MS),outputRange:values,extrapolate:'clamp'});
}

function Burst({progress,at,x,y,color,size}){
  const opacity=interpolate(progress,[at,at+95,at+310],[0,0.95,0]);
  const spread=interpolate(progress,[at,at+120,at+310],[0.25,0.85,1.28]);
  const center=size/2;
  return <Animated.View style={[styles.burst,{
    left:x-size/2,top:y-size/2,width:size,height:size,opacity,transform:[{scale:spread}],
  }]}>
    <View style={[styles.aura,{backgroundColor:color}]}/>
    <View style={[styles.ring,{borderColor:color}]}/>
    {[[0.12,0.32,14],[0.67,0.15,17],[0.81,0.69,11],[0.27,0.77,9]].map(([left,top,iconSize])=>
      <View key={left} style={{position:'absolute',left:left*size,top:top*size}}>
        <Sparkle size={iconSize} color={color} fill={color} strokeWidth={1.4}/>
      </View>
    )}
    <View style={{position:'absolute',left:center-11,top:center-11}}>
      <Sparkle size={22} color="#FFF8E2" fill="#FFF8E2"/>
    </View>
  </Animated.View>;
}

function Trail({progress,from,to,at,color,centerX,centerY}){
  const dx=to.x-from.x;
  const dy=to.y-from.y;
  const length=Math.hypot(dx,dy);
  const tilt=`${Math.atan2(dy,dx)}rad`;
  const opacity=interpolate(progress,[at,at+65,at+180],[0,0.9,0]);
  const scale=interpolate(progress,[at,at+90,at+180],[0.28,1,0.7]);
  return <View style={[styles.trail,{
    left:centerX+(from.x+to.x-length)/2,top:centerY+(from.y+to.y)/2,width:length,
    transform:[{rotate:tilt}],
  }]}>
    <Animated.View style={[styles.trailLine,{backgroundColor:color,opacity,transform:[{scaleX:scale}]}]}/>
  </View>;
}

export function PlusDuriStage({size,wide,paused,pointing=false,hasRewards,onVisit}){
  const [width,setWidth]=useState(0);
  const [motion,setMotion]=useState(false);
  const [play,setPlay]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [pose,setPose]=useState('home');
  const [blink,setBlink]=useState(false);
  const [foreground,setForeground]=useState(AppState.currentState!=='background');
  const started=useRef(false);
  const progress=useRef(new Animated.Value(1)).current;
  const breath=useRef(new Animated.Value(0)).current;
  const centerX=width/2;
  const moveX=Math.max(0,centerX-size*0.21);
  const stops=useMemo(()=>({
    home,
    paid:{x:-moveX,y:-size*(wide?0.46:0.17),scale:wide?0.56:0.43},
    rewards:{x:moveX,y:-size*(wide?0.43:0.17),scale:wide?0.56:0.43},
  }),[moveX,size,wide]);

  useEffect(()=>{
    let live=true;
    AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{if(live)setMotion(!reduced);}).catch(()=>{});
    const accessibility=AccessibilityInfo.addEventListener('reduceMotionChanged',reduced=>setMotion(!reduced));
    const lifecycle=AppState.addEventListener('change',state=>setForeground(state==='active'));
    return ()=>{live=false;accessibility.remove();lifecycle.remove();};
  },[]);

  const eligible=motion&&foreground&&!paused&&width>0;
  useEffect(()=>{
    if(eligible&&!started.current){
      started.current=true;
      setPlay(1);
    }
  },[eligible]);

  useEffect(()=>{
    if(!play)return;
    if(!eligible){
      progress.setValue(1);
      setPlaying(false);
      setPose('home');
      setPlay(0);
      return;
    }
    setPlaying(true);
    setBlink(false);
    setPose('greet');
    progress.setValue(0);
    const cues=[
      [790,'paid','paid'],
      [1400,'rewards',hasRewards?'rewards':null],
      // Match the resting pose while Duri is still inside the return flash.
      [2000,'home',null],
    ];
    const timers=cues.map(([time,next,visit])=>setTimeout(()=>{
      setPose(next);
      onVisit(visit);
    },time));
    const animation=Animated.timing(progress,{toValue:1,duration:TOUR_MS,easing:Easing.linear,...nativeMotion});
    animation.start(({finished})=>{
      if(!finished)return;
      setPlaying(false);
      setPose('home');
      setPlay(0);
      onVisit(null);
    });
    return ()=>{
      timers.forEach(clearTimeout);
      animation.stop();
      onVisit(null);
    };
  },[eligible,hasRewards,onVisit,play,progress]);

  useEffect(()=>{
    if(!eligible||playing)return;
    let blinkTimer,openTimer;
    function scheduleBlink(delay){
      blinkTimer=setTimeout(()=>{
        setBlink(true);
        openTimer=setTimeout(()=>{
          setBlink(false);
          scheduleBlink(4200);
        },135);
      },delay);
    }
    scheduleBlink(2500);
    return ()=>{clearTimeout(blinkTimer);clearTimeout(openTimer);setBlink(false);};
  },[eligible,playing]);

  useEffect(()=>{
    if(!eligible)return;
    // Keep breathing through the last landing frame so the idle motion has no reset.
    const idle=Animated.loop(Animated.sequence([
      Animated.timing(breath,{toValue:1,duration:1700,easing:Easing.inOut(Easing.sin),...nativeMotion}),
      Animated.timing(breath,{toValue:0,duration:1700,easing:Easing.inOut(Easing.sin),...nativeMotion}),
    ]));
    idle.start();
    return ()=>{idle.stop();breath.setValue(0);};
  },[breath,eligible]);

  const replay=useCallback(()=>setPlay(current=>current||1),[]);
  const transforms=useMemo(()=>{
    const times=WARP_FRAMES.map(frame=>frame[0]);
    const output=fn=>interpolate(progress,times,WARP_FRAMES.map(fn));
    return {
      opacity:output(([, ,opacity])=>opacity),
      transform:[
        {translateX:output(([,stop])=>stops[stop].x)},
        {translateY:output(([,stop,,,lift])=>stops[stop].y+lift*size/250)},
        {scale:output(([,stop,,scale])=>stops[stop].scale*scale)},
      ],
    };
  },[progress,size,stops]);
  const bookOpacity=interpolate(progress,[0,100,265,410],[0,1,0.85,0]);

  return <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{height:size,alignSelf:'stretch'}}>
    <Pressable accessibilityRole={motion?'button':undefined} accessibilityLabel="Duri"
      accessibilityHint={motion?'Duri’nin ışınlanma turunu tekrar oynatır':undefined}
      disabled={!eligible||playing} onPress={replay}
      style={{width:size,height:size,alignSelf:'center'}}>
      <Animated.View pointerEvents="none" style={[styles.mascot,transforms]}>
        <Animated.View style={{transform:[{translateY:breath.interpolate({inputRange:[0,1],outputRange:[0,-size*0.018]})}]}}>
          <PlusDuri size={size} pose={pointing?'paid':pose} blink={blink}/>
        </Animated.View>
      </Animated.View>
    </Pressable>
    {playing&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.effects]} accessible={false}>
      {TRAILS.map(({from,to,...trail})=><Trail key={trail.at} {...trail} from={stops[from]} to={stops[to]}
        progress={progress} centerX={centerX} centerY={size/2}/>)}
      <Animated.View style={[styles.book,{left:centerX-25,top:size*0.63,opacity:bookOpacity}]}>
        <BookOpen size={33} color="#FFF0B1" fill="#D9925C" strokeWidth={1.8}/>
      </Animated.View>
      {BURSTS.map(burst=><Burst key={burst.at} {...burst} progress={progress} size={size*0.54}
        x={centerX+stops[burst.stop].x} y={size/2+stops[burst.stop].y}/>)}
    </View>}
  </View>;
}

const styles=StyleSheet.create({
  mascot:{zIndex:2},
  effects:{zIndex:3},
  burst:{position:'absolute'},
  aura:{...StyleSheet.absoluteFillObject,margin:'22%',borderRadius:999,opacity:0.24},
  ring:{...StyleSheet.absoluteFillObject,margin:'27%',borderRadius:999,borderWidth:2,opacity:0.8},
  trail:{position:'absolute',height:2},
  trailLine:{height:2,borderRadius:2},
  book:{position:'absolute',width:50,height:44,borderRadius:14,alignItems:'center',justifyContent:'center',
    backgroundColor:'#66386C',borderColor:'#F9D486',borderWidth:2,borderBottomWidth:4},
});
