import React,{useCallback,useEffect,useRef,useState} from 'react';
import { Alert, Keyboard, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Linking from 'expo-linking';
import { Check, ChevronRight, Mail, Palette, Play, Plus, Share2, Sparkles, Trash2, Users } from 'lucide-react-native';
import { Button, SurfaceWash, themes, useTheme } from './ui';
import { VisualColorPicker } from './reader-widgets';
import { PlusFeatureList } from './plus-features';

const installUrl=process.env.EXPO_PUBLIC_DERSPDF_INSTALL_URL;

export function PlusHomeShortcut({onPress}){
  const {c,s}=useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel="Plus’a ücretsiz katıl"
    accessibilityHint="Plus özelliklerini ve ücretsiz erişim seçeneklerini açar"
    onPress={onPress} style={({pressed})=>[layout.shortcut,{
      backgroundColor:c.lavender,borderColor:c.line,borderBottomColor:c.btnLip,
    },pressed&&s.pressed]}>
    <View style={[layout.badge,{backgroundColor:c.apricot}]}>
      <Sparkles size={19} color="#291D35" strokeWidth={2.15}/>
    </View>
    <View style={layout.flex}>
      <Text style={s.field}>Plus’a ücretsiz katıl</Text>
      <Text style={s.meta}>Temalar, takıldığım sorular, karalama ve daha fazlası</Text>
    </View>
    <ChevronRight size={19} color={c.plum}/>
  </Pressable>;
}

function Progress({count,target}){
  const {c,s}=useTheme();
  const done=Math.min(count,target);
  return <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:target,now:done}}
    style={layout.progress}>
    <View style={[layout.track,{backgroundColor:c.badgeTrack}]}>
      <View style={[layout.fill,{backgroundColor:c.plumBright,width:`${100*done/target}%`}]}/>
    </View>
    <Text style={s.meta}>{done}/{target}</Text>
  </View>;
}

