import React,{createContext,useContext,useEffect,useId,useLayoutEffect,useMemo,useRef,useState} from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as SplashScreen from 'expo-splash-screen';
import Svg,{Circle,Defs,Ellipse,LinearGradient,Path,RadialGradient,Rect,Stop} from 'react-native-svg';
import {
  Atom, Award, BookOpen, BookOpenText, Briefcase, Calculator, Check, Compass,
  Dna, Feather, FlaskConical, Globe, GraduationCap, Landmark, Languages, Layers,
  Moon, Rocket, Sparkles, Sun, Tag, Zap
} from 'lucide-react-native';

export const haptic={
  tap(){
    if(Platform.OS==='web')return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(()=>{});
  },
  pick(){
    if(Platform.OS==='web')return;
    Haptics.selectionAsync().catch(()=>{});
  },
  theme(){
    if(Platform.OS==='web')return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(()=>{});
  },
  success(){
    if(Platform.OS==='web')return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
  }
};

export const themes={
  light:{
    mode:'light',
    dark:false,
    canvas:'#FAF7F2',
    paper:'#FFFDF9',
    paperAlt:'#F6F0FA',
    lavender:'#F3EEFA',
    lavenderDeep:'#E8DCF8',
    ink:'#291D35',
    muted:'#5E506A',
    line:'#E2D6EF',
    edge:'#CFC0E3',
    btnLip:'#B8A4D2',
    plum:'#6B21A8',
    plumBright:'#7E22CE',
    plumEdge:'#4C1D95',
    violet:'#EDE3FA',
    selectedInk:'#4C1D95',
    apricot:'#FFC59E',
    apricotEdge:'#C98B63',
    streak:'#F59E0B',
    emerald:'#047857',
    emeraldBright:'#059669',
    emeraldSoft:'#DCFCE7',
    emeraldInk:'#065F46',
    emeraldLip:'#064E3B',
    rose:'#BE185D',
    roseSoft:'#FBEAEF',
    roseEdge:'#F3C2D8',
    inputBg:'#FFFFFF',
    bubbleBorder:'#D6C4EE',
    bubbleLip:'#BFA7DF',
    heroBg:'#6B21A8',
    heroBorder:'#581C87',
    heroLip:'#4C1D95',
    heroFrom:'#3B0764',
    heroMid:'#6B21A8',
    heroTo:'#8B5CF6',
    ambientGlowA:'#E9D8FA',
    ambientGlowB:'#FFE1CE',
    ambientGlowC:'#F3EEFA',
    cardShadow:'0 8px 18px rgba(76,29,149,.08)',
    heroShadow:'0 14px 28px rgba(76,29,149,.22)',
    dangerInk:'#8E2D4F',
    badgeTrack:'#E4D8F2',
    sessionBorder:'rgba(77,48,96,0.10)'
  },
  dark:{
    mode:'dark',
    dark:true,
    canvas:'#130D1C',
    paper:'#1E162B',
    paperAlt:'#271D38',
    lavender:'#281D3A',
    lavenderDeep:'#372652',
    ink:'#FAF7F2',
    muted:'#C6B8D9',
    line:'#3B2C52',
    edge:'#483663',
    btnLip:'#0B0612',
    plum:'#C084FC',
    plumBright:'#7E22CE',
    plumEdge:'#4C1D95',
    violet:'#3B275C',
    selectedInk:'#FAF7F2',
    apricot:'#FFC59E',
    apricotEdge:'#9A5B36',
    streak:'#FBBF24',
    emerald:'#34D399',
    emeraldBright:'#10B981',
    emeraldSoft:'#12352A',
    emeraldInk:'#6EE7B7',
    emeraldLip:'#064E3B',
    rose:'#FB7185',
    roseSoft:'#3A1727',
    roseEdge:'#6D2443',
    inputBg:'#160F22',
    bubbleBorder:'#4E3A6E',
    bubbleLip:'#0C0714',
    heroBg:'#581C87',
    heroBorder:'#7E22CE',
    heroLip:'#2E0B4E',
    heroFrom:'#260747',
    heroMid:'#581C87',
    heroTo:'#7E22CE',
    ambientGlowA:'#4C1D95',
    ambientGlowB:'#7C2D12',
    ambientGlowC:'#3B1663',
    cardShadow:'0 10px 22px rgba(4,2,10,.45)',
    heroShadow:'0 16px 32px rgba(4,2,10,.55)',
    dangerInk:'#FDA4AF',
    badgeTrack:'#382952',
    sessionBorder:'rgba(243,238,250,0.10)'
  }
};

export const c=themes.light;
const serif=Platform.select({ios:'Georgia',android:'serif',default:'Georgia'});

const SUBJECT_THEMES=[
  {match:/mat|geo|say/i,Icon:Calculator,domain:'Sayısal',
    light:{tint:'#F3EEFA',accent:'#6B21A8',edge:'#CFC0E3',lip:'#9F84C6',bar:'#6B21A8',barLip:'#4C1D95'},
    dark:{tint:'#2B1D42',accent:'#D8B4FE',edge:'#52387A',lip:'#140B24',bar:'#6D28D9',barLip:'#4C1D95'}},
  {match:/türk|edeb|para/i,Icon:BookOpenText,domain:'Sözel',
    light:{tint:'#FDF0E8',accent:'#9A3412',edge:'#EFC5AC',lip:'#CC926E',bar:'#B45309',barLip:'#78350F'},
    dark:{tint:'#331E18',accent:'#FDBA74',edge:'#693B2C',lip:'#180C09',bar:'#B45309',barLip:'#78350F'}},
  {match:/fizik/i,Icon:Atom,domain:'Fen',
    light:{tint:'#EBF3FE',accent:'#1D4ED8',edge:'#BFD6FA',lip:'#8DB2EE',bar:'#1D4ED8',barLip:'#1E3A8A'},
    dark:{tint:'#172542',accent:'#93C5FD',edge:'#2F4B82',lip:'#0B1224',bar:'#1D4ED8',barLip:'#1E3A8A'}},
  {match:/kimya/i,Icon:FlaskConical,domain:'Fen',
    light:{tint:'#FCECF3',accent:'#9D174D',edge:'#F3C2D8',lip:'#D892B3',bar:'#BE185D',barLip:'#831843'},
    dark:{tint:'#36182A',accent:'#F9A8D4',edge:'#6D2D52',lip:'#190913',bar:'#BE185D',barLip:'#831843'}},
  {match:/biyo|fen/i,Icon:Dna,domain:'Fen',
    light:{tint:'#E9F9F1',accent:'#047857',edge:'#B6EBD1',lip:'#7BC9A4',bar:'#047857',barLip:'#064E3B'},
    dark:{tint:'#133025',accent:'#6EE7B7',edge:'#246049',lip:'#081711',bar:'#047857',barLip:'#064E3B'}},
  {match:/tarih/i,Icon:Landmark,domain:'Sosyal',
    light:{tint:'#FBF2E1',accent:'#92400E',edge:'#EBD2A8',lip:'#C9A56B',bar:'#B45309',barLip:'#78350F'},
    dark:{tint:'#302213',accent:'#FCD34D',edge:'#664926',lip:'#170F07',bar:'#B45309',barLip:'#78350F'}},
  {match:/coğ/i,Icon:Globe,domain:'Sosyal',
    light:{tint:'#E8F6F8',accent:'#0E7490',edge:'#B7E3EB',lip:'#7EC2CF',bar:'#0E7490',barLip:'#155E75'},
    dark:{tint:'#132D35',accent:'#67E8F9',edge:'#265A69',lip:'#081418',bar:'#0E7490',barLip:'#155E75'}},
  {match:/ing|dil|ydt/i,Icon:Languages,domain:'Yabancı Dil',
    light:{tint:'#F2EEFE',accent:'#5B21B6',edge:'#D4C4FA',lip:'#A88FE8',bar:'#6D28D9',barLip:'#4C1D95'},
    dark:{tint:'#271D45',accent:'#C4B5FD',edge:'#4D3987',lip:'#120C24',bar:'#6D28D9',barLip:'#4C1D95'}},
  {match:/^\+$/,Icon:Sparkles,domain:'Ortak',
    light:{tint:'#F3EEFA',accent:'#4C1D95',edge:'#D5C3ED',lip:'#B297D6',bar:'#6B21A8',barLip:'#4C1D95'},
    dark:{tint:'#291D3D',accent:'#E9D5FF',edge:'#523B78',lip:'#120B1E',bar:'#7E22CE',barLip:'#4C1D95'}}
];

