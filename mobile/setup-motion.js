import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { DURI_NAME, Mascot, haptic, useTheme } from './ui';

const nativeMotion={useNativeDriver:true,isInteraction:false};

export function useSetupMotion(covered){
  const [allowsMotion,setAllowsMotion]=useState(false);
  const motionEnabled=allowsMotion&&!covered;
  const [scene,setScene]=useState(0);
  const [leaving,setLeaving]=useState(false);
  const phase=useRef(new Animated.Value(1)).current;
  const direction=useRef(new Animated.Value(1)).current;
  const pending=useRef(null);

  useEffect(()=>{
    let active=true;
    AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{
      if(active)setAllowsMotion(!reduced);
    }).catch(()=>{});
    const subscription=AccessibilityInfo.addEventListener('reduceMotionChanged',reduced=>setAllowsMotion(!reduced));
    return ()=>{active=false;subscription.remove();};
  },[]);

  const complete=useCallback(job=>{
    if(pending.current!==job)return;
    pending.current=null;
    job.update();
    setScene(value=>value+1);
    setLeaving(false);
  },[]);

  useLayoutEffect(()=>{
    if(!motionEnabled){
      phase.setValue(1);
      const job=pending.current;
      if(job)complete(job);
      return;
    }
    phase.setValue(0);
    const enter=Animated.timing(phase,{toValue:1,duration:330,easing:Easing.out(Easing.cubic),...nativeMotion});
    enter.start();
    return ()=>enter.stop();
  },[complete,motionEnabled,phase,scene]);

  useEffect(()=>()=>{const job=pending.current;pending.current=null;job?.animation.stop();},[]);

  function move(dir,update){
    if(pending.current)return false;
    if(!motionEnabled){
      update();
      setScene(value=>value+1);
      return true;
    }
    direction.setValue(dir);
    const animation=Animated.timing(phase,{toValue:2,duration:125,easing:Easing.in(Easing.quad),...nativeMotion});
    const job={update,animation};
    pending.current=job;
    setLeaving(true);
    animation.start(({finished})=>{if(finished)complete(job);});
    return true;
  }

  const interpolate=outputRange=>phase.interpolate({inputRange:[0,1,2],outputRange,extrapolate:'clamp'});
  return {
    motionEnabled,scene,leaving,move,
    contentStyle:{
      opacity:interpolate([0,1,0]),
      transform:[{translateX:Animated.multiply(direction,interpolate([46,0,-30]))},{translateY:interpolate([9,0,-5])}],
    },
  };
}

export function SetupProgress({current,total,motionEnabled}){
  const {c}=useTheme();
  const [width,setWidth]=useState(0);
  const ratio=current/total;
  const fill=useRef(new Animated.Value(ratio)).current;
  useLayoutEffect(()=>{
    if(!motionEnabled){fill.setValue(ratio);return;}
    const animation=Animated.timing(fill,{toValue:ratio,duration:340,easing:Easing.out(Easing.cubic),...nativeMotion});
    animation.start();
    return ()=>animation.stop();
  },[fill,motionEnabled,ratio]);
  return <View accessibilityRole="progressbar" accessibilityLabel="Kurulum ilerlemesi"
    accessibilityValue={{min:0,max:total,now:current}}
    onLayout={event=>setWidth(event.nativeEvent.layout.width)}
    style={[styles.progressTrack,{backgroundColor:c.badgeTrack}]}>
    <Animated.View style={[styles.progressFill,{width,backgroundColor:c.emeraldBright,
      transform:[{translateX:fill.interpolate({inputRange:[0,1],outputRange:[-width,0]})}]}]}>
      <View style={styles.progressShine}/>
    </Animated.View>
  </View>;
}

export function SetupCheck({motionEnabled,size=13}){
  const scale=useRef(new Animated.Value(motionEnabled?0.35:1)).current;
  useLayoutEffect(()=>{
    if(!motionEnabled){scale.setValue(1);return;}
    const animation=Animated.spring(scale,{toValue:1,damping:11,stiffness:300,mass:0.65,...nativeMotion});
    animation.start();
    return ()=>animation.stop();
  },[motionEnabled,scale]);
  return <Animated.View style={{transform:[{scale}]}}>
    <Check size={size} color="#FFF" strokeWidth={3}/>
  </Animated.View>;
}