export function PlusPanel({plus,inviteCode,onInviteAccepted,onEditTheme}){
  const {c,s}=useTheme();
  const {account,busy,message,offer,active,preview}=plus;
  const [email,setEmail]=useState('');
  const [sent,setSent]=useState(false);
  const [otp,setOtp]=useState('');
  const [friendCode,setFriendCode]=useState(inviteCode||'');

  useEffect(()=>{if(inviteCode)setFriendCode(inviteCode);},[inviteCode]);

  async function shareInvite(){
    try{
      const link=Linking.createURL('plus',{queryParams:{invite:account.inviteCode}});
      const install=installUrl?.startsWith('https://')?`\nDersPDF’yi indir: ${installUrl}`:'';
      await Share.share({message:`DersPDF’de birlikte çalışalım. Davet kodum ${account.inviteCode}\n${link}${install}`});
    }catch(error){Alert.alert('Davet paylaşılamadı',error.message);}
  }

  return <>
    <View style={[layout.hero,{backgroundColor:c.heroMid,borderColor:c.heroBorder}]}>
      <SurfaceWash from={c.heroFrom} to={c.heroTo}/>
      <View style={[layout.badge,{backgroundColor:c.apricot}]}><Sparkles size={20} color="#291D35"/></View>
      <View style={layout.flex}>
        <Text style={layout.title}>{preview?'Plus önizlemesi':active?'Plus etkin':'DersPDF Plus'}</Text>
        <Text style={layout.sub}>{active?'Aşağıdaki özelliklerin hepsi hesabında açık.':'Daha çok çalışmak için küçük ama güçlü araçlar. Arkadaşlarını davet ederek ücretsiz aç.'}</Text>
      </View>
    </View>
    {active&&<Button title="Temalarımı aç" icon={Palette} primary onPress={onEditTheme}/>}
    <Text style={s.field}>Plus’ta neler var?</Text>
    <PlusFeatureList/>
    {(!active||!!account||!!inviteCode)&&<View style={s.card}>
      <Text style={s.field}>{active?'Davet ve ödüller':'Plus’ı ücretsiz aç'}</Text>
      <View style={layout.option}>
        <Users size={18} color={c.plum}/>
        <Text style={[s.bodyText,layout.flex]}>{account?.invitesNeeded||3} arkadaş davetini kabul etsin</Text>
      </View>
      <Progress count={account?.invites||0} target={account?.invitesNeeded||3}/>
      {!!account&&<Button title="Davet kodunu paylaş" icon={Share2} disabled={!!busy} onPress={shareInvite}/>}
      <View style={layout.option}>
        <View style={[layout.divider,layout.flex,{backgroundColor:c.line}]}/>
        <Text style={s.meta}>veya</Text>
        <View style={[layout.divider,layout.flex,{backgroundColor:c.line}]}/>
      </View>
      <View style={layout.option}>
        <Play size={18} color={c.plum}/>
        <Text style={[s.bodyText,layout.flex]}>{account?.adsNeeded||5} ödüllü video izle</Text>
      </View>
      <Progress count={account?.ads||0} target={account?.adsNeeded||5}/>
      {!!account&&plus.adsAvailable&&!active&&<Button title={busy==='video'?'Video hazırlanıyor…':'Ödüllü video izle'}
        icon={Play} disabled={!!busy} onPress={plus.watchAd}/>}
      {!plus.adsAvailable&&<Text style={s.meta}>Ödüllü videolar mağaza sürümü hazır olduğunda açılacak.</Text>}
      {plus.rewardsAvailable&&!!account&&<>
        <View style={[layout.divider,{backgroundColor:c.line}]}/>
        <Text style={s.meta}>Davet kodun · {account.inviteCode}</Text>
        {!account.inviteAccepted&&<View style={layout.inline}>
          <TextInput style={[s.input,layout.flex]} value={friendCode} onChangeText={value=>setFriendCode(value.toUpperCase())}
            accessibilityLabel="Arkadaşının davet kodu" placeholder="Arkadaşının kodu" placeholderTextColor={c.muted}
            autoCapitalize="characters" autoCorrect={false} maxLength={10}/>
          <Button title="Kabul et" disabled={!!busy||!/^[0-9A-F]{10}$/.test(friendCode)} onPress={async()=>{
            Keyboard.dismiss();
            if(await plus.acceptInvite(friendCode)){setFriendCode('');onInviteAccepted?.();}
          }}/>
        </View>}
        <View style={s.row}>
          <Button title="İlerlemeyi yenile" quiet disabled={!!busy} onPress={plus.refreshRewards}/>
          <Button title="Hesaptan çık" quiet disabled={!!busy} onPress={plus.signOut}/>
        </View>
      </>}
      {plus.rewardsAvailable&&!account&&<>
        <View style={[layout.divider,{backgroundColor:c.line}]}/>
        <Text style={s.meta}>Davet ve video ilerlemeni saklamak için e-postanı doğrula.</Text>
        <TextInput style={s.input} value={email} onChangeText={value=>{setEmail(value);setSent(false);}}
          autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress"
          placeholder="E-posta" accessibilityLabel="E-posta" placeholderTextColor={c.muted} maxLength={254}/>
        {sent?<>
        <View style={layout.inline}>
          <TextInput style={[s.input,layout.flex]} value={otp} onChangeText={value=>setOtp(value.replace(/\D/g,''))}
            textContentType="oneTimeCode" keyboardType="number-pad" placeholder="E-postadaki kod" accessibilityLabel="Doğrulama kodu"
            placeholderTextColor={c.muted} maxLength={8}/>
          <Button title="Doğrula" disabled={!!busy||otp.length<6} onPress={()=>{Keyboard.dismiss();plus.signIn(email.trim(),otp);}}/>
        </View>
        <Button title="Kodu yeniden gönder" quiet disabled={!!busy} onPress={()=>plus.sendCode(email.trim())}/>
        </>:<Button title="Kod gönder" icon={Mail} disabled={!!busy||!email.includes('@')} onPress={async()=>{
          Keyboard.dismiss();
          if(await plus.sendCode(email.trim()))setSent(true);
        }}/>}
      </>}
      {!plus.rewardsAvailable&&<Text style={s.meta}>Davetler, ödül servisi bağlandığında doğrulanacak.</Text>}
    </View>}
    {!active&&
      <View style={s.card}>
        <Text style={s.field}>Tek seferlik satın alma</Text>
        <Text style={s.meta}>Alım sonrası özel temalara süresiz erişim.</Text>
        {offer?<Button title={busy==='purchase'?'Mağaza açılıyor…':`Plus al · ${offer.product.priceString}`}
          primary disabled={!!busy} onPress={plus.purchase}/>:
          <Text style={s.meta}>{plus.purchaseAvailable?'Mağaza teklifi şu anda yüklenemedi.':'Satın alma mağaza sürümünde açılacak.'}</Text>}
        {plus.purchaseAvailable&&<Button title="Satın alımı geri yükle" quiet disabled={!!busy} onPress={plus.restore}/>}
      </View>}
    {!!message&&<Text style={s.bodyText} accessibilityLiveRegion="polite">{message}</Text>}
    {__DEV__&&<Button title={preview?'Plus önizlemesini kapat':'Plus’ı önizle'} quiet disabled={!!busy} onPress={plus.togglePreview}/>}
  </>;
}