const FALLBACK_THEMES=[
  {Icon:Feather,domain:'Çalışma',
    light:{tint:'#F3EEFA',accent:'#6B21A8',edge:'#D5C3ED',lip:'#A98ED0',bar:'#6B21A8',barLip:'#4C1D95'},
    dark:{tint:'#291D3D',accent:'#D8B4FE',edge:'#523B78',lip:'#120B1E',bar:'#6D28D9',barLip:'#4C1D95'}},
  {Icon:Sparkles,domain:'Çalışma',
    light:{tint:'#FDF0E8',accent:'#9A3412',edge:'#F1CBB5',lip:'#CD9877',bar:'#B45309',barLip:'#78350F'},
    dark:{tint:'#331E18',accent:'#FDBA74',edge:'#693B2C',lip:'#180C09',bar:'#B45309',barLip:'#78350F'}},
  {Icon:BookOpen,domain:'Çalışma',
    light:{tint:'#E9F9F1',accent:'#047857',edge:'#B6EBD1',lip:'#7EC8A4',bar:'#047857',barLip:'#064E3B'},
    dark:{tint:'#133025',accent:'#6EE7B7',edge:'#246049',lip:'#081711',bar:'#047857',barLip:'#064E3B'}}
];

export function subjectMeta(name='',dark=false){
  const hit=SUBJECT_THEMES.find(t=>t.match.test(name));
  const entry=hit||(()=>{
    let hash=0;
    for(let i=0;i<name.length;i++)hash=(hash*31+name.charCodeAt(i))|0;
    return FALLBACK_THEMES[Math.abs(hash)%FALLBACK_THEMES.length];
  })();
  return {Icon:entry.Icon,domain:entry.domain,...(dark?entry.dark:entry.light)};
}

const TAG_THEMES=[
  {match:/^tyt$/i,Icon:Zap,
    light:{tint:'#FEF3E2',accent:'#9A3412',edge:'#F5CE9E',lip:'#D49B57',bar:'#B45309',barLip:'#78350F'},
    dark:{tint:'#332312',accent:'#FCD34D',edge:'#694722',lip:'#170E06',bar:'#B45309',barLip:'#78350F'}},
  {match:/^ayt$/i,Icon:Award,
    light:{tint:'#EFE8FD',accent:'#5B21B6',edge:'#D3C0F9',lip:'#A186DF',bar:'#6D28D9',barLip:'#4C1D95'},
    dark:{tint:'#271C45',accent:'#C4B5FD',edge:'#4C3885',lip:'#110B22',bar:'#6D28D9',barLip:'#4C1D95'}},
  {match:/^yks$/i,Icon:GraduationCap,
    light:{tint:'#FCEBF3',accent:'#9D174D',edge:'#F3C0D8',lip:'#D388AE',bar:'#BE185D',barLip:'#831843'},
    dark:{tint:'#351729',accent:'#F9A8D4',edge:'#692C51',lip:'#180912',bar:'#BE185D',barLip:'#831843'}},
  {match:/^lgs$/i,Icon:Rocket,
    light:{tint:'#E7F8F0',accent:'#047857',edge:'#B3E9CE',lip:'#76C59E',bar:'#047857',barLip:'#064E3B'},
    dark:{tint:'#122E24',accent:'#6EE7B7',edge:'#225D47',lip:'#071610',bar:'#047857',barLip:'#064E3B'}},
  {match:/^kpss$/i,Icon:Briefcase,
    light:{tint:'#E8F5F8',accent:'#0E7490',edge:'#B7E0EB',lip:'#7ABCCB',bar:'#0E7490',barLip:'#155E75'},
    dark:{tint:'#132B33',accent:'#67E8F9',edge:'#255766',lip:'#081317',bar:'#0E7490',barLip:'#155E75'}},
  {match:/parag/i,Icon:BookOpenText,
    light:{tint:'#FDEFE9',accent:'#9A3412',edge:'#F0C7B5',lip:'#C99177',bar:'#C2410C',barLip:'#7C2D12'},
    dark:{tint:'#341D16',accent:'#FDBA74',edge:'#69392B',lip:'#180C08',bar:'#C2410C',barLip:'#7C2D12'}},
  {match:/prob/i,Icon:Compass,
    light:{tint:'#EAF2FE',accent:'#1D4ED8',edge:'#BDD4FA',lip:'#83A8EA',bar:'#1D4ED8',barLip:'#1E3A8A'},
    dark:{tint:'#162340',accent:'#93C5FD',edge:'#2C467E',lip:'#0A1122',bar:'#1D4ED8',barLip:'#1E3A8A'}},
  {match:/^$/,Icon:Layers,
    light:{tint:'#F3EEFA',accent:'#5E506A',edge:'#DDD0EE',lip:'#BAA5D6',bar:'#6B21A8',barLip:'#4C1D95'},
    dark:{tint:'#271E38',accent:'#D8CCF0',edge:'#473766',lip:'#110B1B',bar:'#6B21A8',barLip:'#4C1D95'}}
];

export function tagMeta(tag='',dark=false){
  const entry=TAG_THEMES.find(t=>t.match.test(tag))||{
    Icon:Tag,
    light:{tint:'#F3EEFA',accent:'#6B21A8',edge:'#D5C3ED',lip:'#AC92D2',bar:'#6B21A8',barLip:'#4C1D95'},
    dark:{tint:'#291D3D',accent:'#D8B4FE',edge:'#523B78',lip:'#120B1E',bar:'#6D28D9',barLip:'#4C1D95'}
  };
  return {Icon:entry.Icon,...(dark?entry.dark:entry.light)};
}

