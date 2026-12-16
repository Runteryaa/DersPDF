import React,{useId} from 'react';
import Svg,{Circle,Defs,Ellipse,G,LinearGradient,Path,Rect,Stop} from 'react-native-svg';

// Yalnızca Plus ekranı için Duri. Duri'nin genel kimliğini (mor baykuş, altın göz halkaları,
// krem göbek, kep, kitap ve kalem) korur; uygulamanın diğer yerlerindeki Duri'ye dokunmaz.
export function PlusDuri({size=200,pose='home',blink=false}){
  const uid=useId().replace(/[^a-zA-Z0-9]/g,'');
  const body=`pb${uid}`, belly=`pl${uid}`, ring=`pr${uid}`, feet=`pf${uid}`, cap=`pc${uid}`, pen=`pp${uid}`, book=`pn${uid}`;
  const gaze=pose==='paid'?-2.5:pose==='rewards'?2.5:0;
  const greeting=pose==='greet';
  const pencilTurn=pose==='rewards'?52:pose==='paid'?-21:greeting?36:24;
  return <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <LinearGradient id={body} x1="10%" y1="0%" x2="85%" y2="100%">
        <Stop offset="0" stopColor="#B38CFF"/>
        <Stop offset="0.45" stopColor="#7C3FD3"/>
        <Stop offset="1" stopColor="#3B1270"/>
      </LinearGradient>
      <LinearGradient id={belly} x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#FFFFFF"/>
        <Stop offset="1" stopColor="#E9D5F7"/>
      </LinearGradient>
      <LinearGradient id={ring} x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0" stopColor="#FFE58A"/>
        <Stop offset="0.5" stopColor="#F5B42E"/>
        <Stop offset="1" stopColor="#B7791F"/>
      </LinearGradient>
      <LinearGradient id={feet} x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#FCD34D"/>
        <Stop offset="1" stopColor="#B45309"/>
      </LinearGradient>
      <LinearGradient id={cap} x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0" stopColor="#3B3F4F"/>
        <Stop offset="1" stopColor="#0B0D14"/>
      </LinearGradient>
      <LinearGradient id={pen} x1="0%" y1="0%" x2="100%" y2="0%">
        <Stop offset="0" stopColor="#FDE68A"/>
        <Stop offset="1" stopColor="#D97706"/>
      </LinearGradient>
      <LinearGradient id={book} x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0" stopColor="#D97706"/>
        <Stop offset="1" stopColor="#7C2D12"/>
      </LinearGradient>
    </Defs>

    {/* zemin gölgesi */}
    <Ellipse cx="40" cy="75" rx="23" ry="3.4" fill="#2E1065" fillOpacity="0.35"/>

    {/* sol kanat (arkada, gövdenin altında) */}
    <Path d="M14 40C8 46 9 56 15 58C18 52 19 46 17 40Z" fill="#6D28D9" stroke="#3B1270" strokeWidth="1.2"/>

    {/* ayaklar */}
    <Path d="M24 68Q21 71 25 73H34Q38 73 36 69M56 68Q59 71 55 73H46Q42 73 44 69"
      stroke="#92400E" strokeWidth="1.3" fill={`url(#${feet})`}/>

    {/* kulak tüyleri ve kep ayağı */}
    <Path d="M18 27L13 13Q21 13 29 20M62 27L67 13Q59 13 51 20" fill="#6D28D9" stroke="#3B1270" strokeWidth="1.5" strokeLinejoin="round"/>

    {/* gövde */}
    <Path d="M13.5 44C13.5 25 26 17 40 17S66.5 25 66.5 44C66.5 63 55 71 40 71S13.5 63 13.5 44Z"
      fill={`url(#${body})`} stroke="#3B1270" strokeWidth="2"/>
    {/* ışık yansıması ve kenar ışığı */}
    <Path d="M22 30Q27 21 38 20" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2.4" strokeLinecap="round" fill="none"/>
    <Path d="M60 40Q63 52 56 63" stroke="#C4B5FD" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" fill="none"/>

    {/* krem göbek */}
    <Ellipse cx="40" cy="55" rx="16.5" ry="12.6" fill={`url(#${belly})`}/>
    <Path d="M33 56Q35 58 37 56M43 56Q45 58 47 56M38 61Q40 63 42 61"
      stroke="#A78BFA" strokeWidth="1.3" strokeLinecap="round" fill="none"/>

    {/* yanaklar */}
    <Ellipse cx="23.1" cy="45.2" rx="3.6" ry="1.9" fill="#F9A8D4" fillOpacity="0.8"/>
    <Ellipse cx="56.9" cy="45.2" rx="3.6" ry="1.9" fill="#F9A8D4" fillOpacity="0.8"/>

    {/* gözler: altın halka, beyaz iç, koyu bebek ve iki parıltı */}
    <Circle cx="30" cy="36" r="9.6" fill="#FFFDF7" stroke={`url(#${ring})`} strokeWidth="2.2"/>
    <Circle cx="50" cy="36" r="9.6" fill="#FFFDF7" stroke={`url(#${ring})`} strokeWidth="2.2"/>
    {blink?<Path d="M24 37Q30 42 36 37M44 37Q50 42 56 37" fill="none" stroke="#43245B" strokeWidth="2" strokeLinecap="round"/>:
      <G transform={`translate(${gaze} 0)`}>
        <Circle cx="30.4" cy="36.4" r="4.3" fill="#291D35"/>
        <Circle cx="50.4" cy="36.4" r="4.3" fill="#291D35"/>
        <Circle cx="31.9" cy="34.7" r="1.4" fill="#FFFFFF"/>
        <Circle cx="51.9" cy="34.7" r="1.4" fill="#FFFFFF"/>
        <Circle cx="29.2" cy="38" r="0.6" fill="#FFFFFF" fillOpacity="0.8"/>
        <Circle cx="49.2" cy="38" r="0.6" fill="#FFFFFF" fillOpacity="0.8"/>
      </G>}

    {/* gaga */}
    {greeting&&<Path d="M37 44Q40 51 43 44Z" fill="#A35327" stroke="#B45309" strokeWidth="1.2"/>}
    <Path d="M36.5 42.8Q40 41.6 43.5 42.8L40 48Z" fill="#FBB94C" stroke="#B45309" strokeWidth="0.9" strokeLinejoin="round"/>

    {/* sağ kanat, kalemi tutan el */}
    <Path d="M66 40C72 46 71 56 65 58C62 52 61 46 63 40Z" fill="#6D28D9" stroke="#3B1270" strokeWidth="1.2"/>

    {/* defter: sol kanadın altında */}
    <G transform={greeting?'translate(-1 -5) rotate(-18 14 62)':'rotate(-8 14 62)'}>
      <Rect x="6" y="54" width="15" height="19" rx="2" fill={`url(#${book})`} stroke="#431407" strokeWidth="1"/>
      <Rect x="8" y="56" width="11" height="15" rx="1" fill="#FFF7ED"/>
      <Path d="M10 60H19M10 63H19M10 66H17" stroke="#FDBA74" strokeWidth="0.9"/>
    </G>

    {/* kalem: sağ kanadın yanında, yukarı doğru */}
    <G transform={`rotate(${pencilTurn} 66 50)`}>
      <Rect x="63.5" y="26" width="5" height="26" rx="1" fill={`url(#${pen})`} stroke="#92400E" strokeWidth="0.8"/>
      <Path d="M63.5 26H68.5L66 20Z" fill="#FDE68A" stroke="#92400E" strokeWidth="0.8" strokeLinejoin="round"/>
      <Path d="M65.2 21.6L66 20L66.8 21.6Z" fill="#292524"/>
      <Rect x="63.5" y="50" width="5" height="3" fill="#F472B6"/>
    </G>

    {/* kep: plaket, kaide ve püskül */}
    <Path d="M40 6L60 15L40 24L20 15Z" fill={`url(#${cap})`} stroke="#000000" strokeWidth="1.1" strokeLinejoin="round"/>
    <Path d="M40 8L55 14.5" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="1" strokeLinecap="round"/>
    <Path d="M28 19V27Q40 31 52 27V19L40 24Z" fill="#111827" stroke="#000000" strokeWidth="0.9" strokeLinejoin="round"/>
    <G transform={`rotate(${gaze*5} 60 15)`}>
      <Path d="M60 15V27" stroke="#FCD34D" strokeWidth="1.3" strokeLinecap="round"/>
      <Circle cx="60" cy="28.5" r="2" fill="#FBBF24" stroke="#92400E" strokeWidth="0.7"/>
    </G>
  </Svg>;
}
