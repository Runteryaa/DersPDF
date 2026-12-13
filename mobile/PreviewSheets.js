import React,{useEffect,useMemo,useRef,useState} from 'react';
import { FlatList, Image, KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg,{Path} from 'react-native-svg';
import { Button, EntryMotion, LiquidGlass, c, s } from './ui';
import { FONT_FAMILIES, NOTE_COLORS, SHAPE_COLORS } from './preview-model';
import { AlignCenter, AlignLeft, AlignRight, Bold, BookOpen, Check, FileText, Info, Italic, ListTree, Minus, Plus, Search, Trash2, Underline, X } from 'lucide-react-native';

export function SidebarDrawer({
  tab,setTab,onClose,page,total,thumbs,pageNumbers,onViewableItemsChanged,viewabilityConfig,
  onGoPage,docInfo,onGoDest,searchQuery,setSearchQuery,onSearch,searchResults,onPickSearchPage,annotationCount,bookName,insets
}){
  const [jumpInput,setJumpInput]=useState(String(page||1));
  useEffect(()=>{if(page)setJumpInput(String(page));},[page]);

  return <View style={[st.sidebarOverlay,{paddingTop:insets.top+8,paddingBottom:insets.bottom+8,paddingLeft:insets.left+8}]}>
    <LiquidGlass style={st.sidebarCard}>
      <View style={st.head}>
        <Text style={st.title}>Kenar Çubuğu</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Kenar çubuğunu kapat" onPress={onClose} style={st.iconClose}>
          <X size={17} color="#FAF5FF"/>
        </Pressable>
      </View>

      <View style={st.tabsRow}>
        {[
          {id:'thumbs',label:'Sayfalar',Icon:BookOpen},
          {id:'outline',label:'İçindekiler',Icon:ListTree},
          {id:'search',label:'Ara',Icon:Search},
          {id:'info',label:'Bilgi',Icon:Info}
        ].map(({id,label,Icon})=>{
          const sel=tab===id;
          return <Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:sel}}
            onPress={()=>setTab(id)} style={[st.tabBtn,sel&&st.tabBtnActive]}>
            <Icon size={14} color={sel?c.apricot:'#E2D6EA'}/>
            <Text style={[st.tabText,sel&&st.tabTextActive]}>{label}</Text>
          </Pressable>;
        })}
      </View>

      <EntryMotion motionKey={tab} style={{flex:1}}>
      {tab==='thumbs'&&<View style={{flex:1,gap:8}}>
        <View style={st.jumpRow}>
          <TextInput style={st.darkInput} keyboardType="number-pad" value={jumpInput} onChangeText={setJumpInput} placeholder="Sayfa" placeholderTextColor="#B5A3C4"
            onSubmitEditing={()=>{const n=parseInt(jumpInput,10);if(n>=1&&n<=total)onGoPage(n);}}/>
          <Pressable onPress={()=>{const n=parseInt(jumpInput,10);if(n>=1&&n<=total)onGoPage(n);}} style={st.goBtn}>
            <Text style={st.goBtnText}>Git</Text>
          </Pressable>
        </View>
        <FlatList
          data={pageNumbers}
          numColumns={2}
          keyExtractor={item=>String(item)}
          columnWrapperStyle={{gap:8}}
          contentContainerStyle={{gap:8,paddingBottom:12}}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          renderItem={({item})=>{
            const active=item===page;
            return <Pressable onPress={()=>onGoPage(item)} style={[st.sideThumb,active&&st.sideThumbActive]}>
              {thumbs[item]?<Image source={{uri:thumbs[item]}} style={{width:'100%',height:'100%'}} resizeMode="cover"/>:
              <View style={st.thumbFallback}><Text style={st.thumbFallbackTxt}>{item}</Text></View>}
              <View style={[st.thumbBadge,active&&st.thumbBadgeActive]}>
                <Text style={[st.thumbBadgeTxt,active&&{color:'#291D35'}]}>{item}</Text>
              </View>
            </Pressable>;
          }}
        />
      </View>}

      {tab==='outline'&&<ScrollView contentContainerStyle={{gap:6,paddingBottom:12}}>
        {!docInfo?.outline?.length?<Text style={st.muted}>Bu belgede içindekiler başlığı bulunmuyor.</Text>:
        docInfo.outline.map((o,idx)=><Pressable key={idx} onPress={()=>onGoDest(o.dest)} style={st.listRow}>
          <FileText size={14} color={c.apricot}/>
          <Text numberOfLines={2} style={st.listText}>{o.title}</Text>
        </Pressable>)}
      </ScrollView>}

      {tab==='search'&&<View style={{flex:1,gap:8}}>
        <View style={st.jumpRow}>
          <TextInput style={[st.darkInput,{flex:1}]} value={searchQuery} onChangeText={setSearchQuery} placeholder="Belgede ara…" placeholderTextColor="#B5A3C4" onSubmitEditing={onSearch}/>
          <Pressable onPress={onSearch} style={st.goBtn}><Text style={st.goBtnText}>Ara</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={{gap:6,paddingBottom:12}}>
          {searchResults===null?<Text style={st.muted}>Aramak istediğin kelimeyi yazıp Ara’ya bas.</Text>:
          !searchResults.length?<Text style={st.muted}>Eşleşme bulunamadı.</Text>:
          searchResults.map((res,i)=><Pressable key={`${res.page}-${i}`} onPress={()=>onPickSearchPage(res.page)} style={st.listRow}>
            <View style={{flex:1,gap:2}}>
              <Text style={st.resPage}>Sayfa {res.page}</Text>
              <Text numberOfLines={2} style={st.listText}>{res.snippet}</Text>
            </View>
          </Pressable>)}
        </ScrollView>
      </View>}

      {tab==='info'&&<ScrollView contentContainerStyle={{gap:10,paddingBottom:12}}>
        {[
          ['Dosya',bookName],
          ['Başlık',docInfo?.title||'—'],
          ['Yazar',docInfo?.author||'—'],
          ['Sayfa Sayısı',String(total||docInfo?.pages||0)],
          ['Sayfa Boyutu',docInfo?.width?`${docInfo.width} × ${docInfo.height} pt`:'—'],
          ['Not & Çizimler',`${annotationCount} öğe`],
          ['Oluşturucu',docInfo?.creator||'—']
        ].map(([k,v])=><View key={k} style={st.infoRow}>
          <Text style={st.muted}>{k}</Text>
          <Text style={st.infoVal}>{v}</Text>
        </View>)}
      </ScrollView>}
      </EntryMotion>
    </LiquidGlass>
  </View>;
}