export function PlusThemeEditor({mode,profiles,activeId,onSelect,onDelete,onPreview,onSave}){
  const {c,s}=useTheme();
  const [editing,setEditing]=useState(false);
  const [name,setName]=useState('');
  const [field,setField]=useState('accent');
  const [customs,setCustoms]=useState([]);
  const [picking,setPicking]=useState(false);
  const [pickKey,setPickKey]=useState(0);
  const draft=useRef({});
  const base=themes[mode];
  const active=profiles.find(profile=>profile.id===activeId);
  const trimmed=name.trim();
  const duplicate=profiles.some(profile=>profile.name.toLocaleLowerCase('tr')===trimmed.toLocaleLowerCase('tr'));

  useEffect(()=>()=>onPreview(null),[onPreview]);

  function begin(){
    draft.current={...active?.colors};
    setName('');
    setField('accent');
    setCustoms([]);
    setPicking(false);
    setEditing(true);
  }

  const updateColor=useCallback(color=>{
    if(draft.current[field]===color)return;
    draft.current={...draft.current,[field]:color};
    onPreview(draft.current);
  },[field,onPreview]);

  function stopPreview(){
    onPreview(null);
    setPicking(false);
    setEditing(false);
  }

  function pickSaved(color){
    setPicking(false);
    setPickKey(key=>key+1);
    updateColor(color);
  }
  function addColor(hex){
    setCustoms(list=>list.includes(hex)?list:[...list,hex]);
    setPicking(false);
    setPickKey(key=>key+1);
    updateColor(hex);
  }

  if(editing)return <>
    <TextInput value={name} onChangeText={setName} maxLength={28} style={s.input}
      accessibilityLabel="Yeni temanın adı" placeholder="Tema adı" placeholderTextColor={c.muted}/>
    {duplicate&&<Text style={s.meta}>Bu ada sahip bir teman var.</Text>}
    <View style={s.row}>
      <Button title="Vurgu" selected={field==='accent'} onPress={()=>setField('accent')}/>
      <Button title="Arka plan" selected={field==='background'} onPress={()=>setField('background')}/>
    </View>
    <View style={layout.swatchRow}>
      {customs.map(color=><Pressable key={color} accessibilityRole="button" accessibilityLabel={`Kayıtlı renk ${color}`}
        accessibilityState={{selected:draft.current[field]===color}} onPress={()=>pickSaved(color)}
        style={[layout.customSwatch,{backgroundColor:color},draft.current[field]===color&&layout.customSelected]}/>)}
      <Pressable accessibilityRole="button" accessibilityLabel="Yeni renk ekle" onPress={()=>{setPicking(true);setPickKey(key=>key+1);}}
        style={[layout.addSwatch,{borderColor:c.plum,backgroundColor:c.lavender}]}>
        <Plus size={18} color={c.plum}/>
      </Pressable>
    </View>
    {picking?<>
      <Text style={s.meta}>Eklemek istediğin rengi seç, sonra kutuya ekle.</Text>
      <VisualColorPicker key={`add-${pickKey}`} initialColor={base.plumBright} saveLabel="Rengi kutuya ekle" onSave={addColor}/>
      <Button title="Renk eklemeyi bırak" quiet onPress={()=>setPicking(false)}/>
    </>:<>
      <VisualColorPicker key={`${field}-${pickKey}`} initialColor={draft.current[field]||(field==='accent'?base.plumBright:base.canvas)} onChange={updateColor}/>
      <View style={s.between}>
        <Button title="Vazgeç" quiet onPress={stopPreview}/>
        <Button title="Yeni temayı kaydet" icon={Check} primary disabled={!trimmed||duplicate} onPress={()=>{
          onSave(trimmed,draft.current);
          stopPreview();
        }}/>
      </View>
    </>}
  </>;

  return <>
    <Button title="Varsayılan tema" selected={!active} onPress={()=>onSelect(null)}/>
    {profiles.map(profile=><View key={profile.id} style={layout.inline}>
      <View accessibilityElementsHidden style={[layout.themeSwatch,{backgroundColor:profile.colors.accent||base.plumBright}]}/>
      <Button title={profile.name} selected={activeId===profile.id} onPress={()=>onSelect(profile.id)} style={layout.flex}/>
      <Button title="Sil" icon={Trash2} quiet onPress={()=>Alert.alert('Tema silinsin mi?',profile.name,[
        {text:'Vazgeç',style:'cancel'},{text:'Sil',style:'destructive',onPress:()=>onDelete(profile.id)},
      ])}/>
    </View>)}
    <Button title="Yeni tema oluştur" icon={Plus} primary onPress={begin}/>
  </>;
}