function makeStyles(t){
  return StyleSheet.create({
    root:{flex:1,backgroundColor:t.canvas},
    body:{alignSelf:'center',width:'100%',maxWidth:1160,paddingHorizontal:16,paddingTop:10,paddingBottom:34,gap:14},
    title:{fontFamily:serif,fontSize:25,letterSpacing:-0.6,color:t.ink,flexShrink:1},
    brand:{fontSize:22,fontWeight:'800',letterSpacing:-0.9,color:t.ink,flexShrink:1},
    section:{gap:12,minWidth:0},
    row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
    between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,flexWrap:'wrap'},
    mast:{flexDirection:'row',alignItems:'center',gap:10,paddingBottom:10,borderBottomWidth:1.5,borderColor:t.line,flexWrap:'wrap'},
    mark:{width:42,height:42,borderRadius:14,overflow:'hidden',backgroundColor:t.plumBright,borderWidth:1.5,borderColor:t.plumEdge,borderBottomWidth:4,borderBottomColor:t.plumEdge,alignItems:'center',justifyContent:'center'},
    brandLockup:{flexDirection:'row',alignItems:'center',gap:8,flexShrink:1},
    meta:{fontSize:13,lineHeight:18,color:t.muted},
    bodyText:{fontSize:14,lineHeight:20,color:t.ink},
    field:{fontSize:15,fontWeight:'700',color:t.ink},
    hero:{borderRadius:26,overflow:'hidden',backgroundColor:t.heroBg,borderWidth:1.5,borderColor:t.heroBorder,borderBottomWidth:5,borderBottomColor:t.heroLip,padding:18,gap:12,boxShadow:t.heroShadow},
    light:{color:'#FAF7F2',fontWeight:'600',flexShrink:1},
    metric:{fontFamily:serif,fontSize:38,letterSpacing:-1.3,color:'#FFF'},
    heroTitle:{color:'#F3EEFA',fontSize:15,fontWeight:'700',flexShrink:1},
    heroFoot:{gap:8,borderTopWidth:1,borderTopColor:'#FFFFFF36',paddingTop:12},
    track:{height:8,borderRadius:4,backgroundColor:'#FFFFFF28',overflow:'hidden'},
    fill:{height:8,backgroundColor:t.apricot,borderRadius:4},
    card:{padding:15,borderColor:t.line,borderWidth:1.5,borderBottomWidth:4,borderBottomColor:t.dark?t.btnLip:t.edge,borderRadius:22,backgroundColor:t.paper,gap:11,boxShadow:t.cardShadow},
    button:{minHeight:42,maxWidth:'100%',overflow:'hidden',flexDirection:'row',gap:7,alignItems:'center',justifyContent:'center',borderColor:t.edge,borderWidth:1.5,borderBottomWidth:4,borderBottomColor:t.btnLip,borderRadius:16,paddingHorizontal:13,paddingVertical:8,alignSelf:'flex-start',backgroundColor:t.paper},
    quiet:{backgroundColor:'transparent',borderColor:'transparent',borderBottomWidth:0,borderWidth:0},
    primary:{backgroundColor:t.plumBright,borderColor:t.plumBright,borderBottomWidth:4,borderBottomColor:t.plumEdge},
    chip:{borderRadius:18,paddingHorizontal:12,backgroundColor:t.paper},
    selected:{backgroundColor:t.violet,borderColor:t.plum,borderBottomColor:t.plumEdge},
    focus:{borderColor:'#B45309',boxShadow:'0 0 0 2px #F59E0B'},
    btnText:{fontWeight:'700',fontSize:14,flexShrink:1},
    btnBadge:{paddingHorizontal:7,paddingVertical:2,borderRadius:9,marginLeft:2},
    btnBadgeText:{fontSize:11,fontWeight:'800',fontVariant:['tabular-nums']},
    pressed:{transform:[{translateY:2},{scale:.985}],opacity:.94},
    pressedQuiet:{opacity:.72,transform:[{scale:.97}]},
    input:{minHeight:46,borderRadius:15,borderWidth:1.5,borderBottomWidth:4,borderColor:t.edge,borderBottomColor:t.btnLip,paddingHorizontal:14,paddingVertical:9,fontSize:15,color:t.ink,backgroundColor:t.inputBg},
    book:{flexDirection:'row',alignItems:'center',gap:12,borderRadius:20,padding:12,backgroundColor:t.paper,borderWidth:1.5,borderColor:t.line,borderBottomWidth:4,borderBottomColor:t.dark?t.btnLip:t.edge,boxShadow:t.cardShadow},
    cover:{height:60,width:45,borderRadius:8,overflow:'hidden',borderLeftWidth:4,alignItems:'center',justifyContent:'center',transform:[{rotate:'-3deg'}],boxShadow:'0 4px 8px rgba(0,0,0,.22)'},
    bookTitle:{fontSize:15,fontWeight:'700',color:t.ink},
    sheet:{alignSelf:'center',width:'100%',maxWidth:960,paddingHorizontal:16,paddingVertical:14,gap:12,flexGrow:1},
    ringValue:{color:'#FFFFFF',fontSize:18,fontWeight:'800',fontVariant:['tabular-nums']},
    ringSub:{color:'#F3EEFA',fontSize:10,fontWeight:'700'},
    setupArtWrap:{width:'100%',height:92,borderRadius:22,overflow:'hidden',borderWidth:1.5,borderBottomWidth:4,borderColor:t.heroBorder,borderBottomColor:t.heroLip},
    mascotRow:{flexDirection:'row',alignItems:'center',gap:11},
    bubble:{flex:1,position:'relative',padding:12,borderRadius:20,backgroundColor:t.lavender,borderWidth:1.5,borderColor:t.bubbleBorder,borderBottomWidth:4,borderBottomColor:t.bubbleLip,gap:3},
    bubbleTail:{position:'absolute',left:-7,top:18,width:12,height:12,backgroundColor:t.lavender,borderLeftWidth:1.5,borderBottomWidth:1.5,borderColor:t.bubbleBorder,transform:[{rotate:'45deg'}]},
    bubbleTitle:{fontSize:13,fontWeight:'800',color:t.plum},
    bubbleText:{fontSize:13,lineHeight:18,color:t.ink,fontWeight:'600'},
    glassDark:{overflow:'hidden',backgroundColor:'rgba(34,23,46,0.80)',borderWidth:1,borderColor:'rgba(242,226,252,0.28)',borderTopColor:'rgba(255,255,255,0.46)',boxShadow:'0 16px 36px rgba(10,4,18,0.44), 0 3px 10px rgba(10,4,18,0.26)'},
    glassLight:{overflow:'hidden',backgroundColor:'rgba(255,250,255,0.90)',borderWidth:1,borderColor:'rgba(145,108,168,0.24)',borderTopColor:'rgba(255,255,255,0.94)',boxShadow:'0 16px 38px rgba(42,20,58,0.16), 0 3px 10px rgba(42,20,58,0.09)'},
    glassSpecular:{position:'absolute',top:0,left:12,right:12,height:1},
    splashHost:{...StyleSheet.absoluteFill,zIndex:999,elevation:999,overflow:'hidden'},
    // Tactile Subject & Category Pills
    duoPill:{minHeight:42,flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:11,paddingVertical:6,borderRadius:17,borderWidth:1.5,borderBottomWidth:4,alignSelf:'flex-start'},
    duoIconWell:{width:24,height:24,borderRadius:8,alignItems:'center',justifyContent:'center'},
    duoTitle:{fontSize:13,fontWeight:'800',letterSpacing:-0.1},
    duoBadge:{paddingHorizontal:7,paddingVertical:2,borderRadius:9},
    duoBadgeText:{fontSize:11,fontWeight:'800',fontVariant:['tabular-nums']},
    catPill:{minHeight:38,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:5,borderRadius:15,borderWidth:1.5,borderBottomWidth:4,alignSelf:'flex-start'},
    catIconWell:{width:22,height:22,borderRadius:7,alignItems:'center',justifyContent:'center'},
    themeBtn:{width:44,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:15,borderWidth:1.5,borderBottomWidth:4,borderColor:t.edge,borderBottomColor:t.btnLip,backgroundColor:t.paper}
  });
}

