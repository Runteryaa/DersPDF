import React from 'react';
import { Circle, G, Path, Rect } from 'react-native-svg';

// Duri'nin kıyafetleri. Çizimler Duri ile aynı 80x80 görünüm kutusundadır.
export const DURI_SLOTS=[
  {id:'head',label:'Şapka'},
  {id:'eyes',label:'Gözlük'},
  {id:'neck',label:'Boyun'}
];

export const DURI_ITEMS=[
  {id:'beanie',slot:'head',name:'Bere',price:90},
  {id:'grad',slot:'head',name:'Mezuniyet şapkası',price:150},
  {id:'cap',slot:'head',name:'Kep',price:110},
  {id:'partyHat',slot:'head',name:'Parti şapkası',price:80},
  {id:'flowers',slot:'head',name:'Çiçek tacı',price:130},
  {id:'headphones',slot:'head',name:'Kulaklık',price:200},
  {id:'crown',slot:'head',name:'Altın taç',price:400,plus:true},
  {id:'glasses',slot:'eyes',name:'Gözlük',price:70},
  {id:'thickGlasses',slot:'eyes',name:'Kalın çerçeveli gözlük',price:90},
  {id:'shades',slot:'eyes',name:'Güneş gözlüğü',price:160,plus:true},
  {id:'monocle',slot:'eyes',name:'Monokl',price:220,plus:true},
  {id:'scarf',slot:'neck',name:'Atkı',price:60},
  {id:'bowtie',slot:'neck',name:'Papyon',price:40},
  {id:'bandana',slot:'neck',name:'Bandana',price:70},
  {id:'medal',slot:'neck',name:'Madalya',price:90}
];

export const itemById=id=>DURI_ITEMS.find(i=>i.id===id)||null;