export function TextBoxModal({draftItem,onSave,onCancel,onDelete}){
  const [text,setText]=useState(draftItem?.text||'');
  const [color,setColor]=useState(draftItem?.color||'#1f1b24');
  const [bg,setBg]=useState(draftItem?.bg||'#fffdf7');
  const [fontSize,setFontSize]=useState(draftItem?.fontSize||15);
  const [fontFamily,setFontFamily]=useState(draftItem?.fontFamily||'sans');
  const [align,setAlign]=useState(draftItem?.align||'left');
  const [bold,setBold]=useState(!!draftItem?.bold);
  const [italic,setItalic]=useState(!!draftItem?.italic);
  const [underline,setUnderline]=useState(!!draftItem?.underline);

  return <View style={st.modalBackdrop}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{width:'100%',maxWidth:460}}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={st.modalCard}>
        <View style={st.modalHead}>
          <Text style={s.field}>Metin Kutusu</Text>
          <Pressable onPress={onCancel} style={st.modalClose}><X size={18} color={c.plum}/></Pressable>
        </View>
        <TextInput style={[s.input,{minHeight:92,textAlignVertical:'top',color,backgroundColor:bg==='transparent'?'#FFFFFF':bg,fontSize:Math.min(22,fontSize),fontWeight:bold?'700':'400',fontStyle:italic?'italic':'normal',textAlign:align}]}
          multiline autoFocus placeholder="Metin yazın…" placeholderTextColor={c.muted} value={text} onChangeText={setText}/>

        <Text style={s.meta}>Metin Rengi</Text>
        <View style={s.row}>
          {SHAPE_COLORS.filter(x=>x.hex!=='transparent').map(sw=><Pressable key={sw.hex} onPress={()=>setColor(sw.hex)} style={[st.swatch,color===sw.hex&&st.swatchSel]}>
            <View style={[st.swatchDot,{backgroundColor:sw.hex}]}/>
          </Pressable>)}
        </View>

        <Text style={s.meta}>Kutu Arka Planı</Text>
        <View style={s.row}>
          {['transparent','#fffdf7','#f3eefa','#fef08a','#dbeafe'].map(b=><Pressable key={b} onPress={()=>setBg(b)} style={[st.swatch,bg===b&&st.swatchSel]}>
            <View style={[st.swatchDot,{backgroundColor:b==='transparent'?'#FFFFFF':b,borderStyle:b==='transparent'?'dashed':'solid'}]}/>
          </Pressable>)}
        </View>

        <View style={s.between}>
          <View style={s.row}>
            <Pressable onPress={()=>setFontSize(v=>Math.max(10,v-2))} style={st.miniBtn}><Minus size={15} color={c.plum}/></Pressable>
            <Text style={s.field}>{fontSize} pt</Text>
            <Pressable onPress={()=>setFontSize(v=>Math.min(36,v+2))} style={st.miniBtn}><Plus size={15} color={c.plum}/></Pressable>
          </View>
          <View style={s.row}>
            <Pressable onPress={()=>setBold(v=>!v)} style={[st.miniBtn,bold&&st.miniBtnSel]}><Bold size={15} color={c.plum}/></Pressable>
            <Pressable onPress={()=>setItalic(v=>!v)} style={[st.miniBtn,italic&&st.miniBtnSel]}><Italic size={15} color={c.plum}/></Pressable>
            <Pressable onPress={()=>setUnderline(v=>!v)} style={[st.miniBtn,underline&&st.miniBtnSel]}><Underline size={15} color={c.plum}/></Pressable>
          </View>
        </View>

        <View style={s.between}>
          <View style={s.row}>
            {FONT_FAMILIES.map(f=><Button key={f.id} title={f.label} selected={fontFamily===f.id} onPress={()=>setFontFamily(f.id)}/>)}
          </View>
          <View style={s.row}>
            {[['left',AlignLeft],['center',AlignCenter],['right',AlignRight]].map(([al,Ic])=><Pressable key={al} onPress={()=>setAlign(al)} style={[st.miniBtn,align===al&&st.miniBtnSel]}><Ic size={15} color={c.plum}/></Pressable>)}
          </View>
        </View>

        <View style={st.modalActions}>
          {!!onDelete&&<Button title="Sil" icon={Trash2} quiet onPress={onDelete}/>}
          <Button title="Vazgeç" quiet onPress={onCancel}/>
          <Button title="Uygula" icon={Check} primary onPress={()=>onSave({...draftItem,text:text.trim()||'Metin',color,bg,fontSize,fontFamily,align,bold,italic,underline})}/>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </View>;
}