const THEMED_STYLES={light:makeStyles(themes.light),dark:makeStyles(themes.dark)};

export const s=THEMED_STYLES.light;

export const ThemeContext=createContext({
  mode:'light',
  dark:false,
  c:themes.light,
  s
});

export function ThemeProvider({mode='light',children}){
  const m=mode==='dark'?'dark':'light';
  const val=useMemo(()=>({
    mode:m,
    dark:m==='dark',
    c:themes[m],
    s:THEMED_STYLES[m]
  }),[m]);
  return <ThemeContext.Provider value={val}>{children}</ThemeContext.Provider>;
}

export function useTheme(){
  return useContext(ThemeContext);
}

export function AmbientCanvas(){
  const {c:tc}=useTheme();
  const id='amb'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 800">
      <Defs>
        <RadialGradient id={id+'a'} cx="10%" cy="8%" r="55%">
          <Stop offset="0" stopColor={tc.ambientGlowA} stopOpacity={tc.dark?0.45:0.72}/>
          <Stop offset="1" stopColor={tc.canvas} stopOpacity="0"/>
        </RadialGradient>
        <RadialGradient id={id+'b'} cx="92%" cy="22%" r="48%">
          <Stop offset="0" stopColor={tc.ambientGlowB} stopOpacity={tc.dark?0.24:0.55}/>
          <Stop offset="1" stopColor={tc.canvas} stopOpacity="0"/>
        </RadialGradient>
        <RadialGradient id={id+'c'} cx="20%" cy="88%" r="54%">
          <Stop offset="0" stopColor={tc.ambientGlowC} stopOpacity={tc.dark?0.42:0.85}/>
          <Stop offset="1" stopColor={tc.canvas} stopOpacity="0"/>
        </RadialGradient>
      </Defs>
      <Rect width="400" height="800" fill={tc.canvas}/>
      <Rect width="400" height="800" fill={`url(#${id}a)`}/>
      <Rect width="400" height="800" fill={`url(#${id}b)`}/>
      <Rect width="400" height="800" fill={`url(#${id}c)`}/>
    </Svg>
  </View>;
}

export function SurfaceWash({from='#F3EEFA',to='#FAF7F2',strength=1,fade=1}){
  const id='surface'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%"><Defs><LinearGradient id={id} x1="0%" y1="0%" x2="85%" y2="100%">
      <Stop offset="0" stopColor={from} stopOpacity={strength}/><Stop offset="1" stopColor={to} stopOpacity={fade}/>
    </LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`}/></Svg>
  </View>;
}

export function EntryMotion({motionKey,children,style}){
  const entry=useRef(new Animated.Value(1)).current;
  const [reduceMotion,setReduceMotion]=useState(false);
  useEffect(()=>{
    let active=true;
    AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active)setReduceMotion(value);}).catch(()=>{});
    const subscription=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduceMotion);
    return ()=>{active=false;subscription.remove();};
  },[]);
  useLayoutEffect(()=>{
    if(reduceMotion){entry.setValue(1);return;}
    entry.setValue(0);
    const animation=Animated.timing(entry,{toValue:1,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});
    animation.start();
    return ()=>animation.stop();
  },[entry,motionKey,reduceMotion]);
  return <Animated.View style={[style,{opacity:entry,transform:[{translateY:entry.interpolate({inputRange:[0,1],outputRange:[8,0]})}]}]}>
    {children}
  </Animated.View>;
}

export function LiquidGlass({children,style,tone='dark',pointerEvents}){
  const id='glass'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const light=tone==='light';
  return <View pointerEvents={pointerEvents} style={[light?s.glassLight:s.glassDark,style]}>
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%"><Defs><LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity={light?0.55:0.24}/>
        <Stop offset="0.45" stopColor="#EAD8F6" stopOpacity={light?0.18:0.08}/>
        <Stop offset="1" stopColor={light?'#F3EEFA':'#2A1B3B'} stopOpacity={light?0.24:0.18}/>
      </LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`}/></Svg>
    </View>
    <View pointerEvents="none" style={[s.glassSpecular,{backgroundColor:light?'rgba(255,255,255,0.75)':'rgba(255,255,255,0.34)'}]}/>
    {children}
  </View>;
}

export const DURI_NAME='Duri';