const layout=StyleSheet.create({
  flex:{flex:1,minWidth:0},
  shortcut:{flexDirection:'row',alignItems:'center',minHeight:62,gap:10,paddingHorizontal:10,paddingVertical:8,
    borderRadius:17,borderWidth:1.5,borderBottomWidth:4},
  hero:{borderRadius:20,borderWidth:1,overflow:'hidden',padding:13,flexDirection:'row',alignItems:'center',gap:11},
  badge:{width:40,height:40,borderRadius:13,alignItems:'center',justifyContent:'center'},
  title:{color:'#FFF',fontWeight:'800',fontSize:17},
  sub:{color:'#FFF',fontWeight:'600',fontSize:12,lineHeight:17,marginTop:3},
  option:{flexDirection:'row',alignItems:'center',gap:8},
  progress:{flexDirection:'row',alignItems:'center',gap:8},
  track:{flex:1,height:7,borderRadius:5,overflow:'hidden'},
  fill:{height:'100%',borderRadius:5},
  divider:{height:1,marginVertical:3},
  inline:{flexDirection:'row',alignItems:'center',gap:7},
  themeSwatch:{width:17,height:17,borderRadius:8.5},
  swatchRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
  customSwatch:{width:34,height:34,borderRadius:17,borderWidth:2,borderColor:'#FFFFFF'},
  customSelected:{borderWidth:3,borderColor:'#58CC02'},
  addSwatch:{width:34,height:34,borderRadius:17,borderWidth:1.5,borderStyle:'dashed',alignItems:'center',justifyContent:'center'},
});
