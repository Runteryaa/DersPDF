import React,{useEffect,useState} from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, ChevronLeft, X } from 'lucide-react-native';
import { Button, EntryMotion, Mascot, useTheme } from './ui';

// Okuyucu turu, ana ekran turundan (duriTourVersion) ayrı bir ayarda saklanır.
export const READER_TOUR_VERSION=3;
export const READER_TOUR_SETTING='readerTourVersion';

// ui.mode: 'top' = Araçlar çubuğu + alt sayfa çubuğu, 'tray' = kalem çubuğu.
// ui.dropdown: tur sırasında açık tutulacak gerçek panel.
// when: adım yalnızca bu koşul sağlanırsa gösterilir.
export const READER_TOUR=[
  {id:'stuck',title:'Takıldığın soru',target:'stuck',ui:{mode:'top'},when:({plus})=>plus,
    text:'Takıldığında bu düğmeye bas, sonra soruya dokun. Soru işaretlenir ve Takıldıklarım listesinde sırayla geri dönebilirsin. Düğmeyi tutup istediğin yere taşıyabilirsin.'},
  {id:'timer',title:'Çalışma sayacı',target:'timer',ui:{mode:'top'},when:({counts})=>counts,
    text:'Çalışma süreni buradan başlatıp durdurursun. PDF açılınca sayaç kendiliğinden başlamaz.'},
  {id:'miniTimer',title:'Mini sayaç',target:'miniTimer',ui:{mode:'top',dropdown:'timer'},when:({counts})=>counts,
    text:'Mini sayacı sabitlersen süre sayfanın köşesinde küçük bir kutuda görünür. Sürükleyip taşıyabilirsin.'},  {id:'pen',title:'Kalem',target:'pen',ui:{mode:'tray'},
    text:'Kalem çubuğunu açtığında kalem kendiliğinden hazır gelir, doğrudan yazmaya başlarsın. Seçiliyken tekrar dokunursan renk ve kalınlık açılır.'},
  {id:'highlighter',title:'Fosforlu kalem',target:'highlighter',ui:{mode:'tray'},
    text:'Önemli yerlerin üstünden geçer. Altındaki yazı okunmaya devam eder.'},
  {id:'eraser',title:'Silgi',target:'eraser',ui:{mode:'tray'},
    text:'Çizdiğin çizgilere dokunduğun yeri siler. PDF’nin kendi yazısına dokunmaz.'},
  {id:'textbox',title:'Metin kutusu',target:'textbox',ui:{mode:'tray',dropdown:'inkMenu'},
    text:'Sayfaya yazı kutusu yerleştirirsin. Yorumlarını PDF’in üstüne yazabilirsin.'},
  {id:'shapes',title:'Şekiller',target:'shapes',ui:{mode:'tray',dropdown:'inkMenu'},
    text:'Kutu, daire, çizgi ve ok çizer. Sürükleyerek boyutunu seçersin.'},
  {id:'tools',title:'Araçlar: denemeler ve daha fazlası',target:'tools',ui:{mode:'tray'},
    text:'Araçlar artık gruplu kutular: çiz ve yaz, seç, çalış, ayarlar. Denemeyi PDF’ine bağlayıp sağdaki panelde optik formla çözebilir, soruyu kırpıp paylaşabilir, tekrar planlayabilirsin. Plus ile taşınabilir karalama kâğıdı ve temiz tekrar da burada.'},
  {id:'mode',title:'Parmak veya yalnızca kalem',target:'mode',ui:{mode:'tray'},
    text:'Parmak modunda parmağınla da çizersin. Yalnızca kalem modunda parmağın sayfayı kaydırır.'},
  {id:'pan',title:'Kaydırma modu',target:'pan',ui:{mode:'tray'},when:({fingerDraw})=>fingerDraw,
    text:'Parmak modundayken çizmeden kaydırmak için bu düğmeye bas. Tekrar basınca kaldığın araca dönersin.'},
  {id:'history',title:'Geri al ve ileri al',target:'history',ui:{mode:'tray'},
    text:'Yanlış bir çizgi mi yaptın? Geri al son işlemi çeker, ileri al geri getirir.'},
  {id:'page',title:'Sayfa numarası',target:'page',ui:{mode:'top'},
    text:'Sayfa numarasına dokunup doğrudan istediğin sayfaya atlayabilirsin.'},
  {id:'zoom',title:'Yakınlaştır ve uzaklaştır',target:'zoom',ui:{mode:'top'},
    text:'İki parmağınla açıp kapatarak yakınlaştırır ve uzaklaştırırsın. Artı ve eksi düğmeleri de aynı işi yapar.'},
  {id:'save',title:'Yer imi',target:'save',ui:{mode:'top'},
    text:'Bulunduğun sayfayı yer imine eklersin. Yer imlerin Araçlar’daki “Yer imlerim” listesinde durur, tek dokunuşla oraya dönersin. Çizimlerin zaten kendiliğinden kaydedilir.'},

];

export function readerTourSteps(ctx){
  return READER_TOUR.filter(step=>!step.when||step.when(ctx));
}

export function ReaderTourOffer({onStart,onSkip}){
  const {c,s}=useTheme();
  const insets=useSafeAreaInsets();
  return <View pointerEvents="box-none" style={[styles.offerHost,{bottom:insets.bottom+70,left:insets.left+12,right:insets.right+12}]}>
    <EntryMotion style={[styles.card,{backgroundColor:c.paper,borderColor:c.edge,borderBottomColor:c.btnLip,boxShadow:c.cardShadow}]}>
      <View style={styles.header}>
        <Mascot size={43} mood="cheer" gesture="nod" reactionKey="reader-offer"/>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={s.field}>Okuyucuyu birlikte gezelim mi?</Text>
          <Text style={s.bodyText}>Kalem, silgi, notlar ve sayaç düğmelerini sana kısaca göstereyim. PDF’ine hiçbir şey eklemem.</Text>
        </View>
      </View>
      <View style={s.row}>
        <Button title="Şimdilik geç" quiet onPress={onSkip}/>
        <Button title="Turu başlat" icon={ArrowRight} primary onPress={onStart}/>
      </View>
    </EntryMotion>
  </View>;
}