export function Mascot({size=58,mood='cheer',animate=true}){
  const id='mascot'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const bob=useRef(new Animated.Value(0)).current;
  const pop=useRef(new Animated.Value(animate?0.86:1)).current;

  useEffect(()=>{
    if(!animate)return;
    Animated.spring(pop,{toValue:1,damping:14,stiffness:220,useNativeDriver:true,isInteraction:false}).start();
    const loop=Animated.loop(Animated.sequence([
      Animated.timing(bob,{toValue:-4,duration:1200,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
      Animated.timing(bob,{toValue:0,duration:1200,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false})
    ]));
    loop.start();
    return ()=>loop.stop();
  },[animate,bob,pop]);

  const faceRotation=mood==='curious'?-8:0;
  const pupilOffset=mood==='curious'?3:mood==='focus'?0:1;

  return <Animated.View style={{width:size,height:size,transform:[{translateY:bob},{scale:pop}]}} accessible={false}>
    <Svg width={size} height={size} viewBox="0 0 80 80" style={{transform:[{rotate:`${faceRotation}deg`}]}}>
      <Defs>
        <LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor="#8B5CF6"/>
          <Stop offset="1" stopColor="#4C1D95"/>
        </LinearGradient>
      </Defs>
      <Ellipse cx="40" cy="74" rx="22" ry="4" fill="#4C1D95" fillOpacity="0.22"/>
      <Path d="M18 27 L12 12 L29 19 Z" fill="#6D28D9"/>
      <Path d="M62 27 L68 12 L51 19 Z" fill="#6D28D9"/>
      <Circle cx="40" cy="44" r="27" fill={`url(#${id})`} stroke="#3B0764" strokeWidth="2"/>
      <Ellipse cx="40" cy="54" rx="16" ry="13" fill="#FAF7F2"/>
      <Circle cx="30" cy="36" r="10.5" fill="#F3EEFA" stroke="#4C1D95" strokeWidth="1.5"/>
      <Circle cx="50" cy="36" r="10.5" fill="#F3EEFA" stroke="#4C1D95" strokeWidth="1.5"/>
      <Path d="M39.5 36 H40.5" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round"/>
      <Circle cx="30" cy="36" r="9.5" fill="none" stroke="#F59E0B" strokeWidth="2"/>
      <Circle cx="50" cy="36" r="9.5" fill="none" stroke="#F59E0B" strokeWidth="2"/>
      {mood==='celebrate'?<>
        <Path d="M26 36 Q30 31 34 36" fill="none" stroke="#291D35" strokeWidth="2.6" strokeLinecap="round"/>
        <Path d="M46 36 Q50 31 54 36" fill="none" stroke="#291D35" strokeWidth="2.6" strokeLinecap="round"/>
      </>:mood==='calm'?<>
        <Path d="M26 35 Q30 39 34 35 M46 35 Q50 39 54 35" fill="none" stroke="#291D35" strokeWidth="2.6" strokeLinecap="round"/>
      </>:<>
        <Circle cx={30+pupilOffset} cy="36" r={mood==='curious'?4.7:4} fill="#291D35"/>
        <Circle cx={50+pupilOffset} cy="36" r={mood==='curious'?4.7:4} fill="#291D35"/>
        <Circle cx={31.5+pupilOffset} cy="34.5" r="1.5" fill="#FFFFFF"/>
        <Circle cx={51.5+pupilOffset} cy="34.5" r="1.5" fill="#FFFFFF"/>
      </>}
      <Path d="M36 42 L44 42 L40 48 Z" fill="#F59E0B" stroke="#B45309" strokeWidth="1"/>
      <Path d="M13 47 Q19 58 25 54" fill="none" stroke="#4C1D95" strokeWidth="4" strokeLinecap="round"/>
      <Path d="M67 47 Q61 58 55 54" fill="none" stroke="#4C1D95" strokeWidth="4" strokeLinecap="round"/>
      {(mood==='cheer'||mood==='celebrate')&&<Path d="M66 18 L68 23 L73 25 L68 27 L66 32 L64 27 L59 25 L64 23 Z" fill="#F59E0B"/>}
    </Svg>
  </Animated.View>;
}

export function MascotBubble({message,mood='cheer',action}){
  const {s:ts}=useTheme();
  return <View style={ts.mascotRow}>
    <Mascot size={56} mood={mood}/>
    <View style={ts.bubble}>
      <View style={ts.bubbleTail}/>
      <Text style={ts.bubbleTitle}>{DURI_NAME}</Text>
      <Text style={ts.bubbleText}>{message}</Text>
      {action}
    </View>
  </View>;
}

export function ProgressRing({size=96,stroke=9,progress=0,label='',sub=''}){
  const {s:ts}=useTheme();
  const id='ring'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const r=(size-stroke)/2;
  const circ=2*Math.PI*r;
  const clamped=Math.max(0,Math.min(100,progress));
  const offset=circ*(1-clamped/100);
  return <View style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
    <Svg width={size} height={size}>
      <Defs>
        <LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor="#FFC59E"/>
          <Stop offset="1" stopColor="#F59E0B"/>
        </LinearGradient>
      </Defs>
      <Circle cx={size/2} cy={size/2} r={r} stroke="rgba(255,255,255,0.22)" strokeWidth={stroke} fill="none"/>
      <Circle cx={size/2} cy={size/2} r={r} stroke={`url(#${id})`} strokeWidth={stroke} fill="none"
        strokeLinecap="round" strokeDasharray={`${circ} ${circ}`} strokeDashoffset={offset}
        transform={`rotate(-90 ${size/2} ${size/2})`}/>
    </Svg>
    <View style={StyleSheet.absoluteFill}>
      <View style={{flex:1,alignItems:'center',justifyContent:'center'}}>
        <Text style={ts.ringValue}>{label}</Text>
        {!!sub&&<Text style={ts.ringSub}>{sub}</Text>}
      </View>
    </View>
  </View>;
}

export function SetupArt({step=0}){
  const {c:tc,s:ts}=useTheme();
  const id='art'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  return <View style={ts.setupArtWrap} pointerEvents="none" accessibilityElementsHidden>
    <Svg width="100%" height="100%" viewBox="0 0 320 92">
      <Defs>
        <LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor={tc.heroFrom}/>
          <Stop offset="0.55" stopColor={tc.heroMid}/>
          <Stop offset="1" stopColor={tc.heroTo}/>
        </LinearGradient>
      </Defs>
      <Rect width="320" height="92" rx="22" fill={`url(#${id})`}/>
      <Circle cx="268" cy="20" r="44" fill="#FFC59E" fillOpacity="0.18"/>
      <Circle cx="290" cy="76" r="30" fill="#F3EEFA" fillOpacity="0.14"/>
      {Array.from({length:6},(_,i)=><Path key={i} d={`M ${150+i*15} 102 Q ${215+i*10} 55 ${252+i*12} -10`} fill="none" stroke="#F3EEFA" strokeOpacity="0.16" strokeWidth="1.2"/>)}
      {step==='theme'&&<>
        <Rect x="206" y="14" width="46" height="62" rx="11" fill="#FAF7F2" stroke="#D5C3ED" strokeWidth="2" transform="rotate(-6 229 45)"/>
        <Circle cx="229" cy="36" r="10" fill="#F59E0B"/>
        <Rect x="242" y="18" width="46" height="62" rx="11" fill="#1E162B" stroke="#C084FC" strokeWidth="2" transform="rotate(6 265 49)"/>
        <Path d="M268 34 A9 9 0 1 1 258 46 A7 7 0 0 0 268 34 Z" fill="#FFC59E"/>
      </>}
      {step===0&&<>
        <Rect x="218" y="12" width="48" height="60" rx="11" fill="#FAF7F2" fillOpacity="0.94" transform="rotate(-7 242 42)"/>
        <Rect x="234" y="18" width="48" height="60" rx="11" fill="#F3EEFA" fillOpacity="0.96" transform="rotate(6 258 48)"/>
        <Path d="M248 40 H270 M248 50 H264 M248 60 H268" stroke="#6B21A8" strokeWidth="2.4" strokeLinecap="round"/>
      </>}
      {step===1&&<>
        <Rect x="206" y="20" width="80" height="22" rx="11" fill="#FAF7F2" fillOpacity="0.94" transform="rotate(-5 246 31)"/>
        <Rect x="216" y="48" width="78" height="22" rx="11" fill="#FFC59E" fillOpacity="0.96" transform="rotate(5 255 59)"/>
        <Circle cx="224" cy="31" r="4" fill="#6B21A8"/>
        <Circle cx="234" cy="59" r="4" fill="#4C1D95"/>
      </>}
      {step===2&&<>
        <Circle cx="256" cy="46" r="28" fill="#FAF7F2" fillOpacity="0.18" stroke="#FFC59E" strokeWidth="3.5"/>
        <Path d="M256 28 V46 L269 53" stroke="#FAF7F2" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        <Circle cx="256" cy="46" r="4" fill="#FFC59E"/>
      </>}
      {step===3&&<>
        <Rect x="220" y="12" width="58" height="66" rx="11" fill="#FAF7F2" fillOpacity="0.96" transform="rotate(-4 249 45)"/>
        <Rect x="220" y="12" width="11" height="66" rx="4" fill="#4C1D95" transform="rotate(-4 249 45)"/>
        <Path d="M242 34 H268 M242 45 H264 M242 56 H258" stroke="#6B21A8" strokeWidth="2.4" strokeLinecap="round"/>
        <Circle cx="276" cy="18" r="10" fill="#FFC59E"/>
        <Path d="M271 18 L275 22 L282 14" stroke="#291D35" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
      </>}
    </Svg>
  </View>;
}

export function Button({title,onPress,primary,disabled,icon:Icon,quiet=false,style,selected,badge,hapticType='tap',textColor}){
  const {c:tc,s:ts}=useTheme();
  const [focus,setFocus]=useState(false);
  const color=textColor||(primary?'#FFFFFF':selected?tc.selectedInk:tc.plum);
  const chip=selected!==undefined;

  function handlePress(){
    if(hapticType==='pick')haptic.pick();
    else if(hapticType==='success')haptic.success();
    else if(hapticType==='theme')haptic.theme();
    else if(hapticType!=='none')haptic.tap();
    onPress?.();
  }

  return <Pressable accessibilityRole="button" accessibilityState={{disabled:!!disabled,selected}} disabled={disabled} onPress={handlePress}
    onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)}
    style={({pressed})=>[ts.button,quiet&&ts.quiet,primary&&ts.primary,chip&&ts.chip,selected&&ts.selected,style,focus&&ts.focus,disabled&&{opacity:.46},pressed&&(quiet?ts.pressedQuiet:ts.pressed)]}>
    {primary&&<SurfaceWash from={tc.plumBright} to={tc.plumEdge} strength={0.55} fade={0.9}/>}
    {Icon&&<Icon size={16} color={color} strokeWidth={2.2}/>}
    <Text style={[ts.btnText,{color}]}>{title}</Text>
    {badge!==undefined&&badge!==''&&badge!==null&&<View style={[ts.btnBadge,{backgroundColor:primary?'rgba(255,255,255,0.22)':selected?tc.plumBright:tc.lavender}]}>
      <Text style={[ts.btnBadgeText,{color:primary||selected?'#FFFFFF':tc.plum}]}>{badge}</Text>
    </View>}
  </Pressable>;
}

