import React,{useState} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BookOpen, Check, Plus } from 'lucide-react-native';
import { applyPlusColors } from './plus-theme';
import { EntryMotion,themes,useTheme } from './ui';

const BACKGROUNDS=[
  {name:'Krem',color:'#FFE3B8'},{name:'Mint',color:'#BAEFD7'},{name:'Leylak',color:'#E5CDFF'},
];
const ACCENTS=[
  {name:'Mor',color:'#6B21A8'},{name:'Yeşil',color:'#147657'},{name:'Kiremit',color:'#AD402B'},
];

function ColorOptions({label,options,value,onChange,ink}){
  return <View style={styles.options}>
    <Text style={[styles.label,{color:ink}]}>{label}</Text>
    <View style={styles.row}>
      {options.map(option=><Pressable key={option.name} accessibilityRole="button"
        accessibilityLabel={label+' · '+option.name} accessibilityState={{selected:value===option.color}}
        onPress={()=>onChange(option.color)} style={[styles.swatch,{backgroundColor:option.color,borderColor:ink}]}>
        {value===option.color&&<Check color={label==='Arka plan'?'#2D2041':'#FFFFFF'} size={17}/>}
      </Pressable>)}
    </View>
  </View>;
}

function LibrarySample({sample}){
  const buttonInk=sample===themes.light?"#173508":"#FFFFFF";
  return (
    <View style={[styles.dashboard,{backgroundColor:sample.canvas,borderColor:sample.edge}]}>
      <View style={styles.header}>
        <BookOpen size={16} color={sample.plum}/>
        <Text style={[styles.title,{color:sample.ink}]}>Kitaplığım</Text>
        <View style={[styles.add,{backgroundColor:sample.plumBright,borderColor:sample.plumEdge}]}>
          <Plus size={13} color={buttonInk}/>
          <Text style={[styles.addText,{color:buttonInk}]}>PDF ekle</Text>
        </View>
      </View>
      <View style={styles.row}>
        {['Tümü','Matematik','Türkçe'].map((text,i)=><Text key={text} style={[styles.chip,{
          color:i===1?buttonInk:sample.plum,backgroundColor:i===1?sample.plumBright:sample.paper}]}>{text}</Text>)}
      </View>
      <View style={[styles.book,{backgroundColor:sample.paper,borderColor:sample.line}]}>
        <View style={[styles.cover,{backgroundColor:sample.violet}]}><BookOpen size={15} color={sample.plum}/></View>
        <View style={{flex:1}}>
          <Text style={[styles.label,{color:sample.ink}]}>Problemler</Text>
          <Text style={[styles.sub,{color:sample.muted}]}>Sayfa 12 / 20</Text>
          <View style={{height:5,borderRadius:4,backgroundColor:sample.violet,marginTop:6}}>
            <View style={{width:'60%',height:5,borderRadius:4,backgroundColor:sample.plumBright}}/>
          </View>
        </View>
      </View>
    </View>
  );
}

export function PlusThemeExample({onDarkSurface=false}){
  const {c}=useTheme();
  const [background,setBackground]=useState(BACKGROUNDS[0].color);
  const [accent,setAccent]=useState(ACCENTS[2].color);
  const [compare,setCompare]=useState(false);
  const [wide,setWide]=useState(false);
  const sample=applyPlusColors(themes.light,{background,accent});
  const ink=onDarkSurface?'#FFF1D1':c.ink;
  const original=compare&&!wide;
  return <View style={styles.section} onLayout={e=>setWide(e.nativeEvent.layout.width>=500)}>
    <View style={{flexDirection:'row',gap:10}}>
      {wide&&<View style={styles.column}>
        <Text style={[styles.caption,{color:ink}]}>Varsayılan</Text>
        <LibrarySample sample={themes.light}/>
      </View>}
      <View style={styles.column}>
        {wide?<Text style={[styles.caption,{color:ink}]}>Senin teman</Text>:
          <View style={styles.row}>
            {['Varsayılan','Senin teman'].map((title,i)=><Pressable key={title} accessibilityRole="tab"
              accessibilityState={{selected:original===(i===0)}} onPress={()=>setCompare(i===0)}
              style={[styles.tab,{backgroundColor:original===(i===0)?sample.plumBright:sample.paper}]}>
              <Text style={[styles.label,{color:original===(i===0)?'#FFF':sample.plum}]}>{title}</Text>
            </Pressable>)}
          </View>}
        <EntryMotion motionKey={original}>
          <LibrarySample sample={original?themes.light:sample}/>
        </EntryMotion>
      </View>
    </View>
    <View style={styles.controls}>
      <ColorOptions label="Arka plan" options={BACKGROUNDS} value={original?null:background}
        onChange={color=>{setCompare(false);setBackground(color);}} ink={ink}/>
      <ColorOptions label="Vurgu" options={ACCENTS} value={original?null:accent}
        onChange={color=>{setCompare(false);setAccent(color);}} ink={ink}/>
    </View>
    <Text style={{color:ink,fontSize:12,lineHeight:17}}>Bu bir önizleme. Plus ile Temalarım’dan birden fazla tema kaydedebilirsin.</Text>
  </View>;
}

const styles=StyleSheet.create({
  column:{flex:1,minWidth:0,gap:7},
  caption:{fontWeight:'900',fontSize:14,textAlign:'center'},
  tab:{flex:1,minHeight:42,justifyContent:'center',alignItems:'center',borderRadius:12},
  chip:{fontSize:11,fontWeight:'800',paddingHorizontal:7,paddingVertical:5,borderRadius:9},
  section:{gap:10},
  dashboard:{gap:8,borderRadius:14,borderWidth:1.5,padding:10},
  header:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:6},
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:5},
  title:{fontSize:15,fontWeight:'900',flex:1},
  add:{flexDirection:'row',alignItems:'center',gap:3,paddingHorizontal:7,paddingVertical:4,borderRadius:7,borderBottomWidth:2},
  addText:{color:'#FFFFFF',fontWeight:'800',fontSize:11},
  book:{flexDirection:'row',alignItems:'center',gap:8,borderRadius:9,borderWidth:1,padding:6},
  cover:{width:28,height:33,borderRadius:6,alignItems:'center',justifyContent:'center'},
  label:{fontSize:12,fontWeight:'800'},
  sub:{fontSize:10,marginTop:1},
  controls:{flexDirection:'row',gap:14,flexWrap:'wrap'},
  options:{gap:4,flexGrow:1},
  swatch:{width:44,height:44,borderRadius:11,borderWidth:1,alignItems:'center',justifyContent:'center'},
});
