import React,{useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, StyleSheet, View } from 'react-native';
import Svg,{Circle,Defs,Ellipse,LinearGradient,Path,Stop} from 'react-native-svg';
import { Accessory } from './duri-items';
import { useOutfit } from './duri-outfit';

const nativeMotion={useNativeDriver:true,isInteraction:false};
const reactionFrames=[0,0.21,0.44,0.67,0.83,1];
const reactions={
  nod:{
    duration:490,
    lift:[0,1,-3,-1,0,0],
    tilt:[0,-2,4,-2,0,0],
    squash:[1,0.97,1.04,0.99,1,1],
    left:[0,-3,5,2,0,0],
    right:[0,3,-5,-2,0,0],
    wink:[1,1,1,1,1,1],
  },
  wave:{
    duration:780,
    lift:[0,1,-5,-3,-1,0],
    tilt:[0,-3,6,3,-2,0],
    squash:[1,0.97,1.05,1.01,0.99,1],
    left:[0,-3,8,2,0,0],
    right:[0,-12,-36,-20,-27,0],
    wink:[1,1,0.14,0.18,1,1],
  },
  celebrate:{
    duration:640,
    lift:[0,2,-8,-3,1,0],
    tilt:[0,-4,5,-4,1,0],
    squash:[1,0.93,1.08,1.01,0.97,1],
    left:[0,-6,29,18,-5,0],
    right:[0,6,-29,-18,5,0],
    wink:[1,1,1,1,1,1],
  },
};