export function SubjectPill({subject,title,selected=false,badge,done=false,onPress,compact=false,style}){
  const {c:tc,dark,s:ts}=useTheme();
  const meta=subjectMeta(subject==='Tümü'?'+':subject,dark);
  const Icon=subject==='Tümü'?Layers:meta.Icon;
  const bg=selected?meta.bar:meta.tint;
  const border=selected?meta.bar:meta.edge;
  const lip=selected?meta.barLip:meta.lip;
  const fg=selected?'#FFFFFF':meta.accent;
  const wellBg=selected?'rgba(255,255,255,0.20)':(dark?'rgba(0,0,0,0.24)':'rgba(255,255,255,0.85)');

  return <Pressable accessibilityRole="button" accessibilityState={{selected}}
    onPress={()=>{haptic.pick();onPress?.();}}
    style={({pressed})=>[
      ts.duoPill,
      compact&&{minHeight:38,paddingHorizontal:9,borderRadius:15},
      {backgroundColor:bg,borderColor:border,borderBottomColor:lip},
      pressed&&ts.pressed,
      style
    ]}>
    <View style={[ts.duoIconWell,compact&&{width:20,height:20,borderRadius:7},{backgroundColor:wellBg}]}>
      <Icon size={compact?13:14} color={fg} strokeWidth={2.3}/>
    </View>
    <Text numberOfLines={1} style={[ts.duoTitle,{color:fg}]}>{title||subject}</Text>
    {(badge!==undefined&&badge!==null&&badge!=='')&&<View style={[ts.duoBadge,{backgroundColor:done?(selected?'rgba(255,255,255,0.26)':tc.emeraldSoft):(selected?'rgba(255,255,255,0.22)':(dark?'rgba(255,255,255,0.12)':'rgba(41,29,53,0.08)'))}]}>
      <Text style={[ts.duoBadgeText,{color:done?(selected?'#FFFFFF':tc.emeraldInk):fg}]}>{done&&typeof badge==='string'&&!badge.includes('✓')?`✓ ${badge}`:badge}</Text>
    </View>}
  </Pressable>;
}

export function CategoryChip({tag='',title,selected=false,badge,added=false,onPress,style}){
  const {c:tc,dark,s:ts}=useTheme();
  const meta=tagMeta(tag,dark);
  const Icon=meta.Icon;
  const bg=selected?meta.bar:meta.tint;
  const border=selected?meta.bar:meta.edge;
  const lip=selected?meta.barLip:meta.lip;
  const fg=selected?'#FFFFFF':meta.accent;
  const wellBg=selected?'rgba(255,255,255,0.22)':(dark?'rgba(0,0,0,0.24)':'rgba(255,255,255,0.86)');

  return <Pressable accessibilityRole="button" accessibilityState={{selected}}
    onPress={()=>{haptic.pick();onPress?.();}}
    style={({pressed})=>[
      ts.catPill,
      {backgroundColor:bg,borderColor:border,borderBottomColor:lip},
      pressed&&ts.pressed,
      style
    ]}>
    <View style={[ts.catIconWell,{backgroundColor:wellBg}]}>
      <Icon size={13} color={fg} strokeWidth={2.3}/>
    </View>
    <Text numberOfLines={1} style={[ts.duoTitle,{fontSize:13,color:fg}]}>{title||(tag||'Genel')}</Text>
    {added&&!badge&&<View style={[ts.duoBadge,{backgroundColor:selected?'rgba(255,255,255,0.24)':tc.emeraldSoft}]}>
      <Check size={11} color={selected?'#FFFFFF':tc.emeraldInk} strokeWidth={3}/>
    </View>}
    {badge!==undefined&&badge!==null&&badge!==''&&<View style={[ts.duoBadge,{backgroundColor:selected?'rgba(255,255,255,0.24)':(added?tc.emeraldSoft:(dark?'rgba(255,255,255,0.12)':'rgba(41,29,53,0.08)'))}]}>
      <Text style={[ts.duoBadgeText,{color:selected?'#FFFFFF':(added?tc.emeraldInk:fg)}]}>{badge}</Text>
    </View>}
  </Pressable>;
}

export function ThemeToggle({onToggle}){
  const {c:tc,dark,s:ts}=useTheme();
  const spin=useRef(new Animated.Value(1)).current;

  function trigger(){
    spin.setValue(0.84);
    Animated.spring(spin,{toValue:1,damping:12,stiffness:260,useNativeDriver:true}).start();
    haptic.theme();
    onToggle?.(dark?'light':'dark');
  }

  return <Pressable accessibilityRole="button" accessibilityLabel={dark?'Açık temaya geç':'Koyu temaya geç'}
    onPress={trigger}
    style={({pressed})=>[
      ts.themeBtn,
      dark&&{backgroundColor:tc.paperAlt,borderColor:tc.edge,borderBottomColor:tc.btnLip},
      pressed&&ts.pressed
    ]}>
    <Animated.View style={{transform:[{scale:spin}]}}>
      {dark?<Sun size={17} color={tc.apricot} strokeWidth={2.2}/>:<Moon size={16} color={tc.plum} strokeWidth={2.2}/>}
    </Animated.View>
  </Pressable>;
}