export function NoteModal({draftItem,onSave,onCancel,onDelete}){
  const [text,setText]=useState(draftItem?.text||'');
  const [color,setColor]=useState(draftItem?.color||'#fef08a');
  return <View style={st.modalBackdrop}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{width:'100%',maxWidth:420}}>
      <View style={st.modalCard}>
        <View style={st.modalHead}>
          <Text style={s.field}>Yapışkan Not</Text>
          <Pressable onPress={onCancel} style={st.modalClose}><X size={18} color={c.plum}/></Pressable>
        </View>
        <TextInput style={[s.input,{minHeight:100,textAlignVertical:'top',backgroundColor:color}]} multiline autoFocus placeholder="Notunuzu yazın…" placeholderTextColor={c.muted} value={text} onChangeText={setText}/>
        <View style={s.row}>
          {NOTE_COLORS.map(sw=><Pressable key={sw.hex} onPress={()=>setColor(sw.hex)} style={[st.swatch,color===sw.hex&&st.swatchSel]}>
            <View style={[st.swatchDot,{backgroundColor:sw.hex}]}/>
          </Pressable>)}
        </View>
        <View style={st.modalActions}>
          {!!onDelete&&<Button title="Sil" icon={Trash2} quiet onPress={onDelete}/>}
          <Button title="Vazgeç" quiet onPress={onCancel}/>
          <Button title="Kaydet" icon={Check} primary onPress={()=>onSave({...draftItem,text:text.trim()||'Not',color})}/>
        </View>
      </View>
    </KeyboardAvoidingView>
  </View>;
}

function strokesToSvgPath(strokes,w,h){
  return (strokes||[]).map(st=>{
    if(!st.length)return '';
    return 'M '+st.map(p=>`${(p[0]*w).toFixed(1)} ${(p[1]*h).toFixed(1)}`).join(' L ');
  }).join(' ');
}