export function Accessory({id}){
  switch(id){
    case 'beanie':return <G>
      <Path d="M23 24Q23 6 40 6Q57 6 57 24Z" fill="#1CB0F6" stroke="#1481B8" strokeWidth="1.4"/>
      <Rect x="21" y="21" width="38" height="7" rx="3.5" fill="#58CC02" stroke="#46A302" strokeWidth="1.2"/>
      <Circle cx="40" cy="5" r="4" fill="#FFFFFF" stroke="#CFC0E3" strokeWidth="1"/>
    </G>;
    case 'grad':return <G>
      <Path d="M27 16V25Q40 31 53 25V16" fill="#3B2F4A" stroke="#26202E" strokeWidth="1"/>
      <Path d="M40 5L68 14L40 23L12 14Z" fill="#2B2233" stroke="#1A1522" strokeWidth="1.2" strokeLinejoin="round"/>
      <Path d="M62 15.5V28" stroke="#FFC83D" strokeWidth="1.6"/>
      <Circle cx="62" cy="29" r="2.2" fill="#FFC83D"/>
    </G>;
    case 'crown':return <G>
      <Path d="M25 21L27 7L34 14L40 4L46 14L53 7L55 21Z" fill="#FFC83D" stroke="#B45309" strokeWidth="1.4" strokeLinejoin="round"/>
      <Circle cx="40" cy="15" r="2" fill="#FF4FA3"/><Circle cx="31.5" cy="17" r="1.5" fill="#1CB0F6"/><Circle cx="48.5" cy="17" r="1.5" fill="#58CC02"/>
    </G>;
    case 'glasses':return <G>
      <Circle cx="30" cy="36" r="11.2" fill="none" stroke="#26202E" strokeWidth="1.9"/>
      <Circle cx="50" cy="36" r="11.2" fill="none" stroke="#26202E" strokeWidth="1.9"/>
      <Path d="M41.2 35Q40 33.2 38.8 35M18.8 34L13.5 32M61.2 34L66.5 32" stroke="#26202E" strokeWidth="1.7" strokeLinecap="round" fill="none"/>
    </G>;
    case 'shades':return <G>
      <Path d="M18.5 30H41.5V38Q41.5 46.5 30 46.5Q18.5 46.5 18.5 38Z" fill="#1A1522" fillOpacity="0.93"/>
      <Path d="M38.5 30H61.5V38Q61.5 46.5 50 46.5Q38.5 46.5 38.5 38Z" fill="#1A1522" fillOpacity="0.93"/>
      <Path d="M41.5 31.5H38.5M18.5 31L13.5 29.5M61.5 31L66.5 29.5" stroke="#1A1522" strokeWidth="2" strokeLinecap="round"/>
      <Path d="M22 33L26 33M54 33L58 33" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round"/>
    </G>;
    case 'scarf':return <G>
      <Path d="M16.5 50.5Q40 60.5 63.5 50.5L64 57.5Q40 68 16 57.5Z" fill="#FF4FA3" stroke="#C81E7D" strokeWidth="1.3" strokeLinejoin="round"/>
      <Path d="M49 60.5L55 70L45.5 69Z" fill="#FF4FA3" stroke="#C81E7D" strokeWidth="1.2" strokeLinejoin="round"/>
      <Path d="M25 55.5L26 61M34 58.5L35 64" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round"/>
    </G>;
    case 'bowtie':return <G>
      <Path d="M40 56L29 50.5V61.5Z" fill="#DC2626" stroke="#9B1C1C" strokeWidth="1.2" strokeLinejoin="round"/>
      <Path d="M40 56L51 50.5V61.5Z" fill="#DC2626" stroke="#9B1C1C" strokeWidth="1.2" strokeLinejoin="round"/>
      <Circle cx="40" cy="56" r="2.6" fill="#9B1C1C"/>
    </G>;
    case 'cap':return <G>
      <Path d="M24 22Q24 8 40 8Q56 8 56 22Z" fill="#FF7A45" stroke="#C2410C" strokeWidth="1.3"/>
      <Path d="M22 21H56Q62 22 60 25Q52 27 40 26H24Q20 25 22 21Z" fill="#E0560F" stroke="#C2410C" strokeWidth="1.1" strokeLinejoin="round"/>
      <Circle cx="40" cy="8.5" r="1.8" fill="#FFFFFF"/>
    </G>;
    case 'partyHat':return <G>
      <Path d="M40 2L52 26H28Z" fill="#A78BFA" stroke="#6D28D9" strokeWidth="1.2" strokeLinejoin="round"/>
      <Path d="M34 16H46M31 22H49" stroke="#FFC83D" strokeWidth="2" strokeLinecap="round"/>
      <Circle cx="40" cy="2" r="3" fill="#FFC83D" stroke="#B45309" strokeWidth="0.8"/>
    </G>;
    case 'flowers':return <G>
      <Path d="M19 24Q40 13 61 24" fill="none" stroke="#58CC02" strokeWidth="3" strokeLinecap="round"/>
      <Circle cx="25" cy="19" r="3.4" fill="#FF4FA3"/><Circle cx="25" cy="19" r="1.2" fill="#FFF3B0"/>
      <Circle cx="40" cy="14.5" r="3.8" fill="#FFC83D"/><Circle cx="40" cy="14.5" r="1.3" fill="#FFFFFF"/>
      <Circle cx="55" cy="19" r="3.4" fill="#1CB0F6"/><Circle cx="55" cy="19" r="1.2" fill="#FFF3B0"/>
    </G>;
    case 'headphones':return <G>
      <Path d="M18 40Q18 13 40 13Q62 13 62 40" fill="none" stroke="#26202E" strokeWidth="3" strokeLinecap="round"/>
      <Rect x="12" y="35" width="9" height="15" rx="4" fill="#FF4FA3" stroke="#26202E" strokeWidth="1.3"/>
      <Rect x="59" y="35" width="9" height="15" rx="4" fill="#FF4FA3" stroke="#26202E" strokeWidth="1.3"/>
    </G>;
    case 'thickGlasses':return <G>
      <Rect x="16" y="27" width="22" height="17" rx="5" fill="#FFFFFF" fillOpacity="0.18" stroke="#26202E" strokeWidth="3.2"/>
      <Rect x="42" y="27" width="22" height="17" rx="5" fill="#FFFFFF" fillOpacity="0.18" stroke="#26202E" strokeWidth="3.2"/>
      <Path d="M38 33.5H42M16 31L12.5 29M64 31L67.5 29" stroke="#26202E" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
    </G>;
    case 'monocle':return <G>
      <Circle cx="50" cy="36" r="11" fill="#FFFFFF" fillOpacity="0.18" stroke="#FFC83D" strokeWidth="2.4"/>
      <Path d="M61 44Q67 52 63 63" fill="none" stroke="#FFC83D" strokeWidth="1.5" strokeLinecap="round"/>
    </G>;
    case 'bandana':return <G>
      <Path d="M17 50.5Q40 59 63 50.5Q61.5 57 40 67Q18.5 57 17 50.5Z" fill="#1CB0F6" stroke="#1481B8" strokeWidth="1.2" strokeLinejoin="round"/>
      <Circle cx="29" cy="55.5" r="1.2" fill="#FFFFFF"/><Circle cx="51" cy="55.5" r="1.2" fill="#FFFFFF"/><Circle cx="40" cy="61" r="1.2" fill="#FFFFFF"/>
    </G>;
    case 'medal':return <G>
      <Path d="M31.5 50L40 58L48.5 50" fill="none" stroke="#2563EB" strokeWidth="3" strokeLinejoin="round"/>
      <Circle cx="40" cy="61.5" r="5.5" fill="#FFC83D" stroke="#B45309" strokeWidth="1.2"/>
      <Circle cx="40" cy="61.5" r="2.2" fill="#FFF3B0"/>
    </G>;
    default:return null;
  }
}