const BOOK_SILHOUETTE=[
  [-95.9,-19.3],[-93.8,-24.4],[-87.6,-31.3],[-81.4,-36.5],[-75.2,-40.6],[-69.0,-43.7],
  [-62.8,-46.5],[-56.6,-48.9],[-50.4,-50.6],[-44.2,-52.0],[-38.0,-53.0],[-31.8,-53.0],
  [-25.6,-52.3],[-19.4,-50.6],[-13.3,-47.8],[-7.1,-49.6],[-0.9,-50.6],[5.3,-51.3],
  [11.5,-51.6],[17.7,-53.0],[23.9,-55.8],[30.1,-57.8],[36.3,-59.9],[42.5,-61.3],
  [48.7,-62.3],[54.9,-63.0],[61.1,-63.7],[67.3,-63.7],[73.5,-64.0],[79.7,-64.0],
  [85.9,-62.7],[92.1,-59.9],[95.5,-39.6],[95.5,-37.5],[92.1,36.5],[85.9,41.0],
  [79.7,43.0],[73.5,44.1],[67.3,45.1],[61.1,46.1],[54.9,47.2],[48.7,47.8],
  [42.5,48.5],[36.3,48.2],[30.1,46.8],[23.9,46.8],[17.7,48.5],[11.5,50.6],
  [5.3,52.0],[-0.9,53.4],[-7.1,53.7],[-13.3,55.4],[-19.4,56.8],[-25.6,58.2],
  [-31.8,59.9],[-38.0,61.3],[-44.2,62.7],[-50.4,63.7],[-56.6,65.1],[-62.8,66.4],
  [-69.0,67.1],[-75.2,66.4],[-81.4,54.0],[-87.6,23.4],[-93.8,-9.6]
];

export function SplashPortal({onDone}){
  const dims=useWindowDimensions();
  const width=dims.width||400,height=dims.height||800;
  const S=Math.ceil(Math.max(width,height)*1.35);
  const bookW=Math.min(240,Math.round(Math.min(width,height)*0.56));
  const bookH=Math.round(bookW/1.4672);
  const k=bookW/200;

  const bookCoverOpacity=useRef(new Animated.Value(1)).current;
  const portalScale=useRef(new Animated.Value(1)).current;
  const portalOpacity=useRef(new Animated.Value(1)).current;
  const [markLoaded,setMarkLoaded]=useState(false);
  const [wordmarkLoaded,setWordmarkLoaded]=useState(false);
  const [assetTimeout,setAssetTimeout]=useState(false);
  const [laidOut,setLaidOut]=useState(false);
  const done=useRef(onDone);
  done.current=onDone;
  // A 30-unit circle fits inside the centered silhouette. Scale it past the screen corners.
  const revealScale=Math.max(2,Math.hypot(width,height)/(60*k)+1);
  const targetScale=useRef(revealScale);
  targetScale.current=revealScale;
  const ready=laidOut&&((markLoaded&&wordmarkLoaded)||assetTimeout);

  const {holePath,cutoutPath}=useMemo(()=>{
    const pts=BOOK_SILHOUETTE.map(([x,y])=>`${(x*k).toFixed(1)} ${(y*k).toFixed(1)}`);
    const inner=`M ${pts.join(' L ')} Z`;
    const half=S/2+20;
    const outer=`M ${-half} ${-half} H ${half} V ${half} H ${-half} Z`;
    return {holePath:inner,cutoutPath:`${outer} ${inner}`};
  },[S,k]);

  useEffect(()=>{
    const timer=setTimeout(()=>setAssetTimeout(true),850);
    return ()=>clearTimeout(timer);
  },[]);

  useEffect(()=>{
    if(!ready)return;
    let active=true;
    let transition;
    const animate=(value,toValue,duration,easing=Easing.out(Easing.quad))=>
      Animated.timing(value,{toValue,duration,easing,useNativeDriver:true,isInteraction:false});
    SplashScreen.hide();
    AccessibilityInfo.isReduceMotionEnabled().catch(()=>false).then(reduced=>{
      if(!active)return;
      const reveal=reduced?animate(portalOpacity,0,180):Animated.sequence([
        Animated.parallel([
          animate(portalScale,0.92,150),
          animate(bookCoverOpacity,0,220),
        ]),
        Animated.parallel([
          animate(portalScale,targetScale.current,560,Easing.in(Easing.exp)),
          Animated.sequence([Animated.delay(420),animate(portalOpacity,0,140)]),
        ]),
      ]);
      transition=Animated.sequence([Animated.delay(950),reveal]);
      transition.start(({finished})=>{if(active&&finished)done.current?.();});
    });
    return ()=>{active=false;transition?.stop();};
  },[ready,bookCoverOpacity,portalScale,portalOpacity]);

  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.splashHost}
    onLayout={({nativeEvent:{layout}})=>setLaidOut(layout.width>0&&layout.height>0)}>
    <Animated.View style={{
      width:S,height:S,left:(width-S)/2,top:(height-S)/2,position:'absolute',
      alignItems:'center',justifyContent:'center',
      opacity:portalOpacity,transform:[{scale:portalScale}]
    }}>
      <Svg width={S} height={S} viewBox={`${-S/2} ${-S/2} ${S} ${S}`} style={StyleSheet.absoluteFill}>
        <Path d={cutoutPath} fill="#6B21A8" fillRule="evenodd"/>
      </Svg>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{alignItems:'center',justifyContent:'center',opacity:bookCoverOpacity}]}>
        <Svg width={S} height={S} viewBox={`${-S/2} ${-S/2} ${S} ${S}`} style={StyleSheet.absoluteFill}>
          <Path d={holePath} fill="#6B21A8"/>
        </Svg>
        <Image source={require('../assets/book-mark.png')} fadeDuration={0} onLoadEnd={()=>setMarkLoaded(true)} style={{width:bookW,height:bookH}} resizeMode="contain"/>
        <Image source={require('../assets/brand-wordmark.png')} fadeDuration={0} onLoadEnd={()=>setWordmarkLoaded(true)}
          style={{position:'absolute',top:S/2+bookH/2+5,width:bookW*.8,height:bookW*.38,tintColor:'#FAF7F2'}} resizeMode="contain"/>
      </Animated.View>
    </Animated.View>
  </View>;
}

export function Mark({size=36}){
  const w=Math.round(size*1.47);
  return <Image source={require('../assets/book-mark.png')} style={{width:w,height:size}} resizeMode="contain" accessibilityLabel="DersPDF simgesi"/>;
}

export function BrandLockup({compact=false}){
  const {dark,s:ts}=useTheme();
  const bookH=compact?34:46,bookW=Math.round(bookH*1.47);
  const wordH=compact?30:40,wordW=Math.round(wordH*2.1);
  return <View style={ts.brandLockup}>
    <Image source={require('../assets/book-mark.png')} style={{width:bookW,height:bookH}} resizeMode="contain" accessibilityLabel="DersPDF kitap simgesi"/>
    <Image source={require('../assets/brand-wordmark.png')} style={{width:wordW,height:wordH,tintColor:dark?themes.dark.ink:undefined}} resizeMode="contain" accessibilityLabel="DersPDF"/>
  </View>;
}