export function ReaderTourOverlay({step,index,total,getTarget,onBack,onNext,onClose}){
  const {c,s}=useTheme();
  const [frame,setFrame]=useState(null);
  const [spot,setSpot]=useState(null);
  const viewportRef=React.useRef(null);
  const insets=useSafeAreaInsets();
  const {width,height}=useWindowDimensions();

  useEffect(()=>{
    if(!frame)return;
    let disposed=false;
    setSpot(null);
    function measure(){
      const target=getTarget(step.target);
      if(!target||!viewportRef.current)return;
      viewportRef.current.measureInWindow((originX,originY)=>{
        if(disposed)return;
        target.measureInWindow((x,y,w,h)=>{
          if(disposed||w<1||h<1)return;
          const left=Math.max(0,x-originX-5),top=Math.max(0,y-originY-5);
          const right=Math.min(frame.width,x-originX+w+5),bottom=Math.min(frame.height,y-originY+h+5);
          if(right<=left||bottom<=top)return;
          setSpot(old=>old?.left===left&&old.top===top&&old.right===right&&old.bottom===bottom?old:{left,top,right,bottom});
        });
      });
    }
    // Paneller ve çubuklar animasyonla yerine oturur, bu yüzden birkaç kez ölçülür.
    const timers=[0,120,280,520,900].map(delay=>setTimeout(measure,delay));
    return ()=>{disposed=true;timers.forEach(clearTimeout);};
  },[frame,step.id,width,height]);

  const shade={backgroundColor:'rgba(15,8,24,0.58)'};
  const placeAbove=spot&&frame&&spot.top>frame.height-spot.bottom;
  const focus=spot&&{left:spot.left,top:spot.top,width:spot.right-spot.left,height:spot.bottom-spot.top};
  const last=index===total-1;
  return <View ref={viewportRef} collapsable={false} onLayout={({nativeEvent:{layout}})=>{
    setFrame(old=>old?.width===layout.width&&old.height===layout.height?old:{width:layout.width,height:layout.height});
  }} accessibilityViewIsModal pointerEvents="box-none" style={[StyleSheet.absoluteFill,styles.overlay]}>
    {/* Vurgulanan alan dokunuşu alttaki gerçek düğmeye geçirir; düğme kendi panelini açar.
        Gölge alanları PDF'e dokunmayı engeller. */}
    {spot?<>
      <View style={[styles.shade,shade,{top:0,left:0,right:0,height:spot.top}]}/>
      <View style={[styles.shade,shade,{top:spot.top,left:0,width:spot.left,height:focus.height}]}/>
      <View style={[styles.shade,shade,{top:spot.top,left:spot.right,right:0,height:focus.height}]}/>
      <View style={[styles.shade,shade,{top:spot.bottom,left:0,right:0,bottom:0}]}/>
      <View pointerEvents="none" style={[styles.shade,styles.focus,focus,{borderColor:c.apricot,boxShadow:'0 0 0 6px rgba(255,197,158,0.28)'}]}/>
    </>:<View style={[StyleSheet.absoluteFill,shade]}/>}
    <View pointerEvents="box-none" style={[styles.cardPosition,placeAbove?{top:insets.top+10}:{bottom:insets.bottom+10}]}>
      <EntryMotion style={[styles.card,{backgroundColor:c.paper,borderColor:c.edge,borderBottomColor:c.btnLip,boxShadow:c.cardShadow,
        maxHeight:frame?Math.max(124,frame.height*(frame.height<430?0.55:0.46)):undefined}]}>
        <View style={styles.header}>
          <Mascot size={43} mood="curious" gesture="nod" reactionKey={step.id}/>
          <View style={styles.heading}>
            <Text style={s.meta}>Okuyucu turu · {index+1}/{total}</Text>
            <Text accessibilityRole="header" style={s.field}>{step.title}</Text>
          </View>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Turu kapat" style={[styles.close,{backgroundColor:c.lavender}]}>
            <X size={18} color={c.plum}/>
          </Pressable>
        </View>
        <ScrollView style={styles.message} keyboardShouldPersistTaps="handled">
          <Text style={s.bodyText} accessibilityLiveRegion="polite">{step.text}</Text>
        </ScrollView>
        <View style={s.row}>
          {index>0&&<Button title="Geri" icon={ChevronLeft} quiet onPress={onBack}/>}
          <Button title={last?'Turu bitir':'Devam et'} icon={ArrowRight} primary onPress={onNext}/>
        </View>
      </EntryMotion>
    </View>
  </View>;
}

const styles=StyleSheet.create({
  overlay:{zIndex:82,elevation:18},
  shade:{position:'absolute'},
  focus:{borderWidth:4,borderRadius:20},
  offerHost:{position:'absolute',alignItems:'center',zIndex:60},
  cardPosition:{position:'absolute',left:12,right:12,alignItems:'center'},
  card:{width:'100%',maxWidth:505,padding:14,gap:10,borderRadius:26,borderWidth:1.5,borderBottomWidth:5},
  header:{flexDirection:'row',alignItems:'center',gap:9},
  heading:{flex:1,minWidth:0},
  close:{width:42,height:42,borderRadius:13,alignItems:'center',justifyContent:'center'},
  message:{flexGrow:0,flexShrink:1},
});
