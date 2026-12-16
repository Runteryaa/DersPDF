import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Flag, NotebookPen, Palette, RotateCcw, Share2, Star, Trophy } from 'lucide-react-native';
import { useTheme } from './ui';

// Plus'ın içindekiler tek yerde: tanıtım paneli ve kurulum ekranı aynı listeyi gösterir.
export const PLUS_FEATURES=[
  {id:'themes',preview:true,short:'Kendi temaların',icon:Palette,title:'Kendi temaların',text:'Kitaplığının renklerini seç. Temana bir ad ver, kaydet ve istediğin zaman geri dön.'},
  {id:'stuck',preview:true,short:'Takıldığım sorular',icon:Flag,title:'Takıldığım Sorular',text:'PDF’te takıldığın soruya işaret koy. Listeden bir soruyu aç. Oklarla kitaplar arasında geçiş yap.'},
  {id:'scratch',short:'Karalama kâğıdı',icon:NotebookPen,title:'Karalama kâğıdı',text:'Çözerken kenarda deneme-yanılma yap. Sayfaya göre kaydolur, PDF’e işlemez, ekranda istediğin yere taşınır.'},
  {id:'retry',short:'Temiz tekrar',icon:RotateCcw,title:'Temiz tekrar',text:'Eski çözümünü saklayıp sayfayı baştan çöz. Önceki denemelerini soluk gösterip karşılaştır.'},
  {id:'exam',short:'Ders bazlı analiz',icon:Trophy,title:'Ders bazlı deneme analizi',text:'Denemelerinde hangi derste güçlendiğini, hangisinde net kaybettiğini ders ders gör.'},
  {id:'duri',short:'Duri’ye özel eşyalar',icon:Star,title:'Duri’ye özel eşyalar',text:'Altın taç, güneş gözlüğü ve monokl gibi sadece Plus’a özel kıyafetlerle Duri’yi giydir.'},
];

export function PlusFeatureList({compact=false}){
  const {c,s}=useTheme();
  return <View style={{gap:compact?8:10}}>
    {PLUS_FEATURES.map(item=>{
      const Icon=item.icon;
      return <View key={item.id} style={[styles.row,{backgroundColor:c.paper,borderColor:c.line,borderBottomColor:c.edge}]}>
        <View style={[styles.badge,{backgroundColor:c.lavender}]}><Icon size={18} color={c.plum}/></View>
        <View style={styles.body}>
          <Text style={s.field}>{item.title}</Text>
          {!compact&&<Text style={s.meta}>{item.text}</Text>}
        </View>
      </View>;
    })}
  </View>;
}

const styles=StyleSheet.create({
  row:{flexDirection:'row',alignItems:'flex-start',gap:11,padding:11,borderRadius:18,borderWidth:1.5,borderBottomWidth:4},
  badge:{width:36,height:36,borderRadius:12,alignItems:'center',justifyContent:'center'},
  body:{flex:1,minWidth:0,gap:3},
});