export const COVER_THEMES=[
  {id:'pdf',label:'PDF Sayfası',from:'#F3EEFA',to:'#E6DCF6',spine:'#6B21A8',ink:'#291D35',chip:'#EDE3FA'},
  {id:'plum',label:'Mürdüm',from:'#7E22CE',to:'#3B0764',spine:'#FFC59E',ink:'#FAF7F2',chip:'rgba(255,255,255,0.18)'},
  {id:'apricot',label:'Şeftali',from:'#FFF1E6',to:'#F8CEB0',spine:'#9A3412',ink:'#431407',chip:'rgba(154,52,18,0.12)'},
  {id:'emerald',label:'Zümrüt',from:'#047857',to:'#064E3B',spine:'#6EE7B7',ink:'#FAF7F2',chip:'rgba(255,255,255,0.18)'},
  {id:'blue',label:'Safir',from:'#1D4ED8',to:'#1E3A8A',spine:'#93C5FD',ink:'#FAF7F2',chip:'rgba(255,255,255,0.18)'},
  {id:'rose',label:'Gül',from:'#BE185D',to:'#831843',spine:'#FBCFE8',ink:'#FAF7F2',chip:'rgba(255,255,255,0.18)'},
  {id:'amber',label:'Kehribar',from:'#FFFBEB',to:'#FDE68A',spine:'#B45309',ink:'#451A03',chip:'rgba(180,83,9,0.12)'}
];

export function BookCoverVisual({book,height=176,fillWidth=false,capturing=false,style}){
  const {c:tc,dark}=useTheme();
  const meta=subjectMeta(book?.subject||'',dark);
  const SubIcon=meta.Icon;
  const themeId=book?.cover_style||'pdf';
  const coverTheme=COVER_THEMES.find(t=>t.id===themeId)||COVER_THEMES[0];
  const hasRealPdf=(themeId==='pdf'||!themeId)&&!!book?.cover_uri;
  const sizeStyle=fillWidth?{width:'100%',aspectRatio:1/1.414}:{height,aspectRatio:1/1.414,maxWidth:'100%'};

  return <View style={[sizeStyle,{
    borderRadius:12,
    overflow:'hidden',
    backgroundColor:hasRealPdf?'#FFFFFF':coverTheme.from,
    borderWidth:1.5,
    borderColor:dark?'rgba(243,238,250,0.22)':'rgba(41,29,53,0.16)',
    boxShadow:dark?'0 8px 18px rgba(0,0,0,0.45)':'0 6px 14px rgba(41,29,53,0.16)',
    position:'relative'
  },style]}>
    {hasRealPdf?<>
      <Image source={{uri:book.cover_uri}} style={StyleSheet.absoluteFill} resizeMode="contain"/>
      <View pointerEvents="none" style={{position:'absolute',left:0,top:0,bottom:0,width:6,backgroundColor:meta.bar,opacity:0.9}}/>
      <View pointerEvents="none" style={{position:'absolute',left:6,top:0,bottom:0,width:1.5,backgroundColor:'rgba(0,0,0,0.16)'}}/>
    </>:<>
      <SurfaceWash from={coverTheme.from} to={coverTheme.to} strength={1} fade={1}/>
      <View pointerEvents="none" style={{position:'absolute',left:0,top:0,bottom:0,width:8,backgroundColor:themeId==='pdf'?meta.bar:coverTheme.spine}}/>
      <View style={{flex:1,paddingLeft:15,paddingRight:8,paddingVertical:10,justifyContent:'space-between'}}>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
          <View style={{width:30,height:30,borderRadius:10,backgroundColor:themeId==='pdf'?meta.tint:coverTheme.chip,alignItems:'center',justifyContent:'center'}}>
            <SubIcon size={16} color={themeId==='pdf'?meta.accent:coverTheme.ink} strokeWidth={2.2}/>
          </View>
        </View>
        <View style={{gap:4}}>
          <Text numberOfLines={4} style={{fontFamily:serif,fontSize:13,fontWeight:'700',lineHeight:17,color:themeId==='pdf'?'#291D35':coverTheme.ink}}>
            {(book?.name||'DersPDF').replace(/\.pdf$/i,'')}
          </Text>
          {capturing&&themeId==='pdf'&&<Text style={{fontSize:9.5,fontWeight:'800',color:meta.accent}}>Kapak hazırlanıyor…</Text>}
        </View>
      </View>
    </>}
    {/* Top badge: page indicator */}
    <View style={{position:'absolute',top:6,right:6,paddingHorizontal:6,paddingVertical:2,borderRadius:8,backgroundColor:'rgba(24,16,34,0.74)',borderWidth:1,borderColor:'rgba(255,255,255,0.20)'}}>
      <Text style={{color:'#FAF7F2',fontSize:9.5,fontWeight:'800',fontVariant:['tabular-nums']}}>S.{book?.page||1}</Text>
    </View>
    {themeId==='pdf'&&book?.cover_page>1&&book?.cover_uri&&<View style={{position:'absolute',bottom:6,right:6,paddingHorizontal:5,paddingVertical:2,borderRadius:7,backgroundColor:'rgba(24,16,34,0.68)'}}>
      <Text style={{color:tc.apricot,fontSize:8.5,fontWeight:'800'}}>Kapak {book.cover_page}</Text>
    </View>}
  </View>;
}

export function Cover({seed=0}){
  const {dark,s:ts}=useTheme();
  const colors=dark
    ?[['#392659','#D8B4FE'],['#4A2618','#FDBA74'],['#14382B','#6EE7B7']]
    :[['#E3D5F7','#4C1D95'],['#F9D5BE','#9A3412'],['#CDEBE0','#065F46']];
  const [paper,ink]=colors[seed%colors.length];
  return <View accessible={false} style={[ts.cover,{backgroundColor:paper,borderLeftColor:ink}]}><SurfaceWash from={dark?'#FFFFFF18':'#FFFFFF'} to={paper} strength={.45} fade={0}/><BookOpen color={ink} size={22} strokeWidth={1.8}/></View>;
}

export function HeroArt(){
  const {c:tc}=useTheme();
  const id='wash'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  return <Svg pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" width="100%" height="100%" preserveAspectRatio="xMaxYMid slice" viewBox="0 0 380 180" style={StyleSheet.absoluteFill}>
    <Defs><LinearGradient id={id} x1="0%" y1="100%" x2="100%" y2="0%"><Stop offset="0" stopColor={tc.heroFrom}/><Stop offset=".52" stopColor={tc.heroMid}/><Stop offset="1" stopColor={tc.heroTo}/></LinearGradient></Defs>
    <Rect width="380" height="180" fill={`url(#${id})`}/>
    <Circle cx="330" cy="24" r="78" fill="#FFC59E" fillOpacity="0.16"/>
    {Array.from({length:12},(_,i)=><Path key={i} d={`M ${189+i*5} 194 Q ${266+i*5} 164 ${284+i*5} 83 T ${405+i*5} -14`} fill="none" stroke="#F3EEFA" strokeOpacity=".18" strokeWidth="1.1"/>)}
  </Svg>;
}