function useMascotMotion(animate){
  const [motionAllowed,setMotionAllowed]=useState(false);
  const [foreground,setForeground]=useState(()=>!AppState.currentState||AppState.currentState==='active');

  useEffect(()=>{
    if(!animate)return;
    let active=true;
    let preferenceChanged=false;
    const motion=AccessibilityInfo.addEventListener('reduceMotionChanged',reduced=>{
      preferenceChanged=true;
      setMotionAllowed(!reduced);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{
      if(active&&!preferenceChanged)setMotionAllowed(!reduced);
    }).catch(()=>{});
    const app=AppState.addEventListener('change',state=>setForeground(state==='active'));
    setForeground(!AppState.currentState||AppState.currentState==='active');
    return ()=>{active=false;motion.remove();app.remove();};
  },[animate]);

  return animate&&motionAllowed&&foreground;
}

function Wing({side,size,angle}){
  const unit=size/80;
  return <Animated.View style={[styles.part,{
    top:38*unit,left:(side==='left'?4:50)*unit,width:26*unit,height:25*unit,
    transform:[{rotate:angle}],
  }]}>
    <Svg width="100%" height="100%" viewBox="0 0 26 25" style={side==='right'?styles.mirror:undefined}>
      <Path d="M17 5C13 3 9 6 6 10C3 14 2 17 4 19C9 22 18 17 21 11C22 8 20 6 17 5Z"
        fill="#6D28D9" stroke="#4C1D95" strokeWidth="1.7"/>
      <Path d="M7 16Q12 16 16 11" stroke="#A78BFA" strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round" fill="none"/>
    </Svg>
  </Animated.View>;
}

function Eye({x,size,mood,blink,glance}){
  const unit=size/80;
  const happy=mood==='celebrate';
  const calm=mood==='calm';
  const pupilX=mood==='curious'?8.6:mood==='focus'?6.7:7.35;
  return <Animated.View style={[styles.part,{
    top:29*unit,left:(x-7)*unit,width:14*unit,height:14*unit,
    transform:[{translateX:glance},{scaleY:happy||calm?1:blink}],
  }]}>
    <Svg width="100%" height="100%" viewBox="0 0 14 14">
      {happy||calm
        ?<Path d={happy?'M3 8Q7 2.5 11 8':'M3 6Q7 10.5 11 6'} stroke="#291D35" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
        :<>
          <Circle cx={pupilX} cy="7" r="4" fill="#291D35"/>
          <Circle cx={pupilX+1.25} cy="5.45" r="1.35" fill="#FFF"/>
        </>}
    </Svg>
  </Animated.View>;
}

function SpeakingBeak({size,opening}){
  const unit=size/80;
  return <View style={[styles.part,{left:35*unit,top:40*unit,width:10*unit,height:12*unit}]}>
    <Animated.View style={[StyleSheet.absoluteFill,{transform:[{translateY:opening.interpolate({
      inputRange:[0,1],outputRange:[0,3.1*unit],extrapolate:'clamp',
    })}]}]}>
      <Svg width="100%" height="100%" viewBox="0 0 10 12">
        <Path d="M2.4 3.4Q5 2.8 7.6 3.4L5 8Z" fill="#653443"/>
        <Path d="M3.9 6.2Q5 6.9 6.1 6.2L5 8Z" fill="#ECA25A"/>
      </Svg>
    </Animated.View>
    <Svg width="100%" height="100%" viewBox="0 0 10 12">
      <Path d="M1.5 2.8Q5 1.6 8.5 2.8L5 7.35Z" fill="#FBB94C" stroke="#B45309" strokeWidth="0.9" strokeLinejoin="round"/>
    </Svg>
  </View>;
}

export const Mascot=React.memo(function Mascot({size=58,mood='cheer',animate=true,gesture='nod',reactionKey,mouthOpening}){
  const gradientId='duri'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const motionEnabled=useMascotMotion(animate);
  const idle=useRef(new Animated.Value(1)).current;
  const reaction=useRef(new Animated.Value(1)).current;
  const profile=reactions[gesture];
  const lastCue=useRef(null);
  const hasPlayed=useRef(false);
  const outfit=useOutfit();

  useEffect(()=>{
    idle.setValue(1);
    if(!motionEnabled)return;
    let timer,animation;
    let watching=true;
    function schedule(){
      timer=setTimeout(()=>{
        idle.setValue(0);
        animation=Animated.timing(idle,{toValue:1,duration:1500,easing:Easing.linear,...nativeMotion});
        animation.start(({finished})=>{if(watching&&finished)schedule();});
      },3400+Math.random()*3400);
    }
    schedule();
    return ()=>{watching=false;clearTimeout(timer);animation?.stop();};
  },[idle,motionEnabled]);

  useLayoutEffect(()=>{
    const previous=lastCue.current;
    const changed=previous?.key!==reactionKey||previous?.mood!==mood||previous?.gesture!==gesture;
    lastCue.current={key:reactionKey,mood,gesture};
    if(!motionEnabled){reaction.setValue(1);return;}
    if(!changed&&hasPlayed.current)return;
    hasPlayed.current=true;
    reaction.setValue(0);
    const animation=Animated.timing(reaction,{toValue:1,duration:profile.duration,easing:Easing.inOut(Easing.sin),...nativeMotion});
    animation.start();
    return ()=>animation.stop();
  },[gesture,mood,motionEnabled,profile,reaction,reactionKey]);

  const unit=size/80;
  const move=(curve,factor=1)=>reaction.interpolate({inputRange:reactionFrames,outputRange:curve.map(value=>value*factor)});
  const breathe=(curve,factor=1)=>idle.interpolate({inputRange:[0,0.22,0.48,0.8,1],outputRange:curve.map(value=>value*factor)});
  const rotation=value=>value.interpolate({inputRange:[-90,90],outputRange:['-90deg','90deg']});
  const blink=idle.interpolate({inputRange:[0,0.22,0.26,0.3,0.34,1],outputRange:[1,1,0.08,0.14,1,1]});
  const glance=breathe([0,-0.8,0.9,0,0],unit);
  const curiousTilt=mood==='curious'?-3:0;
  const tilt=Animated.add(move(profile.tilt),breathe([curiousTilt,curiousTilt-2,curiousTilt+2,curiousTilt,curiousTilt]));
  const blush=mood==='focus'?0.4:0.86;

  return <Animated.View accessible={false} importantForAccessibility="no-hide-descendants" style={{width:size,height:size,
    transform:[
      {translateY:Animated.add(move(profile.lift,unit),breathe([0,-0.7,-1.7,-0.3,0],unit))},
      {rotate:rotation(tilt)},
      {scaleY:Animated.multiply(move(profile.squash),breathe([1,1.012,1.026,1.012,1]))},
    ]}}>
    <Svg width={size} height={size} viewBox="0 0 80 80">
      <Defs>
        <LinearGradient id={gradientId} x1="12%" y1="0%" x2="82%" y2="100%">
          <Stop offset="0" stopColor="#9B69F5"/>
          <Stop offset="0.53" stopColor="#7C3FD3"/>
          <Stop offset="1" stopColor="#4C1D95"/>
        </LinearGradient>
      </Defs>
      <Ellipse cx="40" cy="74" rx="22" ry="3.6" fill="#4C1D95" fillOpacity="0.2"/>
      <Path d="M24 68Q21 71 25 73H34Q38 73 36 69M56 68Q59 71 55 73H46Q42 73 44 69"
        stroke="#B45309" strokeWidth="1.4" fill="#FBBF55"/>
      <Path d="M18 27L13 13Q21 13 29 20M62 27L67 13Q59 13 51 20" fill="#7137B7" stroke="#58228C" strokeWidth="1.5" strokeLinejoin="round"/>
      <Path d="M13.5 44C13.5 25 26 17 40 17S66.5 25 66.5 44C66.5 63 55 71 40 71S13.5 63 13.5 44Z"
        fill={`url(#${gradientId})`} stroke="#481882" strokeWidth="2"/>
      <Ellipse cx="40" cy="55" rx="16.5" ry="12.6" fill="#FAF0FD"/>
      <Path d="M33 56Q35 58 37 56M43 56Q45 58 47 56M38 61Q40 63 42 61"
        stroke="#BA8AE5" strokeWidth="1.35" strokeLinecap="round" fill="none"/>
      <Ellipse cx="23.1" cy="45.2" rx="3.6" ry="1.9" fill="#EE9AC8" fillOpacity={blush}/>
      <Ellipse cx="56.9" cy="45.2" rx="3.6" ry="1.9" fill="#EE9AC8" fillOpacity={blush}/>
      <Circle cx="30" cy="36" r="9.55" fill="#FFF5FF" stroke="#FBB94C" strokeWidth="1.9"/>
      <Circle cx="50" cy="36" r="9.55" fill="#FFF5FF" stroke="#FBB94C" strokeWidth="1.9"/>
      <Path d="M39.7 36H40.3" stroke="#FBB94C" strokeWidth="2.3" strokeLinecap="round"/>
      {!mouthOpening&&<Path d="M36.5 42.8Q40 41.6 43.5 42.8L40 48Z" fill="#FBB94C" stroke="#B45309" strokeWidth="0.9" strokeLinejoin="round"/>}
    </Svg>
    {mouthOpening&&<SpeakingBeak size={size} opening={mouthOpening}/>}
    <Wing side="left" size={size} angle={rotation(Animated.add(move(profile.left),breathe([0,0,3,1,0])))}/>
    <Wing side="right" size={size} angle={rotation(Animated.add(move(profile.right),breathe([0,0,-3,-1,0])))}/>
    <Eye x={30} size={size} mood={mood} blink={blink} glance={glance}/>
    <Eye x={50} size={size} mood={mood} blink={Animated.multiply(blink,move(profile.wink))} glance={glance}/>
    {(outfit.head||outfit.eyes||outfit.neck)&&<View pointerEvents="none" style={{position:'absolute',left:0,top:0,width:size,height:size}}>
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Accessory id={outfit.neck}/><Accessory id={outfit.eyes}/><Accessory id={outfit.head}/>
      </Svg>
    </View>}
  </Animated.View>;
});

const styles=StyleSheet.create({
  part:{position:'absolute'},
  mirror:{transform:[{scaleX:-1}]},
});