export function SignatureModal({signatures,onSaveNew,onInsert,onDelete,onClose}){
  const [strokes,setStrokes]=useState([]);
  const [padSize,setPadSize]=useState({w:300,h:150});
  const activeRef=useRef(null);
  const padRef=useRef({w:300,h:150});
  padRef.current=padSize;

  const pan=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onMoveShouldSetPanResponder:()=>true,
    onPanResponderGrant:e=>{
      const {locationX,locationY}=e.nativeEvent;
      const nx=Math.max(0,Math.min(1,locationX/Math.max(1,padRef.current.w)));
      const ny=Math.max(0,Math.min(1,locationY/Math.max(1,padRef.current.h)));
      activeRef.current=[[nx,ny]];
      setStrokes(prev=>[...prev,activeRef.current]);
    },
    onPanResponderMove:e=>{
      if(!activeRef.current)return;
      const {locationX,locationY}=e.nativeEvent;
      const nx=Math.max(0,Math.min(1,locationX/Math.max(1,padRef.current.w)));
      const ny=Math.max(0,Math.min(1,locationY/Math.max(1,padRef.current.h)));
      activeRef.current.push([nx,ny]);
      setStrokes(prev=>[...prev.slice(0,-1),[...activeRef.current]]);
    },
    onPanResponderRelease:()=>{activeRef.current=null;},
    onPanResponderTerminate:()=>{activeRef.current=null;}
  }),[]);

  const previewPath=strokesToSvgPath(strokes,padSize.w,padSize.h);

  return <View style={st.modalBackdrop}>
    <ScrollView contentContainerStyle={st.modalCard} style={{width:'100%',maxWidth:480,maxHeight:'90%'}}>
      <View style={st.modalHead}>
        <Text style={s.field}>İmzalar</Text>
        <Pressable onPress={onClose} style={st.modalClose}><X size={18} color={c.plum}/></Pressable>
      </View>

      <Text style={s.meta}>Yeni imza çiz (fare, parmak veya kalem ile):</Text>
      <View style={st.sigPad} onLayout={e=>setPadSize({w:e.nativeEvent.layout.width,h:e.nativeEvent.layout.height})} {...pan.panHandlers}>
        <Svg width="100%" height="100%">
          {!!previewPath&&<Path d={previewPath} stroke="#1f1b24" strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round"/>}
        </Svg>
        <View pointerEvents="none" style={st.sigBaseline}/>
      </View>

      <View style={s.between}>
        <Button title="Temizle" quiet onPress={()=>setStrokes([])}/>
        <Button title="İmzayı Kaydet ve Ekle" icon={Check} primary disabled={!strokes.length} onPress={()=>{
          const aspect=padSize.w/Math.max(1,padSize.h);
          onSaveNew(strokes,aspect);
          setStrokes([]);
        }}/>
      </View>

      {signatures.length>0&&<View style={{gap:8,marginTop:6}}>
        <Text style={s.meta}>Kayıtlı İmzalar (eklemek için dokun)</Text>
        {signatures.map(sig=>{
          let parsed=[];
          try{parsed=JSON.parse(sig.data);}catch{}
          const d=strokesToSvgPath(parsed,140,60);
          return <View key={sig.id} style={st.savedSigRow}>
            <Pressable onPress={()=>onInsert(parsed,2.3)} style={st.savedSigPreview}>
              <Svg width={140} height={60}>{!!d&&<Path d={d} stroke="#1f1b24" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round"/>}</Svg>
            </Pressable>
            <Pressable onPress={()=>onDelete(sig.id)} style={st.miniBtn}><Trash2 size={16} color="#9D174D"/></Pressable>
          </View>;
        })}
      </View>}
    </ScrollView>
  </View>;
}

const st=StyleSheet.create({
  sidebarOverlay:{position:'absolute',top:0,bottom:0,left:0,width:292,maxWidth:'86%',zIndex:40},
  sidebarCard:{flex:1,borderRadius:24,padding:12,gap:10},
  head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  title:{color:'#FAF5FF',fontSize:15,fontWeight:'800'},
  iconClose:{width:34,height:34,borderRadius:17,backgroundColor:'rgba(255,255,255,0.12)',alignItems:'center',justifyContent:'center'},
  tabsRow:{flexDirection:'row',gap:4},
  tabBtn:{flex:1,paddingVertical:7,paddingHorizontal:4,borderRadius:12,alignItems:'center',gap:3,backgroundColor:'rgba(255,255,255,0.08)'},
  tabBtnActive:{backgroundColor:'rgba(107,33,168,0.75)',borderWidth:1,borderColor:'rgba(255,197,158,0.65)'},
  tabText:{color:'#D8C7E6',fontSize:10,fontWeight:'700'},
  tabTextActive:{color:'#FAF5FF'},
  jumpRow:{flexDirection:'row',gap:6,alignItems:'center'},
  darkInput:{minWidth:64,height:38,borderRadius:11,paddingHorizontal:10,backgroundColor:'rgba(255,255,255,0.12)',color:'#FAF5FF',fontSize:13,borderWidth:1,borderColor:'rgba(255,255,255,0.18)'},
  goBtn:{height:38,paddingHorizontal:12,borderRadius:11,backgroundColor:c.apricot,justifyContent:'center'},
  goBtnText:{color:'#291D35',fontSize:12,fontWeight:'800'},
  sideThumb:{flex:1,height:112,borderRadius:8,overflow:'hidden',backgroundColor:'#FAF8F5',borderWidth:2,borderColor:'transparent'},
  sideThumbActive:{borderColor:c.apricot},
  thumbFallback:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#EFE7F4'},
  thumbFallbackTxt:{color:c.plum,fontWeight:'700'},
  thumbBadge:{position:'absolute',bottom:4,alignSelf:'center',backgroundColor:'#261D30C8',paddingHorizontal:7,paddingVertical:1,borderRadius:8},
  thumbBadgeActive:{backgroundColor:c.apricot},
  thumbBadgeTxt:{color:'#FAF5FF',fontSize:10,fontWeight:'700'},
  muted:{color:'#D8C7E6',fontSize:12,lineHeight:18},
  listRow:{flexDirection:'row',alignItems:'center',gap:8,padding:9,borderRadius:12,backgroundColor:'rgba(255,255,255,0.08)'},
  listText:{color:'#FAF5FF',fontSize:12,fontWeight:'600',flexShrink:1},
  resPage:{color:c.apricot,fontSize:11,fontWeight:'800'},
  infoRow:{paddingBottom:8,borderBottomWidth:1,borderColor:'rgba(255,255,255,0.12)',gap:2},
  infoVal:{color:'#FAF5FF',fontSize:13,fontWeight:'600'},
  modalBackdrop:{...StyleSheet.absoluteFill,backgroundColor:'rgba(20,12,30,0.68)',alignItems:'center',justifyContent:'center',padding:16,zIndex:60},
  modalCard:{width:'100%',borderRadius:24,backgroundColor:c.paper,borderWidth:1.5,borderBottomWidth:4,borderColor:c.line,borderBottomColor:c.edge,padding:16,gap:12},
  modalHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  modalClose:{width:36,height:36,borderRadius:18,backgroundColor:c.lavender,alignItems:'center',justifyContent:'center'},
  swatch:{width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:'transparent'},
  swatchSel:{borderColor:c.plum,backgroundColor:c.violet},
  swatchDot:{width:22,height:22,borderRadius:11,borderWidth:1,borderColor:'rgba(77,48,96,0.28)'},
  miniBtn:{minWidth:36,height:36,paddingHorizontal:8,borderRadius:12,backgroundColor:c.lavender,borderWidth:1,borderBottomWidth:3,borderColor:c.edge,alignItems:'center',justifyContent:'center'},
  miniBtnSel:{backgroundColor:c.violet,borderColor:c.plum},
  modalActions:{flexDirection:'row',justifyContent:'flex-end',flexWrap:'wrap',gap:8,paddingTop:4},
  sigPad:{height:150,borderRadius:18,backgroundColor:'#FFFFFF',borderWidth:1.5,borderColor:c.edge,overflow:'hidden',position:'relative'},
  sigBaseline:{position:'absolute',left:18,right:18,bottom:34,height:1,backgroundColor:'rgba(107,33,168,0.2)'},
  savedSigRow:{flexDirection:'row',alignItems:'center',gap:10,padding:8,borderRadius:16,backgroundColor:c.lavender,borderWidth:1.5,borderBottomWidth:3,borderColor:c.edge},
  savedSigPreview:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#FFFFFF',borderRadius:10,paddingVertical:4}
});