export function SetupGuide({title,message,mood,cue,gesture,welcome,size,motionEnabled,leaving,onWave}){
  const {c,s}=useTheme();
  const mascot=<Pressable accessibilityRole="button" accessibilityLabel={`${DURI_NAME}’yi selamla`}
    disabled={leaving} onPress={()=>{haptic.pick();onWave();}}
    style={({pressed})=>[styles.mascot,pressed&&s.pressed]}>
    <Mascot size={size} mood={mood} reactionKey={cue} gesture={gesture} animate={motionEnabled}/>
  </Pressable>;
  const bubble=<View style={[styles.reply,welcome?styles.welcomeReply:styles.questionReply,
      {backgroundColor:c.paper,borderColor:c.bubbleBorder,borderBottomColor:c.bubbleLip}]}>
      <Text accessibilityRole="header" style={[styles.title,welcome&&styles.welcomeTitle,{color:c.ink}]}>{title}</Text>
      <Text accessibilityLiveRegion="polite" style={[styles.message,welcome&&styles.welcomeMessage,{color:c.muted}]}>{message}</Text>
      {welcome&&<View pointerEvents="none" style={[styles.tailDown,{backgroundColor:c.paper,borderColor:c.bubbleBorder}]}/>}
    </View>;
  // Karşılama: Duolingo gibi konuşma balonu maskotun üstünde; diğer adımlarda maskot solda.
  return welcome?<View style={styles.welcome}>
    {bubble}
    <View style={[styles.halo,{width:size*1.27,height:size*1.27,borderRadius:size,backgroundColor:c.lavender,borderColor:c.bubbleBorder}]}>
      <View pointerEvents="none" style={[styles.haloInner,{backgroundColor:c.lavenderDeep,borderColor:c.edge}]}/>
      {mascot}
    </View>
  </View>:<View style={styles.question}>
    <View style={[styles.avatar,{backgroundColor:c.lavender,borderColor:c.bubbleBorder}]}>{mascot}</View>
    {bubble}
  </View>;
}

const styles=StyleSheet.create({
  progressTrack:{height:16,borderRadius:10,overflow:'hidden'},
  progressFill:{height:'100%',borderRadius:10},
  progressShine:{position:'absolute',top:3,left:8,right:8,height:3,borderRadius:2,backgroundColor:'rgba(255,255,255,0.35)'},
  welcome:{alignItems:'center',gap:22,paddingVertical:12},
  tailDown:{position:'absolute',bottom:-8,left:'50%',marginLeft:-8,width:16,height:16,borderRightWidth:1.5,borderBottomWidth:1.5,transform:[{rotate:'45deg'}]},
  halo:{alignItems:'center',justifyContent:'center',borderWidth:1.5},
  haloInner:{position:'absolute',width:'78%',height:'78%',borderRadius:999,borderWidth:1},
  avatar:{borderRadius:24,padding:3,borderWidth:1.5,alignSelf:'flex-start'},
  mascot:{alignItems:'center',justifyContent:'center'},
  question:{flexDirection:'row',alignItems:'center',gap:12},
  reply:{borderRadius:22,borderWidth:1.5,borderBottomWidth:5,paddingHorizontal:16,paddingVertical:13,gap:5},
  welcomeReply:{width:'100%',maxWidth:540,alignItems:'center',paddingHorizontal:22,paddingVertical:16,marginBottom:8},
  questionReply:{flex:1,minWidth:0},
  title:{fontSize:19,fontWeight:'800',lineHeight:25},
  welcomeTitle:{fontSize:27,lineHeight:34,textAlign:'center'},
  message:{fontSize:14,fontWeight:'600',lineHeight:20},
  welcomeMessage:{textAlign:'center'},
});
