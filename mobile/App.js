import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {
  AccessibilityInfo, Alert, Animated, BackHandler, Easing, Image, Keyboard, KeyboardAvoidingView, Modal,
  Platform, Pressable, ScrollView, Share as NativeShare, StatusBar, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import * as Picker from 'expo-document-picker';
import * as Linking from 'expo-linking';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import QRCode from 'react-native-qrcode-svg';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import Reader,{relay} from './Reader';
import { BookCoverCapture } from './BookCoverCapture';
import { duriLine, nextDuriVariant } from './duri-dialogue';
import { countAnnotations, exportAnnotatedPdf, normalizeAnnotations } from './preview-model';
import {
  bookAnnotationsState,createCategory,dashboard,deleteBook,deleteCategory,fileFor,importBook,moveBook,parseDays,removeGoal,
  renameBook,saveBookCover,saveBookCoverStyle,saveDuriBreak,saveSettings,saveSetup,setGoal,
  targetForDay,weeklyTargetForGoal
} from './store';
import {
  AmbientCanvas,BookCoverVisual,BrandLockup,Button,COVER_THEMES,CategoryChip,Cover,DURI_NAME,EntryMotion,HeroArt,Mark,MascotBubble,
  ProgressRing,SetupArt,SplashPortal,SubjectPill,SurfaceWash,ThemeProvider,ThemeToggle,
  haptic,s,subjectMeta,themes,useTheme
} from './ui';
import {
  ArrowRight, ArrowUpDown, Bell, BellOff, Bluetooth, CalendarDays, Check, CheckCircle2,
  ChevronDown, ChevronLeft, Clock3, Edit3, File as FileIcon, FilePlus2, Flame, FolderOpen, Layers, LibraryBig,
  Minus, Moon, MoreHorizontal, Palette, PenLine, Play, Plus, QrCode, RefreshCw, Settings2,
  Share2, Sparkles, Sun, Target, Trash2, TrendingUp, Upload, X
} from 'lucide-react-native';

const PRESET_SUBJECTS=['Matematik','Türkçe','Fizik','Kimya','Biyoloji','Tarih','Coğrafya','Edebiyat','İngilizce'];
const QUICK_MINUTES=[30,45,60,90,120];
const REMINDER_TIMES=['17:00','18:00','19:00','20:00','21:00'];
const DURI_LONG_BREAK_MS=15*60000;
const DAYS=[
  {idx:1,short:'Pzt'},{idx:2,short:'Sal'},{idx:3,short:'Çar'},
  {idx:4,short:'Per'},{idx:5,short:'Cum'},{idx:6,short:'Cmt'},{idx:0,short:'Paz'}
];

function formatDuration(ms){
  if(!ms||ms<=0)return '0 dk';
  if(ms<60000)return Math.floor(ms/1000)+' sn';
  const totalMin=Math.floor(ms/60000),h=Math.floor(totalMin/60),m=totalMin%60;
  if(h>0&&m>0)return `${h} sa ${m} dk`;
  if(h>0)return `${h} sa`;
  return `${m} dk`;
}

function formatMinutes(totalMin){
  if(!totalMin||totalMin<=0)return '0 dk';
  const h=Math.floor(totalMin/60),m=totalMin%60;
  if(h>0&&m>0)return `${h} sa ${m} dk`;
  if(h>0)return `${h} sa`;
  return `${m} dk`;
}

function formatClockRange(start,end){
  const fmt=ts=>new Date(ts).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'});
  return `${fmt(start)} – ${fmt(end)}`;
}

function makeWeekDays(baseMin,sundayZero=false){
  return [sundayZero?0:baseMin,baseMin,baseMin,baseMin,baseMin,baseMin,baseMin];
}

function makeLayout(t){
  return StyleSheet.create({
    flex:{flex:1},
    center:{textAlign:'center'},
    landscapeWrap:{flex:1,alignSelf:'center',width:'100%',maxWidth:1240,paddingHorizontal:16,paddingTop:8},
    landscapeSplit:{flex:1,flexDirection:'row',gap:16},
    leftColHead:{flexDirection:'row',alignItems:'center',gap:10,paddingBottom:10},
    colPad:{paddingBottom:26,paddingTop:2,gap:12},
    filterRow:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:1},
    mastRight:{marginLeft:'auto',flexDirection:'row',alignItems:'center',gap:7,flexShrink:1},
    date:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:7,borderWidth:1.5,borderBottomWidth:4,borderColor:t.line,borderBottomColor:t.btnLip,borderRadius:16,backgroundColor:t.paper},
    setupBtn:{width:44,height:44,borderRadius:15,alignItems:'center',justifyContent:'center',borderWidth:1.5,borderBottomWidth:4,borderColor:t.line,borderBottomColor:t.btnLip,backgroundColor:t.paper},
    heroIcon:{width:30,height:30,borderRadius:10,justifyContent:'center',alignItems:'center',backgroundColor:'#FFFFFF1C',borderWidth:1,borderColor:'#FFFFFF40'},
    heroSplit:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'},
    heroSub:{color:'#F3EEFA',fontSize:13,fontWeight:'600',fontVariant:['tabular-nums']},
    streakPill:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:10,paddingVertical:4,borderRadius:14,backgroundColor:t.apricot,borderBottomWidth:4,borderBottomColor:t.apricotEdge},
    streakText:{color:'#291D35',fontSize:11,fontWeight:'800'},
    resumeCard:{flexDirection:'row',alignItems:'center',gap:10,padding:11,borderRadius:17,backgroundColor:'rgba(255,255,255,0.14)',borderWidth:1.5,borderBottomWidth:4,borderColor:'rgba(255,255,255,0.28)'},
    resumeIcon:{width:30,height:30,borderRadius:15,backgroundColor:t.apricot,alignItems:'center',justifyContent:'center'},
    resumeKicker:{color:'#F3EEFA',fontSize:11,fontWeight:'600'},
    resumeTitle:{color:'#FFFFFF',fontSize:14,fontWeight:'700'},
    heroButton:{marginTop:2,borderRadius:17,backgroundColor:'#FAF7F2',borderColor:'#E2D6EF',borderBottomColor:'#BFA7DF'},
    filters:{padding:11,borderRadius:22,backgroundColor:t.paper,borderWidth:1.5,borderBottomWidth:4,borderColor:t.line,borderBottomColor:t.dark?t.btnLip:t.edge,gap:8,boxShadow:t.cardShadow},
    subfilters:{borderTopWidth:1,borderColor:t.line,paddingTop:8},
    empty:{alignItems:'center',paddingVertical:22,overflow:'hidden'},
    moveBtn:{width:36,height:36,borderRadius:13,backgroundColor:t.lavender,borderWidth:1.5,borderBottomWidth:3,borderColor:t.edge,borderBottomColor:t.btnLip,alignItems:'center',justifyContent:'center'},
    bookArrow:{width:34,height:34,borderRadius:16,backgroundColor:t.lavender,alignItems:'center',justifyContent:'center'},
    countBadge:{paddingHorizontal:9,paddingVertical:3,borderRadius:12,backgroundColor:t.violet,borderWidth:1.5,borderBottomWidth:3,borderColor:t.edge,borderBottomColor:t.btnLip},
    countText:{color:t.plum,fontSize:12,fontWeight:'800'},
    // Compact Tabbed Panel
    tabBar:{flexDirection:'row',gap:6,padding:5,borderRadius:18,backgroundColor:t.lavender,borderWidth:1.5,borderColor:t.line},
    tabPill:{flex:1,minHeight:38,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingHorizontal:8,paddingVertical:6,borderRadius:14,borderWidth:1.5,borderBottomWidth:3,borderColor:'transparent',borderBottomColor:'transparent'},
    tabPillActive:{backgroundColor:t.paper,borderColor:t.edge,borderBottomColor:t.btnLip},
    tabLabel:{fontSize:12,fontWeight:'800',color:t.muted},
    tabLabelActive:{color:t.ink},
    tabCount:{paddingHorizontal:6,paddingVertical:1,borderRadius:8,backgroundColor:t.dark?'rgba(255,255,255,0.10)':'rgba(41,29,53,0.08)'},
    tabCountText:{fontSize:11,fontWeight:'800',color:t.plum,fontVariant:['tabular-nums']},
    weekStrip:{flexDirection:'row',gap:5},
    weekDayBox:{flex:1,alignItems:'center',paddingVertical:6,paddingHorizontal:3,borderRadius:13,backgroundColor:t.lavender,borderWidth:1.5,borderBottomWidth:3,borderColor:t.line,borderBottomColor:t.btnLip,gap:2},
    weekDayToday:{backgroundColor:t.violet,borderColor:t.plum,borderBottomColor:t.plumEdge},
    weekDayName:{fontSize:11,fontWeight:'800',color:t.muted},
    weekDayVal:{fontSize:11,fontWeight:'800',color:t.ink,fontVariant:['tabular-nums']},
    goalGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},
    goalCardWrap:{flexGrow:1,flexBasis:'47%',minWidth:185},
    detailRow:{padding:11,borderRadius:17,backgroundColor:t.lavender,borderWidth:1.5,borderBottomWidth:4,borderColor:t.line,borderBottomColor:t.btnLip,gap:7},
    detailTrack:{height:7,borderRadius:4,backgroundColor:t.badgeTrack,overflow:'hidden'},
    detailFill:{height:7,borderRadius:4},
    tileIcon:{width:30,height:30,borderRadius:10,alignItems:'center',justifyContent:'center'},
    tagChip:{paddingHorizontal:8,paddingVertical:3,borderRadius:10,borderWidth:1,borderBottomWidth:2},
    tagChipText:{fontSize:11,fontWeight:'800'},
    statusChip:{paddingHorizontal:8,paddingVertical:3,borderRadius:10,backgroundColor:t.violet},
    statusChipDone:{backgroundColor:t.emeraldSoft},
    statusText:{color:t.plum,fontSize:11,fontWeight:'800',fontVariant:['tabular-nums']},
    statusTextDone:{color:t.emeraldInk},
    remItem:{flexDirection:'row',alignItems:'center',gap:10,padding:10,borderRadius:15,backgroundColor:t.lavender,borderWidth:1.5,borderBottomWidth:3,borderColor:t.line,borderBottomColor:t.btnLip},
    sessionRow:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:7,borderBottomWidth:1,borderColor:t.sessionBorder},
    sessionIcon:{width:30,height:30,borderRadius:10,alignItems:'center',justifyContent:'center'},
    sessionTitle:{color:t.ink,fontSize:14,fontWeight:'700'},
    sessionBadge:{paddingHorizontal:9,paddingVertical:4,borderRadius:10},
    sessionDur:{fontSize:12,fontWeight:'800',fontVariant:['tabular-nums']},
    // Theme Visual Selection Cards (Duolingo Style)
    themeRow:{flexDirection:'row',flexWrap:'wrap',gap:12},
    themeCard:{flexGrow:1,flexBasis:'46%',minWidth:200,borderRadius:22,padding:12,borderWidth:2,borderBottomWidth:5,gap:10},
    themePreviewFrame:{height:96,borderRadius:15,padding:10,borderWidth:1.5,justifyContent:'space-between',overflow:'hidden'},
    themePreviewBar:{height:14,borderRadius:7,width:'62%'},
    themePreviewRow:{flexDirection:'row',alignItems:'center',gap:6},
    themePreviewDot:{width:16,height:16,borderRadius:8},
    themePreviewTrack:{flex:1,height:8,borderRadius:4,overflow:'hidden'},
    themePreviewFill:{height:8,width:'68%',borderRadius:4},
    themeMetaRow:{flexDirection:'row',alignItems:'center',gap:9},
    themeCheck:{width:24,height:24,borderRadius:12,borderWidth:2,alignItems:'center',justifyContent:'center',marginLeft:'auto'},
    // Setup & Modal Layouts
    wizardShell:{flex:1,alignSelf:'center',width:'100%',maxWidth:1140,paddingHorizontal:16,paddingTop:10,paddingBottom:12,gap:10},
    wizardStage:{flex:1,flexDirection:'row',gap:16,alignItems:'stretch'},
    wizardLeft:{flex:0.9,gap:12,justifyContent:'flex-start'},
    wizardRight:{flex:1.25},
    stepCountText:{fontSize:13,fontWeight:'800',color:t.plum,fontVariant:['tabular-nums']},
    smoothTrack:{height:9,borderRadius:5,backgroundColor:t.dark?'rgba(192,132,252,0.18)':'rgba(107,33,168,0.14)',overflow:'hidden'},
    smoothFill:{height:9,borderRadius:5,backgroundColor:t.plumBright},
    kicker:{fontSize:11,fontWeight:'800',letterSpacing:0.5,textTransform:'uppercase',color:t.plum},
    grid:{flexDirection:'row',flexWrap:'wrap',gap:9},
    subjectTile:{flexGrow:1,flexBasis:'46%',minWidth:132,flexDirection:'row',alignItems:'center',gap:9,padding:10,borderRadius:18,borderWidth:1.5,borderBottomWidth:4},
    tileText:{fontSize:14,fontWeight:'800',color:t.ink},
    tileDomain:{fontSize:11,fontWeight:'700',color:t.muted},
    tileCheck:{width:22,height:22,borderRadius:11,borderWidth:1.5,borderColor:t.edge,alignItems:'center',justifyContent:'center'},
    subjectBanner:{flexDirection:'row',alignItems:'center',gap:12,paddingBottom:8,borderBottomWidth:1,borderColor:t.line},
    bigSubjectIcon:{width:46,height:46,borderRadius:15,borderWidth:1.5,borderBottomWidth:4,alignItems:'center',justifyContent:'center'},
    addedStrip:{gap:6,padding:10,borderRadius:15,backgroundColor:t.lavender,borderWidth:1.5,borderColor:t.line},
    trashBtn:{width:36,height:36,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:t.roseSoft,borderWidth:1.5,borderBottomWidth:3,borderColor:t.roseEdge},
    sundaySwitchRow:{flexDirection:'row',alignItems:'center',gap:10,paddingTop:8,borderTopWidth:1,borderColor:t.line},
    durationShowcase:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:12,borderRadius:18,backgroundColor:t.lavender,borderWidth:1.5,borderBottomWidth:4,borderColor:t.line,borderBottomColor:t.btnLip},
    stepperBtn:{width:44,height:44,borderRadius:15,backgroundColor:t.paper,borderWidth:1.5,borderBottomWidth:4,borderColor:t.edge,borderBottomColor:t.btnLip,alignItems:'center',justifyContent:'center'},
    durationReadout:{fontFamily:Platform.select({ios:'Georgia',android:'serif',default:'Georgia'}),fontSize:26,fontWeight:'700',color:t.plum,letterSpacing:-0.5},
    daysRow:{flexDirection:'row',gap:5},
    dayPill:{flex:1,minWidth:40,alignItems:'center',paddingVertical:7,paddingHorizontal:4,borderRadius:14,backgroundColor:t.paper,borderWidth:1.5,borderBottomWidth:4,borderColor:t.line,borderBottomColor:t.btnLip,gap:2},
    dayPillActive:{backgroundColor:t.plumBright,borderColor:t.plumBright,borderBottomColor:t.plumEdge},
    dayPillName:{fontSize:12,fontWeight:'800',color:t.muted},
    dayPillNameActive:{color:'#FFFFFF'},
    dayPillMin:{fontSize:10,fontWeight:'700',color:t.muted,fontVariant:['tabular-nums']},
    dayPillMinActive:{color:'#F3EEFA'},
    reminderBox:{gap:8,padding:11,borderRadius:16,backgroundColor:t.lavender,borderWidth:1.5,borderColor:t.line},
    dropZone:{alignItems:'center',justifyContent:'center',gap:7,paddingVertical:18,paddingHorizontal:14,borderRadius:20,borderWidth:2,borderBottomWidth:4,borderStyle:'dashed',borderColor:t.plum,backgroundColor:t.lavender},
    dropIcon:{width:44,height:44,borderRadius:16,backgroundColor:t.paper,borderWidth:1.5,borderBottomWidth:3,borderColor:t.edge,borderBottomColor:t.btnLip,alignItems:'center',justifyContent:'center'},
    inlineAdd:{flexDirection:'row',alignItems:'center',gap:8,marginTop:4},
    subLabel:{fontSize:13,fontWeight:'800',color:t.muted,marginTop:2},
    timeRow:{flexDirection:'row',alignItems:'flex-end',flexWrap:'wrap',gap:10},
    timeBox:{width:86,gap:4},
    planItem:{flexDirection:'row',alignItems:'center',gap:10,padding:10,borderRadius:15,backgroundColor:t.lavender,borderWidth:1.5,borderBottomWidth:4,borderColor:t.line,borderBottomColor:t.btnLip},
    stagedBox:{gap:9,paddingTop:8,borderTopWidth:1,borderColor:t.line},
    wizardFooter:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingTop:8},
    formActions:{flexDirection:'row',justifyContent:'flex-end',flexWrap:'wrap',gap:8,paddingTop:6,paddingBottom:8},
    // Visual PDF Cover Grid Cards (sized directly to vertical A4 proportions)
    coverGrid:{flexDirection:'row',flexWrap:'wrap',gap:10,alignItems:'stretch'},
    coverCard:{flexGrow:1,flexShrink:1,flexBasis:'31%',minWidth:148,maxWidth:204,borderRadius:18,padding:8,backgroundColor:t.paper,borderWidth:1.5,borderBottomWidth:4,borderColor:t.line,borderBottomColor:t.dark?t.btnLip:t.edge,gap:7,boxShadow:t.cardShadow},
    coverTapArea:{gap:7,flex:1},
    coverMetaBlock:{gap:4,paddingHorizontal:2},
    coverActions:{flexDirection:'row',gap:5,paddingTop:6,borderTopWidth:1,borderColor:t.line},
    cardActBtn:{flex:1,minHeight:35,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3,paddingHorizontal:5,paddingVertical:4,borderRadius:11,borderWidth:1.5,borderBottomWidth:3},
    cardActText:{fontSize:11,fontWeight:'800'},
    // Modals (Book Options & Home Share)
    modalBackdrop:{flex:1,backgroundColor:'rgba(16,9,26,0.62)',justifyContent:'center',alignItems:'center',padding:16},
    modalScroll:{flexGrow:1,justifyContent:'center',alignItems:'center',width:'100%'},
    modalCard:{width:'100%',maxWidth:540,borderRadius:26,padding:18,backgroundColor:t.paper,borderWidth:1.5,borderBottomWidth:5,borderColor:t.line,borderBottomColor:t.dark?t.btnLip:t.edge,gap:12,boxShadow:t.heroShadow},
    optCoverSplit:{flexDirection:'row',gap:14,alignItems:'center'},
    qrCard:{alignItems:'center',gap:8,padding:14,borderRadius:20,backgroundColor:t.lavender,borderWidth:1.5,borderColor:t.line},
    qrBox:{padding:10,borderRadius:16,backgroundColor:'#FFFFFF'}
  });
}

const LAYOUT_STYLES={light:makeLayout(themes.light),dark:makeLayout(themes.dark)};

function ThemeChoiceCards({value,onSelect,layout}){
  const {c:tc,s:ts}=useTheme();
  const options=[
    {
      id:'light',
      title:'Açık Tema',
      sub:'Sıcak kâğıt · Gündüz',
      Icon:Sun,
      bg:'#FAF7F2',
      cardBg:'#FFFDF9',
      line:'#E2D6EF',
      lip:'#C9B6E0',
      ink:'#291D35',
      muted:'#5E506A',
      accent:'#6B21A8',
      accentSoft:'#EDE3FA',
      iconColor:'#B45309',
      iconWell:'#FEF3C7'
    },
    {
      id:'dark',
      title:'Koyu Tema',
      sub:'Gece mürdümü · Odak',
      Icon:Moon,
      bg:'#130D1C',
      cardBg:'#1E162B',
      line:'#483663',
      lip:'#09050F',
      ink:'#FAF7F2',
      muted:'#C6B8D9',
      accent:'#C084FC',
      accentSoft:'#3B275C',
      iconColor:'#FFC59E',
      iconWell:'#2E1B47'
    }
  ];

  return <View style={layout.themeRow}>
    {options.map(opt=>{
      const active=value===opt.id;
      const Icon=opt.Icon;
      return <Pressable key={opt.id} accessibilityRole="button" accessibilityState={{selected:active}}
        onPress={()=>{haptic.theme();onSelect(opt.id);}}
        style={({pressed})=>[
          layout.themeCard,
          {
            backgroundColor:opt.cardBg,
            borderColor:active?tc.plum:opt.line,
            borderBottomColor:active?tc.plumEdge:opt.lip
          },
          pressed&&ts.pressed
        ]}>
        <View style={[layout.themePreviewFrame,{backgroundColor:opt.bg,borderColor:opt.line}]}>
          <View style={layout.themePreviewRow}>
            <View style={[layout.themePreviewDot,{backgroundColor:opt.accent}]}/>
            <View style={[layout.themePreviewBar,{backgroundColor:opt.accentSoft}]}/>
          </View>
          <View style={[layout.themePreviewTrack,{backgroundColor:opt.accentSoft}]}>
            <View style={[layout.themePreviewFill,{backgroundColor:opt.accent}]}/>
          </View>
          <View style={layout.themePreviewRow}>
            <View style={{width:38,height:14,borderRadius:7,backgroundColor:opt.accentSoft}}/>
            <View style={{width:52,height:14,borderRadius:7,backgroundColor:opt.accent}}/>
          </View>
        </View>
        <View style={layout.themeMetaRow}>
          <View style={[layout.tileIcon,{backgroundColor:opt.iconWell}]}>
            <Icon size={17} color={opt.iconColor} strokeWidth={2.2}/>
          </View>
          <View style={{flex:1}}>
            <Text style={[ts.field,{color:opt.ink}]}>{opt.title}</Text>
            <Text style={[ts.meta,{color:opt.muted,fontSize:12}]}>{opt.sub}</Text>
          </View>
          <View style={[layout.themeCheck,{borderColor:active?tc.plum:opt.line,backgroundColor:active?tc.plumBright:'transparent'}]}>
            {active&&<Check size={13} color="#FFFFFF" strokeWidth={3}/>}
          </View>
        </View>
      </Pressable>;
    })}
  </View>;
}

function CategoryTrash({name,onPress}){
  const {c:colors,s:styles}=useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={name+' kategorisini sil'} onPress={onPress}
    style={({pressed})=>[{width:44,height:44,alignItems:'center',justifyContent:'center'},pressed&&styles.pressed]}>
    <Trash2 size={19} color={colors.dangerInk}/>
  </Pressable>;
}

function FloatingPanel({title,onClose,children,footer}){
  const {c:colors,s:styles,dark}=useTheme();
  return <View style={[StyleSheet.absoluteFill,{zIndex:80,elevation:16}]} accessibilityViewIsModal>
    <Pressable style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(16,9,26,0.48)'}]}
      onPress={onClose} accessible={false} importantForAccessibility="no"/>
    <KeyboardAvoidingView pointerEvents="box-none" style={{flex:1,alignItems:'center',justifyContent:'center',padding:16}}
      behavior={Platform.OS==='ios'?'padding':undefined}>
      <EntryMotion style={{width:'100%',maxWidth:470,maxHeight:'88%',flexShrink:1,borderRadius:24,padding:15,
        gap:12,backgroundColor:colors.paper,borderWidth:1,borderColor:colors.edge,boxShadow:dark?'0 16px 48px #10091A80':'0 16px 48px #291D3540'}}>
        <View style={styles.between}>
          <Text accessibilityRole="header" style={[styles.title,{flex:1}]}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={onClose}
            style={({pressed})=>[{width:40,height:40,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:colors.lavender},pressed&&styles.pressed]}>
            <X size={19} color={colors.plum}/>
          </Pressable>
        </View>
        <ScrollView style={{flexGrow:0,flexShrink:1}} contentContainerStyle={{gap:10}}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {children}
        </ScrollView>
        {footer}
      </EntryMotion>
    </KeyboardAvoidingView>
  </View>;
}

function CategoryEditor({names,kind,onAdd,onDelete,selected,onPick}){
  const {c:colors,s:styles}=useTheme();
  const [name,setName]=useState('');
  const isTag=kind==='tag';
  const fieldLabel=isTag?'Yeni alt kategori adı':'Yeni ders adı';
  function add(){
    if(onAdd(name))setName('');
  }
  return <EntryMotion motionKey={kind} style={{gap:8}}>
    <View style={[styles.row,{flexWrap:'nowrap'}]}>
      <TextInput style={[styles.input,{flex:1,minWidth:0}]} accessibilityLabel={fieldLabel}
        placeholder={fieldLabel} placeholderTextColor={colors.muted} value={name} onChangeText={setName} maxLength={60}
        returnKeyType="done" onSubmitEditing={()=>{if(name.trim())add();}}/>
      <Button title="Ekle" icon={Plus} primary disabled={!name.trim()} onPress={add}/>
    </View>
    {(isTag?['',...names]:names).map(value=>{
      const fixed=isTag?!value:PRESET_SUBJECTS.includes(value);
      const label=value||'Genel';
      return <View key={value} style={{flexDirection:'row',alignItems:'center',minHeight:44,paddingHorizontal:8,
        borderBottomWidth:1,borderColor:colors.line,backgroundColor:onPick&&selected===value?colors.lavender:'transparent',borderRadius:10}}>
        {onPick?<Pressable accessibilityRole="button" accessibilityState={{selected:selected===value}}
          onPress={()=>onPick(value)} style={{flex:1,minHeight:44,alignItems:'center',flexDirection:'row',gap:8}}>
          <Text style={[styles.bodyText,{flex:1}]}>{label}</Text>
          {selected===value&&<Check size={17} color={colors.plum}/>}
        </Pressable>:<Text style={[styles.bodyText,{flex:1}]}>{label}</Text>}
        {!fixed&&<CategoryTrash name={label} onPress={()=>onDelete(value)}/>}
      </View>;
    })}
  </EntryMotion>;
}

function SetupWizard({data,theme,onSelectTheme,onFinish,onCancel,canCancel,onDeleteCategory,onAddTag}){
  const {c:tc,dark,s:ts}=useTheme();
  const layout=LAYOUT_STYLES[theme];
  const {width,height}=useWindowDimensions();
  const wide=width>height||width>=760;

  // 0: Theme, 1: Subjects, 2: Per-subject subcategory + minutes, 3: Summary + optional first PDF
  const [step,setStep]=useState(0);
  const [subjIndex,setSubjIndex]=useState(0);
  const librarySubjects=[...new Set([...data.subjects,...data.books.map(b=>b.subject),...data.goals.map(g=>g.subject)])].filter(v=>v&&v!=='+');
  const [selSubjects,setSelSubjects]=useState(()=>data.planSubjects?.length?data.planSubjects:librarySubjects.length?librarySubjects:['Matematik','Türkçe']);
  const [addedSubjects,setAddedSubjects]=useState([]);
  const [showAddSubj,setShowAddSubj]=useState(false);
  const [newSubject,setNewSubject]=useState('');

  const [subjectPlans,setSubjectPlans]=useState(()=>{
    const map={};
    for(const g of data.goals){
      if(g.subject&&g.subject!=='+'){
        const d=parseDays(g.days,g.minutes);
        (map[g.subject]??=[]).push({tag:g.tag||'',minutes:g.minutes,days:d,
          reminderEnabled:g.reminder_enabled!==0,reminderTime:g.reminder_time});
      }
    }
    return map;
  });
  const [askingAnother,setAskingAnother]=useState(false);
  const [draftTag,setDraftTag]=useState('');
  const [draftMinutes,setDraftMinutes]=useState(60);
  const [draftDays,setDraftDays]=useState(null);
  const [dayEditor,setDayEditor]=useState(null);
  const [tagEditor,setTagEditor]=useState(null);

  const [stagedAsset,setStagedAsset]=useState(null);
  const [bookSub,setBookSub]=useState(()=>selSubjects[0]||'Matematik');
  const [bookTag,setBookTag]=useState('');
  const [bookCounts,setBookCounts]=useState(true);
  const [addedBooks,setAddedBooks]=useState([]);

  const slideAnim=useRef(new Animated.Value(0)).current;
  const fadeAnim=useRef(new Animated.Value(1)).current;
  const scaleAnim=useRef(new Animated.Value(1)).current;
  const numPopAnim=useRef(new Animated.Value(1)).current;
  const progressAnim=useRef(new Animated.Value(0)).current;

  const totalSteps=3+selSubjects.length; // Theme + Subjects + each subject + Summary
  const currentProgressStep=step===0?1:step===1?2:step===2?3+subjIndex:totalSteps;
  const progressRatio=totalSteps>0?currentProgressStep/totalSteps:1;

  function triggerTransition(dir){
    slideAnim.setValue(dir*34);
    fadeAnim.setValue(0.18);
    scaleAnim.setValue(0.97);
    Animated.parallel([
      Animated.spring(slideAnim,{toValue:0,damping:21,stiffness:240,mass:0.82,useNativeDriver:true}),
      Animated.spring(scaleAnim,{toValue:1,damping:18,stiffness:220,useNativeDriver:true}),
      Animated.timing(fadeAnim,{toValue:1,duration:220,easing:Easing.out(Easing.cubic),useNativeDriver:true})
    ]).start();
  }

  useEffect(()=>{
    Animated.spring(progressAnim,{
      toValue:progressRatio,
      damping:20,stiffness:180,useNativeDriver:false
    }).start();
  },[progressRatio]);

  function loadDraftForSubject(sub){
    const first=subjectPlans[sub]?.[0];
    setDraftTag(first?.tag||'');
    setDraftMinutes(first?.minutes??60);
    setDraftDays(first?.days||null);
    setAskingAnother(false);
  }

  function goBack(){
    Keyboard.dismiss();
    haptic.tap();
    if(step===3){
      const lastSub=selSubjects[Math.max(0,selSubjects.length-1)];
      setStep(2);
      setSubjIndex(Math.max(0,selSubjects.length-1));
      loadDraftForSubject(lastSub);
      triggerTransition(-1);
    }else if(step===2){
      if(askingAnother){
        setAskingAnother(false);
        triggerTransition(-1);
      }else if(subjIndex>0){
        const prevSub=selSubjects[subjIndex-1];
        setSubjIndex(i=>i-1);
        loadDraftForSubject(prevSub);
        triggerTransition(-1);
      }else{
        setStep(1);
        triggerTransition(-1);
      }
    }else if(step===1){
      setStep(0);
      triggerTransition(-1);
    }else if(canCancel){
      onCancel();
    }
  }

  useEffect(()=>{
    const hw=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(dayEditor){Keyboard.dismiss();setDayEditor(null);return true;}
      if(tagEditor){Keyboard.dismiss();setTagEditor(null);return true;}
      if(step>0||canCancel){goBack();return true;}
      return true;
    });
    return ()=>hw.remove();
  },[step,subjIndex,askingAnother,selSubjects,subjectPlans,canCancel,tagEditor,dayEditor]);

  function popReadout(){
    numPopAnim.setValue(0.88);
    Animated.spring(numPopAnim,{toValue:1,damping:12,stiffness:280,useNativeDriver:true}).start();
  }

  function toggleSubject(val){
    haptic.pick();
    setSelSubjects(prev=>prev.includes(val)?(prev.length>1?prev.filter(x=>x!==val):prev):[...prev,val]);
  }

  function addCustomSubject(){
    const v=newSubject.trim();
    if(!v||v==='+'||v==='Tümü')return;
    haptic.success();
    if(!PRESET_SUBJECTS.includes(v)&&!librarySubjects.includes(v))setAddedSubjects(prev=>[...new Set([...prev,v])]);
    if(!selSubjects.includes(v))setSelSubjects(prev=>[...prev,v]);
    setNewSubject('');setShowAddSubj(false);Keyboard.dismiss();
  }

  const activeSubject=selSubjects[subjIndex]||selSubjects[0]||'Matematik';
  const currentEntries=subjectPlans[activeSubject]||[];

  function selectDraftTag(value){
    const entry=currentEntries.find(item=>item.tag===value);
    setDraftTag(value);
    if(entry)setDraftMinutes(entry.minutes);
    setDraftDays(entry?.days||null);
  }

  function changeDraftMinutes(minutes){
    setDraftDays(days=>minutes>0&&days?days.map(value=>value===draftMinutes?minutes:value):null);
    setDraftMinutes(minutes);
    popReadout();
  }

  function nextFromTheme(){
    haptic.tap();
    setStep(1);
    triggerTransition(1);
  }

  function nextFromSubjects(){
    haptic.tap();
    setSubjIndex(0);
    loadDraftForSubject(selSubjects[0]||'Matematik');
    setStep(2);
    triggerTransition(1);
  }

  function advanceSubjectOrSummary(){
    haptic.tap();
    setAskingAnother(false);
    Keyboard.dismiss();
    if(subjIndex<selSubjects.length-1){
      const nextSub=selSubjects[subjIndex+1];
      setSubjIndex(i=>i+1);
      loadDraftForSubject(nextSub);
      triggerTransition(1);
    }else{
      const firstSub=selSubjects[0]||'Matematik';
      setBookSub(firstSub);
      setBookTag(subjectPlans[firstSub]?.[0]?.tag||'');
      setStep(3);
      triggerTransition(1);
    }
  }

  function commitDraftAndAsk(){
    Keyboard.dismiss();
    if(draftMinutes<=0){
      advanceSubjectOrSummary();
      return;
    }
    haptic.success();
    setSubjectPlans(prev=>{
      const curr=prev[activeSubject]||[];
      const rest=curr.filter(item=>item.tag!==draftTag);
      const existing=curr.find(item=>item.tag===draftTag);
      const days=draftDays||makeWeekDays(draftMinutes);
      return {...prev,[activeSubject]:[...rest,{...existing,tag:draftTag,minutes:draftMinutes,days}]};
    });
    setAskingAnother(true);
    triggerTransition(1);
  }

  function addAnotherSubcategory(){
    haptic.tap();
    const used=new Set((subjectPlans[activeSubject]||[]).map(x=>x.tag));
    const candidate=['',...data.tags].find(t=>!used.has(t));
    setDraftTag(candidate??null);
    setDraftMinutes(45);
    setDraftDays(null);
    setAskingAnother(false);
    if(candidate===undefined)setTagEditor('goal');
    triggerTransition(1);
  }

  function removeSubjectPlanEntry(sub,tagToRemove){
    haptic.tap();
    const nextList=(subjectPlans[sub]||[]).filter(item=>item.tag!==tagToRemove);
    setSubjectPlans(prev=>({...prev,[sub]:nextList}));
    if(sub===activeSubject&&!nextList.length){setAskingAnother(false);triggerTransition(-1);}
  }

  async function pickSetupPdf(){
    haptic.tap();
    try{
      const result=await Picker.getDocumentAsync({type:'application/pdf',copyToCacheDirectory:true});
      if(!result.canceled){haptic.pick();setStagedAsset(result.assets[0]);}
    }catch(e){Alert.alert('PDF seçilemedi',e.message);}
  }

  function publishStagedBook(){
    if(!stagedAsset)return;
    const sub=(bookSub||'+').trim();
    try{
      importBook(stagedAsset,sub,sub==='+'?'':(bookTag||'').trim(),sub!=='+'||bookCounts,true);
      haptic.success();
      setAddedBooks(prev=>[{name:stagedAsset.name,subject:sub,tag:sub==='+'?'':bookTag},...prev]);
      setStagedAsset(null);
    }catch(e){Alert.alert('Kitap eklenemedi',e.message);}
  }

  function finish(){
    haptic.success();
    const plans=selSubjects.flatMap(sub=>(subjectPlans[sub]||[]).filter(cfg=>cfg.minutes>0).map(cfg=>({
      subject:sub,
      tag:cfg.tag||'',
      minutes:cfg.minutes,
      days:cfg.days||makeWeekDays(cfg.minutes),
      reminder_enabled:cfg.reminderEnabled!==false,
      reminder_time:cfg.reminderTime||'19:00'
    })));
    saveSetup({subjects:selSubjects,customSubjects:[...librarySubjects,...addedSubjects],plans});
    onFinish();
  }

  const allSubjectChoices=[...new Set([...PRESET_SUBJECTS,...librarySubjects,...addedSubjects])];
  const activeMeta=subjectMeta(activeSubject,dark);
  const ActiveIcon=activeMeta.Icon;

  const mascotCopy=step===0
    ?{msg:`Selam, ben ${DURI_NAME}! Çalışma köşemizi kuralım mı? Hangisi gözüne daha rahat geliyor?`,mood:'cheer'}
    :step===1
      ?{msg:'Bu aralar hangi derslere çalışıyorsun? Seç, sürelerine birlikte bakalım.',mood:'curious'}
      :step===2
        ?(askingAnother
          ?{msg:`${activeSubject} tamam! Başka bir alt kategoriye de süre koyalım mı?`,mood:'celebrate'}
          :{msg:`Sıra ${activeSubject} dersinde. Önce alt kategoriyi seç, sonra günde kaç dakika ayıracağını belirle.`,mood:'focus'})
        :{msg:'Yaşasın, plan hazır! İlk kitabını ekleyelim mi?',mood:'celebrate'};

  const artStep=step===0?'theme':step===1?0:step===2?2:3;

  const stepContent=<>
    {/* STEP 0: THEME PICKER */}
    {step===0&&<View style={ts.card}>
      <View style={ts.between}>
        <Text accessibilityRole="header" style={ts.title}>Çalışma temanı seç</Text>
        <View style={[layout.countBadge]}><Text style={layout.countText}>Adım 1</Text></View>
      </View>
      <Text style={ts.meta}>İstediğin zaman ana ekrandaki tema düğmesinden tek dokunuşla değiştirebilirsin.</Text>
      <ThemeChoiceCards value={theme} onSelect={onSelectTheme} layout={layout}/>
    </View>}

    {/* STEP 1: SUBJECT PICKER */}
    {step===1&&<View style={ts.card}>
      <View style={ts.between}>
        <Text accessibilityRole="header" style={ts.title}>Hangi dersleri çalışacaksın?</Text>
        <View style={layout.countBadge}><Text style={layout.countText}>{selSubjects.length} seçili</Text></View>
      </View>
      <View style={layout.grid}>
        {allSubjectChoices.map(v=>{
          const active=selSubjects.includes(v);
          const meta=subjectMeta(v,dark);
          const Icon=meta.Icon;
          return <View key={v} style={{flexBasis:'46%',flexGrow:1,minWidth:132,flexDirection:'row',alignItems:'center'}}>
          <Pressable accessibilityRole="button" accessibilityState={{selected:active}} onPress={()=>toggleSubject(v)}
            style={({pressed})=>[
              layout.subjectTile,
              {flexBasis:0,minWidth:0},
              {
                backgroundColor:active?meta.bar:meta.tint,
                borderColor:active?meta.bar:meta.edge,
                borderBottomColor:active?meta.barLip:meta.lip
              },
              pressed&&ts.pressed
            ]}>
            <View style={[layout.tileIcon,{backgroundColor:active?'rgba(255,255,255,0.20)':(dark?'rgba(0,0,0,0.22)':'#FFFFFF')}]}>
              <Icon size={17} color={active?'#FFFFFF':meta.accent} strokeWidth={2.2}/>
            </View>
            <View style={{flex:1,minWidth:0}}>
              <Text numberOfLines={1} style={[layout.tileText,{color:active?'#FFFFFF':tc.ink}]}>{v}</Text>
              <Text numberOfLines={1} style={[layout.tileDomain,{color:active?'rgba(255,255,255,0.82)':tc.muted}]}>{meta.domain}</Text>
            </View>
            <View style={[layout.tileCheck,active&&{backgroundColor:'rgba(255,255,255,0.25)',borderColor:'rgba(255,255,255,0.6)'}]}>
              {active&&<Check size={12} color="#FFF" strokeWidth={3}/>}
            </View>
          </Pressable>
          {!PRESET_SUBJECTS.includes(v)&&<CategoryTrash name={v} onPress={()=>onDeleteCategory('subject',v,()=>{
            setAddedSubjects(prev=>prev.filter(name=>name!==v));
            setSelSubjects(prev=>{const next=prev.filter(name=>name!==v);return next.length?next:['Matematik'];});
            setSubjectPlans(prev=>{const next={...prev};delete next[v];return next;});
          })}/>}
          </View>;
        })}
      </View>
      {!showAddSubj?<Button title="+ Başka ders ekle" icon={Plus} onPress={()=>setShowAddSubj(true)}/>:
      <View style={layout.inlineAdd}>
        <TextInput style={[ts.input,layout.flex]} autoFocus placeholder="Ders adı yaz (ör. Geometri)" placeholderTextColor={tc.muted} value={newSubject} onChangeText={setNewSubject} maxLength={40} onSubmitEditing={addCustomSubject}/>
        <Button title="Ekle" primary onPress={addCustomSubject}/>
      </View>}
    </View>}

    {/* STEP 2: PER-SUBJECT SUBCATEGORY + DAILY MINUTES */}
    {step===2&&!askingAnother&&<View style={ts.card}>
      <View style={layout.subjectBanner}>
        <View style={[layout.bigSubjectIcon,{backgroundColor:activeMeta.tint,borderColor:activeMeta.edge,borderBottomColor:activeMeta.lip}]}>
          <ActiveIcon size={22} color={activeMeta.accent} strokeWidth={2.2}/>
        </View>
        <View style={{flex:1}}>
          <Text style={layout.kicker}>Ders {subjIndex+1} / {selSubjects.length}</Text>
          <Text accessibilityRole="header" style={ts.title}>{activeSubject}</Text>
        </View>
      </View>

      {currentEntries.length>0&&<View style={layout.addedStrip}>
        <Text style={ts.meta}>Bu derse eklenen hedefler:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
          {currentEntries.map(item=><CategoryChip key={item.tag||'genel'} tag={item.tag} title={item.tag||'Genel'} badge={formatMinutes(item.minutes)} added onPress={()=>selectDraftTag(item.tag)}/>)}
        </ScrollView>
      </View>}

      <Text style={layout.subLabel}>1. Alt kategori seç</Text>
      <Button title={draftTag===null?'Alt kategori seç':draftTag||'Genel'} icon={ChevronDown} onPress={()=>setTagEditor('goal')}/>

      <Text style={layout.subLabel}>2. Günde kaç dakika çalışacaksın?</Text>
      <View style={layout.durationShowcase}>
        <Pressable accessibilityRole="button" accessibilityLabel="15 dakika azalt" onPress={()=>{haptic.pick();changeDraftMinutes(Math.max(0,draftMinutes-15));}} style={({pressed})=>[layout.stepperBtn,pressed&&ts.pressed]}>
          <Minus size={18} color={tc.plum}/>
        </Pressable>
        <Animated.View style={{alignItems:'center',transform:[{scale:numPopAnim}]}}>
          <Text style={layout.durationReadout}>{draftMinutes>0?formatMinutes(draftMinutes):'Hedefsiz'}</Text>
          <Text style={ts.meta}>{activeSubject}{draftTag?` › ${draftTag}`:' › Genel'}</Text>
        </Animated.View>
        <Pressable accessibilityRole="button" accessibilityLabel="15 dakika artır" onPress={()=>{haptic.pick();changeDraftMinutes(Math.min(480,draftMinutes+15));}} style={({pressed})=>[layout.stepperBtn,pressed&&ts.pressed]}>
          <Plus size={18} color={tc.plum}/>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
        {QUICK_MINUTES.map(m=><Button key={m} title={`${m} dk`} hapticType="pick" selected={draftMinutes===m} onPress={()=>changeDraftMinutes(m)}/>)}
        <Button title="Hedefsiz" hapticType="pick" selected={draftMinutes===0} onPress={()=>changeDraftMinutes(0)}/>
      </ScrollView>

      <Button title="Detaylı belirle" icon={CalendarDays}
        onPress={()=>setDayEditor((draftDays||makeWeekDays(draftMinutes||60)).map(String))}/>
    </View>}

    {/* STEP 2B: ADD ANOTHER SUBCATEGORY */}
    {step===2&&askingAnother&&<View style={ts.card}>
      <View style={layout.subjectBanner}>
        <View style={[layout.bigSubjectIcon,{backgroundColor:activeMeta.tint,borderColor:activeMeta.edge,borderBottomColor:activeMeta.lip}]}>
          <ActiveIcon size={22} color={activeMeta.accent} strokeWidth={2.2}/>
        </View>
        <View style={{flex:1}}>
          <Text style={layout.kicker}>{activeSubject} · Kayıtlı hedefler</Text>
          <Text accessibilityRole="header" style={ts.title}>Başka alt kategori ekleyelim mi?</Text>
        </View>
      </View>

      <View style={{gap:8}}>
        {currentEntries.map(item=><View key={item.tag||'genel'} style={layout.planItem}>
          <CheckCircle2 size={18} color={tc.emerald}/>
          <View style={{flex:1}}>
            <Text style={ts.field}>{activeSubject} › {item.tag||'Genel'}</Text>
            <Text style={ts.meta}>{item.days?.some(day=>day!==item.minutes)?`Haftada ${formatMinutes(item.days.reduce((sum,day)=>sum+day,0))}`:`Günde ${formatMinutes(item.minutes)}`}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Bu alt kategoriyi kaldır" onPress={()=>removeSubjectPlanEntry(activeSubject,item.tag)} style={({pressed})=>[layout.trashBtn,pressed&&ts.pressed]}>
            <Trash2 size={16} color={tc.dangerInk}/>
          </Pressable>
        </View>)}
      </View>

      <Button title="+ Başka alt kategoriye de süre koy" icon={Plus} onPress={addAnotherSubcategory}/>
    </View>}

    {/* STEP 3: SUMMARY + OPTIONAL FIRST PDF */}
    {step===3&&<>
      <View style={ts.card}>
        <View style={ts.between}>
          <Text style={ts.field}>Oluşturduğun Çalışma Planı</Text>
          <View style={layout.countBadge}><Text style={layout.countText}>{selSubjects.length} ders</Text></View>
        </View>
        <View style={layout.goalGrid}>
          {selSubjects.flatMap(sub=>{
            const items=subjectPlans[sub]||[];
            const meta=subjectMeta(sub,dark);
            const Icon=meta.Icon;
            if(!items.length){
              return [<View key={sub} style={[layout.planItem,{flexGrow:1,flexBasis:'46%',minWidth:170}]}>
                <View style={[layout.tileIcon,{backgroundColor:meta.tint}]}><Icon size={16} color={meta.accent}/></View>
                <View style={{flex:1,minWidth:0}}>
                  <Text numberOfLines={1} style={ts.field}>{sub}</Text>
                  <Text style={ts.meta}>Serbest</Text>
                </View>
                <CheckCircle2 size={17} color={tc.emerald}/>
              </View>];
            }
            return items.map(cfg=><View key={`${sub}::${cfg.tag}`} style={[layout.planItem,{flexGrow:1,flexBasis:'46%',minWidth:170}]}>
              <View style={[layout.tileIcon,{backgroundColor:meta.tint}]}><Icon size={16} color={meta.accent}/></View>
              <View style={{flex:1,minWidth:0}}>
                <Text numberOfLines={1} style={ts.field}>{sub}{cfg.tag?` › ${cfg.tag}`:''}</Text>
                <Text style={ts.meta}>{formatMinutes(cfg.minutes)}{cfg.sundayOff?' · Paz 0':''}</Text>
              </View>
              <CheckCircle2 size={17} color={tc.emerald}/>
            </View>);
          })}
        </View>
      </View>

      <View style={ts.card}>
        <Pressable accessibilityRole="button" onPress={pickSetupPdf} style={({pressed})=>[layout.dropZone,pressed&&ts.pressed]}>
          <View style={layout.dropIcon}><Upload size={20} color={tc.plum}/></View>
          <Text style={ts.field}>{stagedAsset?'Başka PDF seç':'İlk PDF kitabını seç (isteğe bağlı)'}</Text>
          <Text style={[ts.meta,layout.center]}>İstersen hemen ekle, istersen doğrudan başla</Text>
        </Pressable>

        {stagedAsset&&<View style={layout.stagedBox}>
          <View style={ts.book}><Cover seed={stagedAsset.name.length}/><Text numberOfLines={2} style={[ts.bookTitle,{flex:1}]}>{stagedAsset.name}</Text></View>
          <Text style={layout.subLabel}>Hangi derse eklensin?</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
            {[...selSubjects,'+'].map(v=><SubjectPill key={v} subject={v} title={v==='+'?'+ Sonra düzenle':v} selected={bookSub===v} compact onPress={()=>{setBookSub(v);setBookTag(subjectPlans[v]?.[0]?.tag||'');}}/>)}
          </ScrollView>
          {bookSub==='+'?<View style={ts.row}><Switch trackColor={{true:tc.plumBright}} value={bookCounts} onValueChange={setBookCounts}/><Text style={[ts.bodyText,layout.flex]}>Çalışma süresine dahil et</Text></View>:
          <Button title={bookTag||'Genel'} icon={ChevronDown} onPress={()=>setTagEditor('book')}/>}
          <Button title="Kitaplığa ekle" icon={Check} primary onPress={publishStagedBook}/>
        </View>}

        {addedBooks.length>0&&<View style={{gap:6}}>
          {addedBooks.map((b,i)=><View key={`${b.name}-${i}`} style={layout.planItem}>
            <CheckCircle2 size={17} color={tc.emerald}/>
            <Text numberOfLines={1} style={[ts.field,{flex:1}]}>{b.name}</Text>
            <Text style={ts.meta}>{b.subject}</Text>
          </View>)}
        </View>}
      </View>
    </>}
  </>;

  const footer=<View style={layout.wizardFooter}>
    {step>0?<Button title="Geri" icon={ChevronLeft} quiet onPress={goBack}/>:<View/>}
    {step===0?<Button title="Devam et" icon={ArrowRight} primary onPress={nextFromTheme}/>:
    step===1?<Button title={`Devam et (${selSubjects.length} ders)`} icon={ArrowRight} primary onPress={nextFromSubjects}/>:
    step===2?(askingAnother
      ?<Button title={subjIndex<selSubjects.length-1?`Sıradaki: ${selSubjects[subjIndex+1]}`:'Özete geç'} icon={ArrowRight} primary onPress={advanceSubjectOrSummary}/>
      :<Button title="İleri" icon={ArrowRight} primary disabled={draftTag===null&&draftMinutes>0} onPress={commitDraftAndAsk}/>):
    <Button title="Başlayalım!" icon={Sparkles} primary hapticType="success" onPress={finish}/>}
  </View>;

  return <SafeAreaView style={ts.root}>
    <AmbientCanvas/>
    <KeyboardAvoidingView style={layout.flex} behavior={Platform.OS==='ios'?'padding':undefined}>
      {wide?<View style={layout.wizardShell}>
        <View style={ts.between}>
          <BrandLockup compact/>
          <View style={ts.row}>
            <Text style={layout.stepCountText}>{currentProgressStep} / {totalSteps}</Text>
            {canCancel&&<Button title="Kapat" quiet onPress={onCancel}/>}
          </View>
        </View>
        <View style={layout.smoothTrack}>
          <Animated.View style={[layout.smoothFill,{width:progressAnim.interpolate({inputRange:[0,1],outputRange:['8%','100%']})}]}/>
        </View>
        <View style={layout.wizardStage}>
          <View style={layout.wizardLeft}>
            <SetupArt step={artStep}/>
            <MascotBubble message={mascotCopy.msg} mood={mascotCopy.mood}/>
            {step<2&&<View style={ts.card}>
              <Text style={layout.kicker}>Kurulum adımları</Text>
              <View style={layout.weekStrip}>
                {[{n:0,label:'1. Tema'},{n:1,label:'2. Dersler'},{n:2,label:'3. Süreler'},{n:3,label:'4. PDF'}].map(item=>{
                  const current=step===item.n;
                  const passed=step>item.n;
                  return <View key={item.n} style={[layout.weekDayBox,current&&layout.weekDayToday,passed&&{backgroundColor:tc.emeraldSoft,borderColor:tc.emerald,borderBottomColor:tc.emeraldLip}]}>
                    <Text style={[layout.weekDayVal,{fontSize:11,color:passed?tc.emeraldInk:current?tc.plum:tc.muted}]}>{passed?'✓ ':''}{item.label}</Text>
                  </View>;
                })}
              </View>
            </View>}
            {step>=2&&<View style={ts.card}>
              <Text style={layout.kicker}>Seçili dersler</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
                {selSubjects.map((sub,i)=>{
                  const doneCount=(subjectPlans[sub]||[]).length;
                  return <SubjectPill key={sub} subject={sub} compact selected={step===2&&i===subjIndex} badge={doneCount>0?`${doneCount}`:undefined} onPress={()=>{
                    if(step===2){setSubjIndex(i);loadDraftForSubject(sub);triggerTransition(1);}
                  }}/>;
                })}
              </ScrollView>
            </View>}
          </View>
          <View style={layout.wizardRight}>
            <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{gap:12,paddingBottom:8}}>
              <Animated.View style={{gap:12,opacity:fadeAnim,transform:[{translateX:slideAnim},{scale:scaleAnim}]}}>
                {stepContent}
              </Animated.View>
            </ScrollView>
            {footer}
          </View>
        </View>
      </View>:
      <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={ts.sheet}>
        <View style={ts.between}>
          <BrandLockup compact/>
          <View style={ts.row}>
            <Text style={layout.stepCountText}>{currentProgressStep} / {totalSteps}</Text>
            {canCancel&&<Button title="Kapat" quiet onPress={onCancel}/>}
          </View>
        </View>
        <View style={layout.smoothTrack}>
          <Animated.View style={[layout.smoothFill,{width:progressAnim.interpolate({inputRange:[0,1],outputRange:['8%','100%']})}]}/>
        </View>
        <Animated.View style={{gap:12,opacity:fadeAnim,transform:[{translateX:slideAnim},{scale:scaleAnim}]}}>
          <SetupArt step={artStep}/>
          <MascotBubble message={mascotCopy.msg} mood={mascotCopy.mood}/>
          {stepContent}
        </Animated.View>
        {footer}
      </ScrollView>}
    </KeyboardAvoidingView>
    {tagEditor&&<FloatingPanel title="Alt kategori seç" onClose={()=>{Keyboard.dismiss();setTagEditor(null);}}>
      <CategoryEditor kind="tag" names={data.tags} selected={tagEditor==='book'?bookTag:draftTag}
        onPick={value=>{Keyboard.dismiss();(tagEditor==='book'?setBookTag:selectDraftTag)(value);setTagEditor(null);}}
        onAdd={name=>onAddTag(name)}
        onDelete={name=>onDeleteCategory('tag',name,()=>{
          if(draftTag===name)setDraftTag('');
          if(bookTag===name)setBookTag('');
          setSubjectPlans(prev=>Object.fromEntries(Object.entries(prev).map(([subject,entries])=>[subject,entries.filter(entry=>entry.tag!==name)])));
        })}/>
    </FloatingPanel>}
    {dayEditor&&<FloatingPanel title="Günlük çalışma süreleri" onClose={()=>{Keyboard.dismiss();setDayEditor(null);}}
      footer={<Button title="Uygula" primary disabled={!dayEditor.some(value=>Number(value)>0)} onPress={()=>{
        const days=dayEditor.map(value=>Number(value)||0);
        setDraftDays(days);
        if(!draftMinutes)setDraftMinutes(days.find(Boolean));
        Keyboard.dismiss();setDayEditor(null);
      }}/>}>
      <Text style={ts.meta}>Her gün için dakika gir. Dinlenme gününe 0 yaz.</Text>
      {DAYS.map(({idx,short})=><View key={idx} style={ts.between}>
        <Text style={ts.field}>{short}</Text>
        <TextInput style={[ts.input,{width:96}]} accessibilityLabel={short+' çalışma dakikası'} keyboardType="number-pad"
          value={dayEditor[idx]} maxLength={4} onChangeText={value=>{
            const digits=value.replace(/\D/g,'');
            setDayEditor(current=>current.map((day,index)=>index!==idx?day:Number(digits)>1440?'1440':digits));
          }}/>
      </View>)}
    </FloatingPanel>}
  </SafeAreaView>;
}

function Home({theme,onChangeTheme,onPreviewSplash}){
  const {c:tc,dark,s:ts}=useTheme();
  const layout=LAYOUT_STYLES[theme];

  const [data,refresh]=useState(dashboard),[reader,setReader]=useState(null),[filter,setFilter]=useState('Tümü');
  const [setupOpen,setSetupOpen]=useState(!data.onboarded);
  const [form,setForm]=useState(null),[asset,setAsset]=useState(null),[editingBook,setEditingBook]=useState(null);
  const [subject,setSubject]=useState('Matematik'),[tag,setTag]=useState(''),[counts,setCounts]=useState(true);
  const [goalHours,setGoalHours]=useState('1'),[goalMins,setGoalMins]=useState('0'),[goalDays,setGoalDays]=useState(()=>makeWeekDays(60,false));
  const [goalRemOn,setGoalRemOn]=useState(true),[goalRemTime,setGoalRemTime]=useState('19:00');
  const [tagFilter,setTagFilter]=useState(''),[customSubject,setCustomSubject]=useState(false);
  const [fbKind,setFbKind]=useState('Öneri'),[fbText,setFbText]=useState('');
  const [rightTab,setRightTab]=useState('goals'); // 'goals' | 'reminders' | 'sessions'
  const [duriBreak,setDuriBreak]=useState(data.duriBreak);
  const [duriDialogue,setDuriDialogue]=useState(null);
  const lastDuriCue=useRef(null);
  const greetedDuriSession=useRef(null);
  const [showAllGoals,setShowAllGoals]=useState(false);
  const [categoriesOpen,setCategoriesOpen]=useState(false);
  const [categoryKind,setCategoryKind]=useState('subject');

  // PDF Cover extraction queue + Book Options & Home Share modals
  const [failedCovers,setFailedCovers]=useState({});
  const [manualCoverJob,setManualCoverJob]=useState(null);
  const [optBook,setOptBook]=useState(null);
  const [optTitle,setOptTitle]=useState('');
  const [optCoverPage,setOptCoverPage]=useState(1);
  const [shareBook,setShareBook]=useState(null);
  const [shareMarked,setShareMarked]=useState(true);
  const [shareLink,setShareLink]=useState('');
  const [shareBusy,setShareBusy]=useState(false);

  const homeAnim=useRef(new Animated.Value(0)).current;
  const libraryScroll=useRef(null);
  const libraryPosition=useRef({contentY:0,shelfY:0});
  const {width,height}=useWindowDimensions();
  const wide=width>height||width>=680;
  const subjects=[...new Set([...(data.subjects||['Matematik','Türkçe']),...data.books.map(b=>b.subject),...data.goals.map(g=>g.subject),'+'])];
  const tags=data.tags;
  const booksInFilter=data.books.filter(book=>filter==='Tümü'||book.subject===filter);
  const tagBookCounts=new Map();
  for(const book of booksInFilter){
    if(book.tag)tagBookCounts.set(book.tag,(tagBookCounts.get(book.tag)||0)+1);
  }
  const shelfTags=tags.filter(name=>tagBookCounts.has(name));
  const shelfTag=tagBookCounts.has(tagFilter)?tagFilter:'';

  function closeCategories(){
    Keyboard.dismiss();
    setCategoriesOpen(false);
  }

  function addCategory(kind,value){
    const name=value.trim();
    const names=kind==='subject'?subjects:tags;
    if(names.some(value=>value.toLocaleLowerCase('tr')===name.toLocaleLowerCase('tr'))){
      Alert.alert('Bu kategori zaten var.');
      return false;
    }
    try{
      createCategory(kind,name);
      Keyboard.dismiss();
      refresh(dashboard());
      haptic.success();
      return true;
    }catch(e){Alert.alert('Kategori eklenemedi',e.message);return false;}
  }

  useEffect(()=>{
    if(!categoriesOpen)return;
    const handler=BackHandler.addEventListener('hardwareBackPress',()=>{closeCategories();return true;});
    return ()=>handler.remove();
  },[categoriesOpen]);

  function confirmCategoryDeletion(kind,name,afterDelete){
    const description=kind==='subject'
      ? 'Kitaplar + Alanı’na taşınacak ve bu dersin hedefleri kaldırılacak.'
      : 'Bu ortak alt kategori tüm derslerden kaldırılacak. Kitaplar kendi derslerinde kalacak ve bu alt kategorinin hedefleri kaldırılacak.';
    Alert.alert(name+' silinsin mi?',description+' Geçmiş çalışma süreleri korunacak.',[
      {text:'Vazgeç',style:'cancel'},
      {text:'Sil',style:'destructive',onPress:()=>{
        try{
          deleteCategory(kind,name);
          if(kind==='subject'&&filter===name){setFilter('Tümü');setTagFilter('');}
          if(kind==='tag'&&tagFilter===name)setTagFilter('');
          refresh(dashboard());
          afterDelete?.();
        }catch(e){Alert.alert('Kategori silinemedi',e.message);}
      }},
    ]);
  }

  useEffect(()=>{
    if(!setupOpen&&!reader){
      homeAnim.setValue(0);
      Animated.spring(homeAnim,{toValue:1,damping:22,stiffness:210,mass:0.85,useNativeDriver:true}).start();
    }
  },[setupOpen,reader,homeAnim]);

  useEffect(()=>{
    if(!form)return;
    const handler=BackHandler.addEventListener('hardwareBackPress',()=>{
      Keyboard.dismiss();setForm(form==='feedback'?'settings':null);setEditingBook(null);return true;
    });
    return ()=>handler.remove();
  },[form]);

  function stage(nextAsset){
    setSetupOpen(false);
    setEditingBook(null);
    setAsset(nextAsset);
    setSubject(filter==='Tümü'?(subjects[0]||'+'):filter);
    setTag(shelfTag||'');
    setCustomSubject(false);
    setCounts(true);
    setForm('book');
  }

  useEffect(()=>{
    let alive=true;
    async function receive(url){
      if(!url)return;
      const id=Linking.parse(url).queryParams?.id;
      if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return;
      try{
        const r=await fetch(relay()+'/'+id);
        if(!r.ok)throw Error('Paylaşılan kitap bulunamadı.');
        const file=new File(Paths.cache,id+'.pdf');file.write(new Uint8Array(await r.arrayBuffer()));
        if(alive)stage({name:'Paylaşılan kitap.pdf',uri:file.uri});
      }catch(e){if(alive)Alert.alert('Kitap alınamadı',e.message);}
    }
    Linking.getInitialURL().then(receive);
    const sub=Linking.addEventListener('url',e=>receive(e.url));return()=>{alive=false;sub.remove();};
  },[]);

  async function pick(){
    haptic.tap();
    try{const result=await Picker.getDocumentAsync({type:'application/pdf',copyToCacheDirectory:true});
      if(!result.canceled){haptic.pick();stage(result.assets[0]);}
    }catch(e){Alert.alert('PDF seçilemedi',e.message);}
  }

  function openBook(b){
    haptic.tap();
    if(!b.categorized){
      setEditingBook(b);
      setSubject(b.subject||'+');
      setTag(b.tag||'');
      setCounts(!!b.counts);
      setCustomSubject(false);
      setForm('categorize');
      return;
    }
    setReader(b);
  }

  function openMoveForm(b){
    haptic.tap();
    setEditingBook(b);
    setSubject(b.subject||'+');
    setTag(b.tag||'');
    setCounts(!!b.counts);
    setCustomSubject(false);
    setForm('move');
  }

  function save(){
    const category=subject.trim();
    if(!category)return Alert.alert('Bir ders adı gir.');
    try{
      if(form==='book'){
        const cleanTag=category==='+'?'':(tag||'').trim();
        importBook(asset,category,cleanTag,category!=='+'||counts,true);
        setFilter(category);setTagFilter(cleanTag);
      }else if(form==='move'||form==='categorize'){
        const cleanTag=category==='+'?'':(tag||'').trim();
        moveBook(editingBook.id,category,cleanTag,category!=='+'||counts,true);
        const updated={...editingBook,subject:category,tag:cleanTag,counts:category!=='+'||counts?1:0,categorized:1};
        const shouldOpen=form==='categorize';
        haptic.success();
        Keyboard.dismiss();refresh(dashboard());setForm(null);setEditingBook(null);
        if(shouldOpen)setReader(updated);
        return;
      }else if(form==='goal'){
        const h=Math.max(0,parseInt(goalHours||'0',10)||0);
        const m=Math.max(0,parseInt(goalMins||'0',10)||0);
        const totalMin=h*60+m;
        if(totalMin<1||totalMin>1440)return Alert.alert('1 dakika ile 24 saat arasında hedef gir.');
        if(!goalDays.some(d=>d>0))return Alert.alert('En az bir güne çalışma süresi ver.');
        if(goalDays.some(d=>d>1440))return Alert.alert('Günlük hedef en fazla 24 saat olabilir.');
        setGoal(category,totalMin,category==='+'?'':(tag||'').trim(),goalDays,goalRemOn,goalRemTime);
      }
      haptic.success();
      Keyboard.dismiss();refresh(dashboard());setForm(null);setEditingBook(null);
    }catch(e){Alert.alert('Kaydedilemedi',e.message);}
  }

  function loadGoal(sub,defaultTag=''){
    const match=data.goals.find(g=>g.subject===sub&&(g.tag||'')===defaultTag);
    const mins=match?.minutes??60;
    setSubject(sub);
    setTag(sub==='+'?'':defaultTag);
    setGoalHours(String(Math.floor(mins/60)));
    setGoalMins(String(mins%60));
    setGoalDays(match?parseDays(match.days,mins):makeWeekDays(mins,false));
    setGoalRemOn(match?match.reminder_enabled!==0:true);
    setGoalRemTime(match?.reminder_time||'19:00');
  }

  function openGoalForm(defaultSubject,defaultTag=''){
    haptic.tap();
    const sub=subjects.includes(defaultSubject)?defaultSubject:subjects[0]||'Matematik';
    loadGoal(sub,tags.includes(defaultTag)?defaultTag:'');
    setCustomSubject(false);
    setForm('goal');
  }

  const totalWorkedMs=data.totals.reduce((acc,row)=>acc+row.ms,0);
  const totalTodayGoalMin=data.goals.reduce((acc,g)=>acc+targetForDay(g,data.todayDow),0);
  const totalTodayGoalMs=totalTodayGoalMin*60000;
  const overallPct=totalTodayGoalMs>0?Math.min(100,Math.round((totalWorkedMs/totalTodayGoalMs)*100)):0;
  const remainingTotalMs=Math.max(0,totalTodayGoalMs-totalWorkedMs);
  const todaySessionCount=data.detailedTotals.reduce((acc,row)=>acc+(row.count||0),0);

  const weeklyWorkedMs=data.weeklyTotals.reduce((acc,row)=>acc+row.ms,0);
  const weeklyGoalMin=data.goals.reduce((acc,g)=>acc+weeklyTargetForGoal(g),0);
  const weeklyPct=weeklyGoalMin>0?Math.min(100,Math.round((weeklyWorkedMs/(weeklyGoalMin*60000))*100)):0;

  // Weekly 7-day total target minutes per weekday (Pzt -> Paz)
  const dayPlanTotals=useMemo(()=>DAYS.map(d=>{
    const total=data.goals.reduce((sum,g)=>sum+targetForDay(g,d.idx),0);
    return {...d,totalMin:total,isToday:d.idx===data.todayDow};
  }),[data.goals,data.todayDow]);

  // Subject book counts & completion status for badges on SubjectPill
  const bookCountsBySub=useMemo(()=>{
    const map={'Tümü':data.books.length};
    for(const b of data.books)map[b.subject]=(map[b.subject]||0)+1;
    return map;
  },[data.books]);

  const subjectGoalDoneMap=useMemo(()=>{
    const map={};
    for(const g of data.goals){
      const tMin=targetForDay(g,data.todayDow);
      if(tMin<=0)continue;
      const worked=data.detailedTotals
        .filter(row=>row.subject===g.subject&&(!g.tag||row.tag===g.tag))
        .reduce((sum,row)=>sum+row.ms,0);
      if(map[g.subject]===undefined)map[g.subject]=true;
      if(worked<tMin*60000)map[g.subject]=false;
    }
    return map;
  },[data.goals,data.detailedTotals,data.todayDow]);

  const breakdown=useMemo(()=>{
    const map=new Map();
    for(const g of data.goals){
      const key=`${g.subject}::${g.tag||''}`;
      map.set(key,{
        key,subject:g.subject,tag:g.tag||'',
        todayGoalMin:targetForDay(g,data.todayDow),
        weekGoalMin:weeklyTargetForGoal(g),
        ms:0,weekMs:0,sessions:0,
        days:parseDays(g.days,g.minutes)
      });
    }
    for(const t of data.detailedTotals){
      const key=`${t.subject}::${t.tag||''}`;
      const existing=map.get(key);
      if(existing){existing.ms+=t.ms;existing.sessions+=t.count||0;}
      else map.set(key,{key,subject:t.subject,tag:t.tag||'',todayGoalMin:0,weekGoalMin:0,ms:t.ms,weekMs:0,sessions:t.count||0,days:[]});
    }
    for(const w of data.weeklyTotals){
      const key=`${w.subject}::${w.tag||''}`;
      const existing=map.get(key);
      if(existing)existing.weekMs+=w.ms;
    }
    return [...map.values()].sort((a,b)=>(b.todayGoalMin>0?1:0)-(a.todayGoalMin>0?1:0)||b.ms-a.ms);
  },[data.goals,data.detailedTotals,data.weeklyTotals,data.todayDow]);

  function openDuriShelf(scope){
    haptic.pick();
    setFilter(scope.subject);
    setTagFilter(scope.tag||'');
    const {contentY,shelfY}=libraryPosition.current;
    libraryScroll.current?.scrollTo({y:wide?0:contentY+shelfY,animated:true});
  }

  function updateDuriBreak(value){
    saveDuriBreak(value);
    setDuriBreak(value);
  }

  const todayStart=new Date().setHours(0,0,0,0);
  const activeDuriBreak=duriBreak?.startedAt>=todayStart?duriBreak:null;
  const recentSession=data.recentSessions[0];
  const latestToday=recentSession?.end>todayStart?recentSession:null;

  function getDuriPrompt(){
    if(!data.books.length){
      return {kind:'firstBook',mood:'curious',cta:'PDF ekle',onCta:pick};
    }

    const goalsToday=data.goals.flatMap(goal=>{
      const target=targetForDay(goal,data.todayDow);
      if(!target)return [];
      const workedMs=data.detailedTotals
        .filter(row=>row.subject===goal.subject&&(!goal.tag||row.tag===goal.tag))
        .reduce((sum,row)=>sum+row.ms,0);
      return [{...goal,remainingMin:Math.max(0,Math.ceil((target*60000-workedMs)/60000))}];
    });
    if(goalsToday.length&&goalsToday.every(goal=>goal.remainingMin===0)){
      return {kind:'dayDone',mood:'celebrate'};
    }

    const lastSession=latestToday&&subjects.includes(latestToday.subject)?latestToday:null;
    if(lastSession){
      const {subject:lesson,tag:subCategory}=lastSession;
      const lastGoal=goalsToday.find(goal=>goal.subject===lesson&&goal.tag===subCategory)
        ||goalsToday.find(goal=>goal.subject===lesson&&!goal.tag);
      const label=[lesson==='+'?'+ Alanı':lesson,lastGoal?.tag??subCategory].filter(Boolean).join(' · ');
      const event=lastSession.id;
      if(lastGoal?.remainingMin===0){
        return {kind:'goalDone',event,mood:'celebrate',details:{lesson:label}};
      }
      const onCta=()=>openDuriShelf(lastSession);
      if(activeDuriBreak?.sessionId===event){
        return {kind:'breakAccepted',event,mood:'calm',cta:'Dersteki kitapları aç',onCta};
      }
      const longBreakAt=lastSession.end+DURI_LONG_BREAK_MS;
      const time=lastGoal?formatMinutes(lastGoal.remainingMin):'';
      const kind=Date.now()>=longBreakAt?'longBreak':lastGoal&&lastGoal.remainingMin<=10?'nearGoal':'shortBreak';
      return {
        kind,event,longBreakAt,mood:'curious',details:{lesson:label,time,remaining:time?` Hedefe ${time} kaldı.`:''},
        cta:'Devam edelim',onCta,
        onBreak:()=>updateDuriBreak({sessionId:event,subject:lesson,tag:subCategory,startedAt:Date.now()}),
      };
    }

    const nextGoal=goalsToday.find(goal=>goal.remainingMin>0);
    if(nextGoal){
      const label=[nextGoal.subject==='+'?'+ Alanı':nextGoal.subject,nextGoal.tag].filter(Boolean).join(' · ');
      return {kind:'nextGoal',event:nextGoal.id||label,mood:'focus',details:{lesson:label,time:formatMinutes(nextGoal.remainingMin)},
        cta:'Dersteki kitapları aç',onCta:()=>openDuriShelf(nextGoal)};
    }
    if(totalWorkedMs>0){
      return {kind:'workLogged',event:recentSession?.id,mood:'cheer',details:{time:formatDuration(totalWorkedMs)}};
    }
    return {kind:'pickBook',mood:'curious'};
  }

  const coachingPrompt=getDuriPrompt();
  const duriKind=coachingPrompt.kind;
  const duriCue=JSON.stringify([todayStart,duriKind,coachingPrompt.event]);
  const duriVisible=!reader&&!setupOpen&&!form&&!categoriesOpen;
  useLayoutEffect(()=>{
    if(!duriVisible||lastDuriCue.current===duriCue)return;
    lastDuriCue.current=duriCue;
    setDuriDialogue({cue:duriCue,index:nextDuriVariant(duriKind)});
  },[duriCue,duriKind,duriVisible]);
  const longBreakAt=coachingPrompt.longBreakAt;
  useEffect(()=>{
    if(!duriVisible||!longBreakAt||duriKind==='longBreak')return;
    const id=setTimeout(()=>refresh(dashboard()),Math.max(0,longBreakAt-Date.now()));
    return ()=>clearTimeout(id);
  },[duriKind,duriVisible,longBreakAt]);
  const duriMessage=duriLine(duriKind,duriDialogue?.cue===duriCue?duriDialogue.index:0,coachingPrompt.details);

  const shown=shelfTag?booksInFilter.filter(book=>book.tag===shelfTag):booksInFilter;
  const visibleGoals=showAllGoals?breakdown:breakdown.slice(0,6);

  const autoCoverTarget=useMemo(()=>{
    if(reader)return null;
    return data.books.find(b=>(b.cover_style==='pdf'||!b.cover_style)&&(!b.cover_uri||!String(b.cover_uri).includes('cover-hd-'))&&!failedCovers[b.id])||null;
  },[data.books,failedCovers,reader]);

  const activeCoverJob=useMemo(()=>{
    if(reader)return null;
    if(manualCoverJob)return manualCoverJob;
    if(autoCoverTarget)return {key:`auto-${autoCoverTarget.id}-${autoCoverTarget.cover_page||1}`,bookId:autoCoverTarget.id,page:autoCoverTarget.cover_page||1,manual:false};
    return null;
  },[manualCoverJob,autoCoverTarget,reader]);

  function handleCoverCaptured(bookId,coverUri,page){
    saveBookCover(bookId,coverUri,page,'pdf');
    const next=dashboard();
    refresh(next);
    if(optBook&&optBook.id===bookId){
      const updated=next.books.find(x=>x.id===bookId);
      if(updated){setOptBook(updated);setOptCoverPage(updated.cover_page||page);}
    }
    if(manualCoverJob&&manualCoverJob.bookId===bookId){
      haptic.success();
      setManualCoverJob(null);
    }
  }

  function handleCoverFailed(bookId){
    if(manualCoverJob&&manualCoverJob.bookId===bookId){
      setManualCoverJob(null);
      Alert.alert('Kapak oluşturulamadı','Bu PDF sayfası kapak olarak işlenemedi.');
      return;
    }
    setFailedCovers(prev=>({...prev,[bookId]:true}));
  }

  function openOptionsModal(b){
    haptic.tap();
    setOptBook(b);
    setOptTitle(b.name);
    setOptCoverPage(Math.max(1,b.cover_page||1));
  }

  function openShareModal(b){
    haptic.tap();
    setShareBook(b);
    setShareMarked(true);
    setShareLink('');
    setShareBusy(false);
  }

  async function executeHomeShare(qr){
    if(!shareBook)return;
    setShareBusy(true);
    try{
      let file=fileFor(shareBook.id);
      const state=bookAnnotationsState(shareBook.id);
      let rawInk={};
      try{rawInk=JSON.parse(state.ink||'{}');}catch{}
      let rots={};
      try{rots=JSON.parse(state.rotations||'{}');}catch{}
      const anns=normalizeAnnotations(rawInk);
      const hasAnns=countAnnotations(anns)>0||Object.values(rots||{}).some(Boolean);
      if(shareMarked&&hasAnns){
        const doc=await PDFDocument.load(await file.bytes());
        await exportAnnotatedPdf(doc,anns,rots,{StandardFonts,degrees,rgb});
        file=new File(Paths.cache,shareBook.id+'-cizimli.pdf');
        file.write(await doc.save());
      }
      if(qr){
        const response=await fetch(relay(),{method:'POST',headers:{'Content-Type':'application/pdf'},body:file});
        if(!response.ok)throw Error(response.status===413?'En fazla 64 MB paylaşılabilir.':'Yerel paylaşım sunucusuna ulaşılamadı.');
        const {id}=await response.json();
        haptic.success();
        setShareLink(Linking.createURL('kitap',{queryParams:{id}}));
      }else{
        await Sharing.shareAsync(file.uri,{mimeType:'application/pdf',UTI:'com.adobe.pdf'});
      }
    }catch(e){
      Alert.alert('Paylaşım tamamlanamadı',e.message);
    }finally{
      setShareBusy(false);
    }
  }

  const shelf=<View style={ts.section} onLayout={e=>{libraryPosition.current.shelfY=e.nativeEvent.layout.y;}}>
    <View style={ts.between}>
      <View style={ts.row}>
        <Text accessibilityRole="header" style={ts.title}>Kitaplığım</Text>
        <View style={layout.countBadge}><Text style={layout.countText}>{data.books.length}</Text></View>
      </View>
      <View style={ts.row}>
        <Button title="Kategorileri yönet" icon={FolderOpen} onPress={()=>{setCategoryKind('subject');setCategoriesOpen(true);}}/>
        <Button title="PDF ekle" icon={FilePlus2} primary onPress={pick}/>
      </View>
    </View>

    <View style={layout.filters}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
        {['Tümü',...subjects].map(v=>{
          const count=bookCountsBySub[v];
          const done=v!=='Tümü'&&subjectGoalDoneMap[v]===true;
          return <SubjectPill key={v} subject={v} title={v==='+'?'+ Alanı':v} selected={filter===v}
            badge={count>0?String(count):undefined} done={done}
            onPress={()=>{setFilter(v);setTagFilter('');}}/>;
        })}
      </ScrollView>
      {filter!=='Tümü'&&filter!=='+'&&shelfTags.length>0&&<ScrollView horizontal showsHorizontalScrollIndicator={false} style={layout.subfilters} contentContainerStyle={layout.filterRow}>
        <CategoryChip tag="" title="Tüm alt kategoriler" selected={shelfTag===''} badge={bookCountsBySub[filter]?String(bookCountsBySub[filter]):undefined} onPress={()=>setTagFilter('')}/>
        {shelfTags.map(v=>{
          const tagBooks=tagBookCounts.get(v);
          const tagGoal=data.goals.find(g=>g.subject===filter&&g.tag===v);
          const tagGoalMin=tagGoal?targetForDay(tagGoal,data.todayDow):0;
          const badgeStr=tagGoalMin>0?formatMinutes(tagGoalMin):(tagBooks>0?String(tagBooks):undefined);
          return <CategoryChip key={v} tag={v} selected={shelfTag===v} badge={badgeStr} added={tagGoalMin>0} onPress={()=>setTagFilter(v)}/>;
        })}
      </ScrollView>}
    </View>

    <EntryMotion motionKey={JSON.stringify([filter,shelfTag])}>
    {!shown.length&&<View style={[ts.card,layout.empty]}>
      <SurfaceWash from={tc.lavender} to={tc.paper}/>
      <View style={{flexDirection:'row',alignItems:'flex-end',marginBottom:2}}>{[1,0,2].map((seed,i)=><View key={seed} style={{marginLeft:i?-9:0,transform:[{rotate:(i-1)*12+'deg'},{translateY:i===1?-5:0}]}}><Cover seed={seed}/></View>)}</View>
      <Text style={ts.field}>{data.books.length?'Bu rafta henüz kitap yok':'Kitaplığın henüz boş'}</Text>
      <Text style={[ts.meta,layout.center]}>{data.books.length?'Başka bir ders seçebilir veya bu rafa PDF ekleyebilirsin.':'İlk çalışma kitabını ekleyip sayaçla takip etmeye başla.'}</Text>
      <Button title={data.books.length?'Buraya PDF ekle':'İlk PDF’ini seç'} icon={FilePlus2} primary onPress={pick}/>
    </View>}

    {shown.length>0&&<View style={layout.coverGrid}>
      {shown.map(b=>{
        const workedBookSub=data.detailedTotals.find(t=>t.subject===b.subject&&(t.tag||'')===(b.tag||''))?.ms||0;
        const meta=subjectMeta(b.subject,dark);
        const TagIcon=meta.Icon;
        return <View key={b.id} style={[layout.coverCard,!wide&&{flexBasis:'47%'}]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${b.name} kitabını aç`} style={({pressed})=>[layout.coverTapArea,pressed&&ts.pressed]} onPress={()=>openBook(b)}>
            <BookCoverVisual book={b} fillWidth capturing={activeCoverJob?.bookId===b.id}/>
            <View style={layout.coverMetaBlock}>
              <Text numberOfLines={2} style={ts.bookTitle}>{b.name.replace(/\.pdf$/i,'')}</Text>
              <View style={[ts.row,{gap:5}]}>
                <View style={[layout.tagChip,{flexDirection:'row',alignItems:'center',gap:4,backgroundColor:meta.tint,borderColor:meta.edge}]}>
                  <TagIcon size={10} color={meta.accent} strokeWidth={2.5}/>
                  <Text numberOfLines={1} style={[layout.tagChipText,{color:meta.accent}]}>{b.subject==='+'?'+ Alanı':[b.subject,b.tag].filter(Boolean).join(' › ')}</Text>
                </View>
                {workedBookSub>0&&<Text style={[ts.meta,{fontSize:11,fontWeight:'700',color:tc.emerald}]}>{formatDuration(workedBookSub)}</Text>}
                {b.subject==='+'&&!b.counts&&<Text style={[ts.meta,{fontSize:11}]}>Süre dışı</Text>}
              </View>
            </View>
          </Pressable>
            <View style={layout.coverActions}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${b.name} paylaş`} onPress={()=>openShareModal(b)}
              style={({pressed})=>[layout.cardActBtn,{backgroundColor:tc.lavender,borderColor:tc.edge,borderBottomColor:tc.btnLip},pressed&&ts.pressed]}>
              <Share2 size={12} color={tc.plum} strokeWidth={2.3}/>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={[layout.cardActText,{color:tc.plum}]}>Paylaş</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`${b.name} seçenekler`} onPress={()=>openOptionsModal(b)}
              style={({pressed})=>[layout.cardActBtn,{backgroundColor:tc.paperAlt,borderColor:tc.edge,borderBottomColor:tc.btnLip},pressed&&ts.pressed]}>
              <MoreHorizontal size={12.5} color={tc.ink} strokeWidth={2.3}/>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={[layout.cardActText,{color:tc.ink}]}>Seçenekler</Text>
            </Pressable>
          </View>
        </View>;
      })}
    </View>}

    </EntryMotion>
    {wide&&<View style={ts.card}>
      <View style={ts.between}>
        <View style={ts.row}>
          <Flame size={16} color={tc.streak} fill={tc.streak}/>
          <Text style={ts.field}>Haftalık çalışma ritmi</Text>
        </View>
        <View style={layout.countBadge}><Text style={layout.countText}>{weeklyGoalMin>0?`${formatMinutes(weeklyGoalMin)}/hf`:'Hedef seç'}</Text></View>
      </View>
      <View style={layout.weekStrip}>
        {dayPlanTotals.map(d=><View key={d.idx} style={[layout.weekDayBox,d.isToday&&layout.weekDayToday]}>
          <Text style={[layout.weekDayName,d.isToday&&{color:tc.plum}]}>{d.short}</Text>
          <Text style={[layout.weekDayVal,d.isToday&&{color:tc.ink}]}>{d.totalMin>0?formatMinutes(d.totalMin):'—'}</Text>
        </View>)}
      </View>
      <View style={ts.between}>
        <Text style={ts.meta}>{data.streak} günlük seri · {totalTodayGoalMin>0?`Bugün hedef ${formatMinutes(totalTodayGoalMin)}`:'Bugün için hedef kur'}</Text>
        <Button title="Hedef düzenle" icon={Target} style={{minHeight:36,paddingVertical:6,paddingHorizontal:10}} onPress={()=>openGoalForm(filter,tagFilter)}/>
      </View>
    </View>}
  </View>;

  const progress=<View style={ts.section}>
    <View style={ts.hero}>
      <HeroArt/>
      <View style={layout.heroSplit}>
        <View style={{flex:1,gap:5,minWidth:150}}>
          <View style={ts.between}>
            <View style={ts.row}><View style={layout.heroIcon}><Clock3 size={16} color={tc.apricot}/></View><Text style={ts.heroTitle}>Bugünkü performans</Text></View>
            <View style={layout.streakPill}><Flame size={13} color="#291D35" fill="#F59E0B"/><Text style={layout.streakText}>{data.streak} gün seri</Text></View>
          </View>
          <Text style={ts.metric}>{formatDuration(totalWorkedMs)}</Text>
          <Text style={layout.heroSub}>
            {totalTodayGoalMin>0?`Bugünkü hedef ${formatMinutes(totalTodayGoalMin)} · Kalan ${formatDuration(remainingTotalMs)}`:'Bugün için henüz hedef yok'}
          </Text>
          <Text style={layout.heroSub}>Bu hafta: {formatDuration(weeklyWorkedMs)}{weeklyGoalMin>0?` / ${formatMinutes(weeklyGoalMin)} (%${weeklyPct})`:''} · {todaySessionCount} oturum</Text>
        </View>
        <ProgressRing size={88} stroke={9} progress={totalTodayGoalMin>0?overallPct:0} label={totalTodayGoalMin>0?`%${overallPct}`:'Hazır'} sub={totalTodayGoalMin>0?'bugün':'hedef kur'}/>
      </View>

      {data.books[0]&&<Pressable accessibilityRole="button" onPress={()=>openBook(data.books[0])} style={({pressed})=>[layout.resumeCard,pressed&&ts.pressed]}>
        <View style={layout.resumeIcon}><Play size={14} color="#291D35" fill="#291D35"/></View>
        <View style={{flex:1,minWidth:0}}>
          <Text style={layout.resumeKicker}>Son çalıştığın kitaba devam et</Text>
          <Text numberOfLines={1} style={layout.resumeTitle}>{data.books[0].name} · Sayfa {data.books[0].page}</Text>
        </View>
        <ArrowRight size={16} color={tc.apricot}/>
      </Pressable>}

      <View style={ts.row}>
        <Button title="Hedef ekle" icon={Target} textColor="#4C1D95" style={layout.heroButton} onPress={()=>openGoalForm(filter,tagFilter)}/>
      </View>
    </View>

    <MascotBubble message={duriMessage} mood={coachingPrompt.mood}
      action={coachingPrompt.cta?<View style={{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:4}}>
        <Button title={coachingPrompt.cta} style={{minHeight:34,paddingVertical:5,paddingHorizontal:10}} onPress={coachingPrompt.onCta}/>
        {coachingPrompt.onBreak&&<Button title="Biraz mola" quiet style={{minHeight:34,paddingVertical:5,paddingHorizontal:10}} onPress={coachingPrompt.onBreak}/>}
      </View>:null}/>

    {/* COMPACT TABBED COACHING & ANALYTICS PANEL — zero endless vertical scrolling */}
    <View style={ts.card}>
      <View style={layout.tabBar}>
        {[
          {id:'goals',label:'Hedefler',count:breakdown.length,Icon:TrendingUp},
          {id:'reminders',label:'Hatırlatmalar',count:data.reminders.length?data.reminders.length:'✓',done:!data.reminders.length,Icon:Bell},
          {id:'sessions',label:'Oturumlar',count:data.recentSessions.length,Icon:Layers}
        ].map(tab=>{
          const active=rightTab===tab.id;
          const Icon=tab.Icon;
          return <Pressable key={tab.id} accessibilityRole="tab" accessibilityState={{selected:active}}
            onPress={()=>{haptic.pick();setRightTab(tab.id);}}
            style={({pressed})=>[layout.tabPill,active&&layout.tabPillActive,pressed&&ts.pressed]}>
            <Icon size={14} color={active?tc.plum:tc.muted} strokeWidth={2.2}/>
            <Text numberOfLines={1} style={[layout.tabLabel,active&&layout.tabLabelActive]}>{tab.label}</Text>
            <View style={[layout.tabCount,tab.done&&{backgroundColor:tc.emeraldSoft}]}>
              <Text style={[layout.tabCountText,tab.done&&{color:tc.emeraldInk}]}>{tab.count}</Text>
            </View>
          </Pressable>;
        })}
      </View>

      <EntryMotion motionKey={rightTab}>
      {/* TAB 1: GOALS */}
      {rightTab==='goals'&&(!breakdown.length?<View style={{gap:8,paddingVertical:6}}>
        <Text style={ts.meta}>Henüz ders hedefi veya bugünkü oturum kaydı yok. Hemen günlük bir hedef ekleyebilirsin.</Text>
        <Button title="İlk hedefi ekle" icon={Target} primary onPress={()=>openGoalForm(filter,tagFilter)}/>
      </View>:
      <View style={{gap:10}}>
        <View style={layout.goalGrid}>
          {visibleGoals.map(item=>{
            const goalMs=item.todayGoalMin*60000;
            const pct=goalMs>0?Math.min(100,Math.round((item.ms/goalMs)*100)):0;
            const done=goalMs>0&&item.ms>=goalMs;
            const remMs=Math.max(0,goalMs-item.ms);
            const meta=subjectMeta(item.subject,dark);
            const Icon=meta.Icon;
            return <Pressable key={item.key} onPress={()=>openGoalForm(item.subject,item.tag)} style={({pressed})=>[layout.detailRow,wide&&layout.goalCardWrap,pressed&&ts.pressed]}>
              <View style={ts.between}>
                <View style={[ts.row,{flex:1,minWidth:0,gap:6}]}>
                  <View style={[layout.tileIcon,{backgroundColor:meta.tint}]}><Icon size={15} color={meta.accent}/></View>
                  <Text numberOfLines={1} style={[ts.field,{flexShrink:1}]}>{item.subject==='+'?'+ Alanı':item.subject}</Text>
                  {!!item.tag&&<View style={[layout.tagChip,{backgroundColor:meta.tint,borderColor:meta.edge}]}><Text style={[layout.tagChipText,{color:meta.accent}]}>{item.tag}</Text></View>}
                </View>
                {goalMs>0?<View style={[layout.statusChip,done&&layout.statusChipDone]}>
                  <Text style={[layout.statusText,done&&layout.statusTextDone]}>{done?'Tamam ✓':`%${pct}`}</Text>
                </View>:item.weekGoalMin>0?<View style={[layout.statusChip,layout.statusChipDone]}><Text style={[layout.statusText,layout.statusTextDone]}>0 dk ✓</Text></View>:null}
              </View>
              {goalMs>0&&<View style={layout.detailTrack}><View style={[layout.detailFill,{width:pct+'%',backgroundColor:done?tc.emerald:meta.bar}]}/></View>}
              <View style={ts.between}>
                <Text style={ts.meta}>Bugün: {formatDuration(item.ms)}</Text>
                <Text style={ts.meta}>{goalMs>0?(done?formatMinutes(item.todayGoalMin):`Kalan ${formatDuration(remMs)}`):item.weekGoalMin>0?`Hafta: ${formatMinutes(item.weekGoalMin)}`:''}</Text>
              </View>
            </Pressable>;
          })}
        </View>
        {breakdown.length>6&&<Button title={showAllGoals?'Daha az göster':`Tümünü gör (+${breakdown.length-6} hedef)`} quiet onPress={()=>setShowAllGoals(v=>!v)}/>}
      </View>)}

      {/* TAB 2: REMINDERS */}
      {rightTab==='reminders'&&(!data.reminders.length?<View style={{gap:6,paddingVertical:6}}>
        <View style={ts.row}><CheckCircle2 size={18} color={tc.emerald}/><Text style={ts.field}>Bugünkü hatırlatmalar tamamlandı!</Text></View>
        <Text style={ts.meta}>Günlük hedefi dolan veya 0 dk olarak işaretlenen derslerin hatırlatmaları otomatik durduruldu.</Text>
      </View>:
      <View style={{gap:8}}>
        {data.reminders.slice(0,5).map(rem=><Pressable key={`${rem.subject}::${rem.tag}`} onPress={()=>{haptic.pick();setFilter(rem.subject);setTagFilter(rem.tag);}}
          style={({pressed})=>[layout.remItem,pressed&&ts.pressed]}>
          <View style={{flex:1}}>
            <Text style={ts.field}>{rem.subject==='+'?'+ Alanı':rem.subject}{rem.tag?` › ${rem.tag}`:''} hedefine {formatMinutes(rem.remainingMin)} kaldı</Text>
            <Text style={ts.meta}>Saat {rem.time} · Hedef: {formatMinutes(rem.targetMin)}</Text>
          </View>
          <ArrowRight size={16} color={tc.plum}/>
        </Pressable>)}
        {data.reminders.length>5&&<Text style={ts.meta}>+{data.reminders.length-5} ek hatırlatma hedef sırasına göre bekliyor.</Text>}
      </View>)}

      {/* TAB 3: RECENT SESSIONS */}
      {rightTab==='sessions'&&(!data.recentSessions.length?<Text style={ts.meta}>Henüz kaydedilmiş çalışma oturumu yok. Bir PDF açıp çalışmaya başla.</Text>:
      <View style={{gap:6}}>
        {data.recentSessions.slice(0,5).map(sess=>{
          const meta=subjectMeta(sess.subject,dark);
          const Icon=meta.Icon;
          return <View key={sess.id} style={layout.sessionRow}>
            <View style={[layout.sessionIcon,{backgroundColor:meta.tint}]}><Icon size={14} color={meta.accent}/></View>
            <View style={{flex:1,minWidth:0}}>
              <Text numberOfLines={1} style={layout.sessionTitle}>{sess.subject}{sess.tag?` › ${sess.tag}`:''}</Text>
              <Text style={ts.meta}>{formatClockRange(sess.start,sess.end)}</Text>
            </View>
            <View style={[layout.sessionBadge,{backgroundColor:meta.tint}]}><Text style={[layout.sessionDur,{color:meta.accent}]}>{formatDuration(sess.end-sess.start)}</Text></View>
          </View>;
        })}
      </View>)}
      </EntryMotion>
    </View>
  </View>;

  if(reader){
    const prevWorked=totalWorkedMs;
    const matchesReader=scope=>scope?.subject===reader.subject&&(!scope.tag||scope.tag===reader.tag);
    const pickedBreak=matchesReader(activeDuriBreak);
    const longBreak=matchesReader(latestToday)&&latestToday.id!==greetedDuriSession.current
      &&Date.now()-latestToday.end>=DURI_LONG_BREAK_MS;
    return <ThemeProvider mode="light">
      <SafeAreaView style={themes.light.canvas?{flex:1,backgroundColor:themes.light.canvas}:ts.root} edges={[]}>
        <Reader book={reader} settings={data.settings}
          returningFromDuriBreak={pickedBreak||longBreak}
          onDuriReturn={()=>{
            if(pickedBreak)updateDuriBreak(null);
            greetedDuriSession.current=latestToday?.id;
          }} back={()=>{
          setReader(null);
          const next=dashboard();
          refresh(next);
          const nextWorked=next.totals.reduce((acc,row)=>acc+row.ms,0);
          if(totalTodayGoalMs>0&&prevWorked<totalTodayGoalMs&&nextWorked>=totalTodayGoalMs){
            haptic.success();
          }
        }}/>
      </SafeAreaView>
    </ThemeProvider>;
  }

  if(setupOpen&&!form){
    return <SetupWizard data={data} theme={theme} onSelectTheme={onChangeTheme} canCancel={data.onboarded}
      onCancel={()=>setSetupOpen(false)} onDeleteCategory={confirmCategoryDeletion} onAddTag={name=>addCategory('tag',name)}
      onFinish={()=>{refresh(dashboard());setSetupOpen(false);}}/>;
  }

  const editingGoalExists=form==='goal'&&data.goals.some(g=>g.subject===subject.trim()&&(g.tag||'')===(subject.trim()==='+'?'':(tag||'').trim()));
  const formTitle=form==='book'?'Kitaplığa ekle':form==='move'?'Kitabı taşı / düzenle':form==='categorize'?'Okumadan önce kategorile':'Günlük hedef';

  const closeForm=()=>{Keyboard.dismiss();setForm(null);setEditingBook(null);};
  const cfg=data.settings;
  const settingsBody=<>
    <View style={ts.card}>
      <View style={ts.between}><Text style={ts.field}>Görünüm</Text><ThemeToggle onToggle={onChangeTheme}/></View>
      {__DEV__&&<Button title="Açılış animasyonunu göster" quiet onPress={onPreviewSplash}/>}
    </View>
    <View style={ts.card}>
      <Text style={ts.field}>Akıllı Sayaç ve Apple Pencil</Text>
      <View style={ts.between}>
        <Text style={[ts.bodyText,layout.flex]}>{DURI_NAME}’nin hareketsizlik kontrolü</Text>
        <Switch trackColor={{true:tc.plumBright}} value={cfg.idleCheckEnabled!==false} onValueChange={v=>{haptic.pick();saveSettings({idleCheckEnabled:v});refresh(dashboard());}}/>
      </View>
      <Text style={ts.meta}>Hareketsizlik süresi (dakika)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
        {[3,5,10].map(m=><Button key={m} title={`${m} dk`} hapticType="pick" selected={(cfg.idleMinutes||5)===m} onPress={()=>{saveSettings({idleMinutes:m});refresh(dashboard());}}/>)}
      </ScrollView>
      <Text style={ts.meta}>Yanıt süresi (saniye)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
        {[10,15,20].map(sec=><Button key={sec} title={`${sec} sn`} hapticType="pick" selected={(cfg.responseSeconds||10)===sec} onPress={()=>{saveSettings({responseSeconds:sec});refresh(dashboard());}}/>)}
      </ScrollView>
      <View style={ts.between}>
        <Text style={[ts.bodyText,layout.flex]}>Okuyucuda hızlı Kalem ↔ Silgi kısayolu</Text>
        <Switch trackColor={{true:tc.plumBright}} value={cfg.pencilQuickToggle!==false} onValueChange={v=>{haptic.pick();saveSettings({pencilQuickToggle:v});refresh(dashboard());}}/>
      </View>
    </View>
    <Button title="Geri bildirim" icon={Share2} onPress={()=>setForm('feedback')}/>
  </>;
  const feedbackBody=<View style={{gap:10}}>
    <Text style={ts.meta}>Mesajını yaz, paylaşım ekranından kime göndereceğini seç.</Text>
    <View style={ts.row}>{['Öneri','Hata','Beğeni'].map(kind=><Button key={kind} title={kind} selected={fbKind===kind} onPress={()=>setFbKind(kind)}/>)}</View>
    <TextInput style={[ts.input,{minHeight:86,textAlignVertical:'top'}]} multiline accessibilityLabel="Geri bildirim mesajı"
      placeholder="Görüşünü yaz" placeholderTextColor={tc.muted} value={fbText} onChangeText={setFbText} maxLength={400}/>
    <Button title="Mesajı paylaş" icon={Share2} primary disabled={!fbText.trim()} onPress={async()=>{
      Keyboard.dismiss();
      try{await NativeShare.share({message:`DersPDF · ${fbKind}\n\n${fbText.trim()}`});}
      catch(error){Alert.alert('Paylaşım açılamadı',error.message);}
    }}/>
    {!!data.feedbackItems.length&&<View style={ts.card}>
      <Text style={ts.field}>Cihazdaki eski notlar</Text>
      {data.feedbackItems.map(note=><Pressable key={note.id} accessibilityRole="button"
        style={[ts.between,{minHeight:44}]} onPress={()=>{setFbKind(note.kind);setFbText(note.message);}}>
        <Text style={[ts.bodyText,{flex:1}]} numberOfLines={1}>{note.message}</Text><Edit3 size={15} color={tc.plum}/>
      </Pressable>)}
    </View>}
  </View>;
  const editorBody=<>
        {(form==='book'||form==='move'||form==='categorize')&&<View style={ts.book}>
          <Cover seed={(asset?.name||editingBook?.name||'').length}/>
          <View style={{flex:1}}>
            <Text numberOfLines={2} style={ts.bookTitle}>{asset?.name||editingBook?.name}</Text>
            {form==='move'&&<Text style={ts.meta}>Geçmiş çalışma sürelerin eski kategorisinde korunur.</Text>}
          </View>
        </View>}

        <View style={ts.card}>
          <View style={ts.row}><FolderOpen size={18} color={tc.plum}/><Text style={ts.field}>Ders</Text></View>
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
            {subjects.map(v=><SubjectPill key={v} subject={v} title={v==='+'?(form==='goal'?'+ Alanı (Ortak)':'+ Sonra düzenle'):v} selected={!customSubject&&subject===v}
              onPress={()=>{Keyboard.dismiss();setCustomSubject(false);if(form==='goal'){if(subject!==v)loadGoal(v);}else{setSubject(v);if(v==='+')setTag('');}}}/>)}
            <Button title="Yeni ders" icon={Plus} hapticType="pick" selected={customSubject} onPress={()=>{setCustomSubject(true);if(form==='goal')loadGoal('');else{setSubject('');setTag('');}}}/>
          </ScrollView>
          {customSubject&&<TextInput style={ts.input} accessibilityLabel="Yeni ders adı" placeholder="Yeni ders adı" placeholderTextColor={tc.muted} value={subject} onChangeText={setSubject} maxLength={60}/>}
        </View>

        <View style={ts.card}>
          {subject.trim()==='+'?form==='goal'?null:
          <View style={ts.row}><Switch accessibilityLabel="Çalışma süresine dahil et" trackColor={{true:tc.plumBright}} value={counts} onValueChange={v=>{haptic.pick();setCounts(v);}}/><Text style={[ts.bodyText,layout.flex]}>Çalışma süresine ve + alanı hedefine dahil et</Text></View>:
          <><View style={ts.row}><LibraryBig size={18} color={tc.plum}/><Text style={ts.field}>Alt kategori</Text></View>
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
            {['',...tags].map(v=>{
              const g=data.goals.find(item=>item.subject===subject.trim()&&(item.tag||'')===v);
              const gMin=g?targetForDay(g,data.todayDow):0;
              return <CategoryChip key={v||'yok'} tag={v} title={v||'Genel'} selected={tag===v} added={gMin>0} badge={gMin>0?formatMinutes(gMin):undefined}
                onPress={()=>{Keyboard.dismiss();if(form==='goal'){if(tag!==v)loadGoal(subject,v);}else setTag(v);}}/>;
            })}
          </ScrollView></>}
        </View>

        {form==='goal'&&<View style={ts.card}>
          <View style={ts.row}><Clock3 size={18} color={tc.plum}/><Text style={ts.field}>Günde kaç dakika çalışacaksın?</Text></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
            {QUICK_MINUTES.map(m=>{
              const curr=(parseInt(goalHours||'0',10)||0)*60+(parseInt(goalMins||'0',10)||0);
              return <Button key={m} title={`${m} dk`} hapticType="pick" selected={curr===m} onPress={()=>{
                setGoalHours(String(Math.floor(m/60)));setGoalMins(String(m%60));
                setGoalDays(prev=>prev.map(x=>x>0?m:0));
              }}/>;
            })}
          </ScrollView>
          <View style={layout.timeRow}>
            <View style={layout.timeBox}><Text style={ts.meta}>Saat</Text><TextInput style={ts.input} accessibilityLabel="Saat" keyboardType="number-pad" value={goalHours} onChangeText={v=>{setGoalHours(v);const tot=(parseInt(v||'0',10)||0)*60+(parseInt(goalMins||'0',10)||0);if(tot>0)setGoalDays(prev=>prev.map(x=>x>0?tot:0));}} maxLength={2}/></View>
            <View style={layout.timeBox}><Text style={ts.meta}>Dakika</Text><TextInput style={ts.input} accessibilityLabel="Dakika" keyboardType="number-pad" value={goalMins} onChangeText={v=>{setGoalMins(v);const tot=(parseInt(goalHours||'0',10)||0)*60+(parseInt(v||'0',10)||0);if(tot>0)setGoalDays(prev=>prev.map(x=>x>0?tot:0));}} maxLength={2}/></View>
          </View>

          <Text style={layout.subLabel}>Günlere göre çalışma (0 dk = boş gün)</Text>
          <View style={layout.daysRow}>
            {DAYS.map(d=>{
              const currMin=(parseInt(goalHours||'0',10)||0)*60+(parseInt(goalMins||'0',10)||0);
              const active=goalDays[d.idx]>0;
              return <Pressable key={d.idx} accessibilityRole="button" accessibilityState={{selected:active}}
                onPress={()=>{haptic.pick();setGoalDays(prev=>prev.map((v,i)=>i===d.idx?(v>0?0:Math.max(1,currMin)):v));}}
                style={({pressed})=>[layout.dayPill,active&&layout.dayPillActive,pressed&&ts.pressed]}>
                <Text style={[layout.dayPillName,active&&layout.dayPillNameActive]}>{d.short}</Text>
                <Text style={[layout.dayPillMin,active&&layout.dayPillMinActive]}>{active?formatMinutes(goalDays[d.idx]):'0 dk'}</Text>
              </Pressable>;
            })}
          </View>

          <View style={layout.reminderBox}>
            <View style={ts.between}>
              <View style={ts.row}>{goalRemOn?<Bell size={16} color={tc.plum}/>:<BellOff size={16} color={tc.muted}/>}<Text style={ts.field}>Hatırlatma (hedef tamamlanmadıysa)</Text></View>
              <Switch trackColor={{true:tc.plumBright}} value={goalRemOn} onValueChange={v=>{haptic.pick();setGoalRemOn(v);}}/>
            </View>
            {goalRemOn&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
              {REMINDER_TIMES.map(t=><Button key={t} title={t} hapticType="pick" selected={goalRemTime===t} onPress={()=>setGoalRemTime(t)}/>)}
            </ScrollView>}
          </View>
        </View>}

  </>;
  const editorActions=<>
        <View style={layout.formActions}>
          {editingGoalExists&&<Button title="Hedefi sil" icon={Trash2} quiet onPress={()=>{haptic.tap();removeGoal(subject.trim(),subject.trim()==='+'?'':(tag||'').trim());refresh(dashboard());setForm(null);}}/>}
          <Button primary hapticType="success" title={form==='book'?'Kitaplığa ekle':form==='categorize'?'Kaydet ve aç':'Kaydet'} onPress={save}/>
        </View>
  </>;

  return <SafeAreaView style={ts.root}>
    <AmbientCanvas/>
    <View style={{flex:1}} accessibilityElementsHidden={!!form||categoriesOpen} importantForAccessibility={form||categoriesOpen?'no-hide-descendants':'auto'}>
    {wide?<Animated.View style={[layout.landscapeWrap,layout.landscapeSplit,{opacity:homeAnim,transform:[{translateY:homeAnim.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}]}>
      <ScrollView ref={libraryScroll} style={{flex:1}} contentContainerStyle={layout.colPad} showsVerticalScrollIndicator={false}>
        <View style={layout.leftColHead}>
          <BrandLockup/>
          <View style={layout.mastRight}>
            <ThemeToggle onToggle={onChangeTheme}/>
            <Pressable accessibilityRole="button" accessibilityLabel="Koçluk ayarları ve tema" onPress={()=>{haptic.tap();setForm('settings');}} style={({pressed})=>[layout.setupBtn,pressed&&ts.pressed]}>
              <Settings2 size={18} color={tc.plum}/>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Programım" onPress={()=>{haptic.tap();setSetupOpen(true);}} style={({pressed})=>[layout.setupBtn,pressed&&ts.pressed]}>
              <CalendarDays size={18} color={tc.plum}/>
            </Pressable>
          </View>
        </View>
        {shelf}
      </ScrollView>
      <ScrollView style={{flex:1}} contentContainerStyle={layout.colPad} showsVerticalScrollIndicator={false}>
        {progress}
      </ScrollView>
    </Animated.View>:
    <ScrollView ref={libraryScroll} contentContainerStyle={ts.body} showsVerticalScrollIndicator={false}>
      <View style={ts.mast}>
        <BrandLockup compact/>
        <View style={layout.mastRight}>
          <ThemeToggle onToggle={onChangeTheme}/>
          <Pressable accessibilityRole="button" accessibilityLabel="Koçluk ayarları ve tema" onPress={()=>{haptic.tap();setForm('settings');}} style={({pressed})=>[layout.setupBtn,pressed&&ts.pressed]}>
            <Settings2 size={18} color={tc.plum}/>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Programım" onPress={()=>{haptic.tap();setSetupOpen(true);}} style={({pressed})=>[layout.setupBtn,pressed&&ts.pressed]}>
            <CalendarDays size={18} color={tc.plum}/>
          </Pressable>
        </View>
      </View>
      <Animated.View onLayout={e=>{libraryPosition.current.contentY=e.nativeEvent.layout.y;}}
        style={{gap:14,opacity:homeAnim,transform:[{translateY:homeAnim.interpolate({inputRange:[0,1],outputRange:[14,0]})}]}}>
        {progress}
        {shelf}
      </Animated.View>
    </ScrollView>}
    </View>

    {/* Hidden background renderer for PDF page covers */}
    <BookCoverCapture job={activeCoverJob} onCaptured={handleCoverCaptured} onFailed={handleCoverFailed}/>

    {/* BOOK OPTIONS MODAL (Rename, Edit Cover Page/Style, Move Category, Delete PDF) */}
    <Modal visible={!!optBook} transparent animationType="fade" onRequestClose={()=>setOptBook(null)}>
      <KeyboardAvoidingView style={layout.modalBackdrop} behavior={Platform.OS==='ios'?'padding':undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={()=>setOptBook(null)} accessibilityElementsHidden/>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={layout.modalScroll} showsVerticalScrollIndicator={false}>
          {optBook&&<View style={layout.modalCard}>
            <View style={ts.between}>
              <Text accessibilityRole="header" style={ts.title}>Kitap seçenekleri</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={()=>setOptBook(null)} style={({pressed})=>[layout.setupBtn,{width:38,height:38},pressed&&ts.pressed]}>
                <X size={18} color={tc.plum}/>
              </Pressable>
            </View>

            <View style={layout.optCoverSplit}>
              <View style={{alignItems:'center'}}>
                <BookCoverVisual book={{...optBook,name:optTitle||optBook.name,cover_page:optCoverPage}} height={166} capturing={manualCoverJob?.bookId===optBook.id}/>
              </View>
              <View style={{flex:1,gap:8}}>
                <Text style={layout.kicker}>Kitap adı</Text>
                <TextInput style={[ts.input,{minHeight:42,fontSize:14}]} value={optTitle} onChangeText={setOptTitle} placeholder="PDF adı" placeholderTextColor={tc.muted} maxLength={90}/>
                <Button title="Adı kaydet" icon={Edit3} primary style={{minHeight:36,paddingVertical:6,paddingHorizontal:12}} onPress={()=>{
                  if(!optTitle.trim())return Alert.alert('Ad boş olamaz');
                  renameBook(optBook.id,optTitle.trim());
                  haptic.success();
                  const next=dashboard();refresh(next);
                  setOptBook(next.books.find(x=>x.id===optBook.id)||null);
                }}/>
              </View>
            </View>

            <View style={{gap:8,paddingTop:4,borderTopWidth:1,borderColor:tc.line}}>
              <View style={ts.row}><Palette size={16} color={tc.plum}/><Text style={ts.field}>Kapağı düzenle</Text></View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.filterRow}>
                {COVER_THEMES.map(ct=>{
                  const active=(optBook.cover_style||'pdf')===ct.id;
                  return <Pressable key={ct.id} accessibilityRole="button" accessibilityState={{selected:active}}
                    onPress={()=>{
                      haptic.pick();
                      saveBookCoverStyle(optBook.id,ct.id);
                      const next=dashboard();refresh(next);
                      setOptBook(next.books.find(x=>x.id===optBook.id)||null);
                    }}
                    style={({pressed})=>[layout.cardActBtn,{
                      flex:0,paddingHorizontal:11,minHeight:36,borderRadius:14,
                      backgroundColor:active?tc.plumBright:ct.from,
                      borderColor:active?tc.plumBright:tc.edge,
                      borderBottomColor:active?tc.plumEdge:tc.btnLip
                    },pressed&&ts.pressed]}>
                    <Text style={{fontSize:12,fontWeight:'800',color:active?'#FFFFFF':ct.ink}}>{ct.label}</Text>
                  </Pressable>;
                })}
              </ScrollView>

              <View style={ts.between}>
                <View style={[ts.row,{gap:6}]}>
                  <Text style={ts.meta}>PDF sayfasından kapak:</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Önceki kapak sayfası"
                    onPress={()=>{haptic.pick();setOptCoverPage(p=>Math.max(1,p-1));}}
                    style={({pressed})=>[layout.stepperBtn,{width:34,height:34,borderRadius:11},pressed&&ts.pressed]}>
                    <Minus size={14} color={tc.plum}/>
                  </Pressable>
                  <Text style={[ts.field,{minWidth:54,textAlign:'center'}]}>Sayfa {optCoverPage}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Sonraki kapak sayfası"
                    onPress={()=>{haptic.pick();setOptCoverPage(p=>p+1);}}
                    style={({pressed})=>[layout.stepperBtn,{width:34,height:34,borderRadius:11},pressed&&ts.pressed]}>
                    <Plus size={14} color={tc.plum}/>
                  </Pressable>
                </View>
                <Button title={manualCoverJob?.bookId===optBook.id?'Hazırlanıyor…':'Sayfayı kapak yap'} icon={RefreshCw}
                  disabled={manualCoverJob?.bookId===optBook.id}
                  style={{minHeight:36,paddingVertical:6,paddingHorizontal:10}}
                  onPress={()=>{
                    haptic.tap();
                    setManualCoverJob({key:`man-${optBook.id}-${optCoverPage}-${Date.now()}`,bookId:optBook.id,page:optCoverPage,manual:true});
                  }}/>
              </View>
            </View>

            {optBook.subject==='+'&&<View style={[ts.between,{paddingTop:6,borderTopWidth:1,borderColor:tc.line}]}>
              <Text style={[ts.bodyText,layout.flex]}>Çalışma süresine ve + hedefine dahil et</Text>
              <Switch trackColor={{true:tc.plumBright}} value={!!optBook.counts} onValueChange={v=>{
                haptic.pick();
                moveBook(optBook.id,'+','',v,true);
                const next=dashboard();refresh(next);
                setOptBook(next.books.find(x=>x.id===optBook.id)||null);
              }}/>
            </View>}

            <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,paddingTop:8,borderTopWidth:1,borderColor:tc.line}}>
              <Button title="Ders / Kategori değiştir" icon={ArrowUpDown} style={{flexGrow:1}} onPress={()=>{
                const target=optBook;setOptBook(null);openMoveForm(target);
              }}/>
              <Button title="PDF’i sil" icon={Trash2} textColor={tc.dangerInk}
                style={{backgroundColor:tc.roseSoft,borderColor:tc.roseEdge,borderBottomColor:dark?'#1F0812':tc.rose}}
                onPress={()=>{
                  haptic.tap();
                  Alert.alert('PDF’i sil',`"${optBook.name}" kitabını kitaplıktan kalıcı olarak silmek istiyor musun? (Çalışma sürelerin ve serin korunur.)`,[
                    {text:'Vazgeç',style:'cancel'},
                    {text:'Sil',style:'destructive',onPress:()=>{
                      deleteBook(optBook.id);
                      haptic.success();
                      setOptBook(null);
                      refresh(dashboard());
                    }}
                  ]);
                }}/>
            </View>
          </View>}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>

    {/* HOME BOOK SHARE MODAL (Annotations / Clean Copy + QR LAN Relay + PDF Export) */}
    <Modal visible={!!shareBook} transparent animationType="fade" onRequestClose={()=>{if(!shareBusy)setShareBook(null);}}>
      <View style={layout.modalBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={()=>{if(!shareBusy)setShareBook(null);}} accessibilityElementsHidden/>
        <ScrollView contentContainerStyle={layout.modalScroll} showsVerticalScrollIndicator={false}>
          {shareBook&&<View style={layout.modalCard}>
            <View style={ts.between}>
              <Text accessibilityRole="header" style={ts.title}>Kitabı paylaş</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Kapat" disabled={shareBusy} onPress={()=>setShareBook(null)} style={({pressed})=>[layout.setupBtn,{width:38,height:38},pressed&&ts.pressed]}>
                <X size={18} color={tc.plum}/>
              </Pressable>
            </View>

            <View style={layout.optCoverSplit}>
              <View style={{alignItems:'center'}}>
                <BookCoverVisual book={shareBook} height={136}/>
              </View>
              <View style={{flex:1,gap:6}}>
                <Text numberOfLines={2} style={ts.bookTitle}>{shareBook.name}</Text>
                <Text style={ts.meta}>{shareBook.subject==='+'?'+ Alanı':[shareBook.subject,shareBook.tag].filter(Boolean).join(' › ')} · Sayfa {shareBook.page}</Text>
              </View>
            </View>

            <View style={{gap:7}}>
              <Text style={ts.field}>Paylaşılacak sürüm</Text>
              <View style={ts.row}>
                {[true,false].map(v=><Button key={String(v)} selected={shareMarked===v} icon={v?PenLine:FileIcon}
                  title={v?'Çizimlerimle':'Temiz Kopya'} hapticType="pick" disabled={shareBusy}
                  onPress={()=>{setShareMarked(v);setShareLink('');}}/>)}
              </View>
            </View>

            {!!shareLink&&<View style={layout.qrCard}>
              <View style={layout.qrBox}><QRCode value={shareLink} size={156} quietZone={10}/></View>
              <Text style={[ts.meta,layout.center]}>Aynı Wi-Fi ağındaki arkadaşın Expo Go ile QR’ı okutup açabilir.</Text>
            </View>}

            <View style={ts.row}>
              <Button title={shareBusy?'Hazırlanıyor…':'QR ile paylaş'} icon={QrCode} primary disabled={shareBusy} onPress={()=>executeHomeShare(true)}/>
              <Button title="PDF olarak gönder" icon={Share2} disabled={shareBusy} onPress={()=>executeHomeShare(false)}/>
            </View>

            <View style={[ts.row,{paddingTop:4}]}>
              <Bluetooth size={15} color={tc.plum}/>
              <Text style={[ts.meta,{flex:1}]}>Bluetooth ile doğrudan eşleşme mobil yol haritasındadır.</Text>
            </View>
          </View>}
        </ScrollView>
      </View>
    </Modal>
    {categoriesOpen&&!form&&<FloatingPanel title="Kategorileri yönet" onClose={closeCategories}>
      <View style={ts.row}>
        <Button title="Dersler" selected={categoryKind==='subject'} onPress={()=>setCategoryKind('subject')}/>
        <Button title="Alt kategoriler" selected={categoryKind==='tag'} onPress={()=>setCategoryKind('tag')}/>
      </View>
      <CategoryEditor key={categoryKind} kind={categoryKind} names={categoryKind==='subject'?subjects.filter(name=>name!=='+'):tags}
        onAdd={name=>addCategory(categoryKind,name)} onDelete={name=>{Keyboard.dismiss();confirmCategoryDeletion(categoryKind,name);}}/>
    </FloatingPanel>}
    {form&&<FloatingPanel key={form} title={form==='settings'?'Koçluk ayarları ve tema':form==='feedback'?'Geri bildirim':formTitle}
      onClose={form==='feedback'?()=>{Keyboard.dismiss();setForm('settings');}:closeForm}
      footer={form==='settings'||form==='feedback'?null:editorActions}>
      {form==='settings'?settingsBody:form==='feedback'?feedbackBody:editorBody}
    </FloatingPanel>}
  </SafeAreaView>;
}

const MemoHome=React.memo(Home);

export default function App(){
  const [theme,setTheme]=useState(()=>dashboard().settings?.theme==='dark'?'dark':'light');
  const [showSplash,setShowSplash]=useState(true);
  const previewSplash=useCallback(()=>setShowSplash(true),[]);
  const [snapshot,setSnapshot]=useState(null);
  const [opacity]=useState(()=>new Animated.Value(1));
  const screen=useRef(null);
  const transition=useRef(null);

  const changeTheme=useCallback(async nextMode=>{
    const next=nextMode==='dark'?'dark':'light';
    if(next===theme||transition.current)return;
    saveSettings({theme:next});
    const current={next};
    transition.current=current;
    try{
      if(await AccessibilityInfo.isReduceMotionEnabled().catch(()=>false)){
        finishTransition(current);
        return;
      }
      if(transition.current!==current)return;
      const uri=await captureRef(screen,{format:'jpg',quality:.92,result:'tmpfile'});
      if(transition.current!==current){releaseCapture(uri);return;}
      current.uri=uri;
      opacity.setValue(1);
      setSnapshot(uri);
    }catch{
      if(transition.current===current)finishTransition(current);
    }
  },[theme,opacity]);

  function finishTransition(current){
    if(!current||transition.current!==current)return;
    transition.current=null;
    clearTimeout(current.loadTimeout);
    setTheme(current.next);
    setSnapshot(null);
    if(current.uri)releaseCapture(current.uri);
  }

  useEffect(()=>{
    const current=transition.current;
    if(!snapshot||current?.uri!==snapshot)return;
    current.loadTimeout=setTimeout(()=>finishTransition(current),800);
    return ()=>clearTimeout(current.loadTimeout);
  },[snapshot]);

  useEffect(()=>{
    const current=transition.current;
    if(!snapshot||!current||theme!==current.next)return;
    clearTimeout(current.loadTimeout);
    const frame=requestAnimationFrame(()=>{
      Animated.timing(opacity,{
        toValue:0,duration:320,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false
      }).start(({finished})=>{if(finished)finishTransition(current);});
    });
    return ()=>cancelAnimationFrame(frame);
  },[snapshot,theme,opacity]);

  useEffect(()=>()=>{
    const current=transition.current;
    transition.current=null;
    clearTimeout(current?.loadTimeout);
    opacity.stopAnimation();
    if(current?.uri)releaseCapture(current.uri);
  },[opacity]);

  return <ThemeProvider mode={theme}>
    <StatusBar barStyle={theme==='dark'?'light-content':'dark-content'}/>
    <View style={{flex:1,backgroundColor:themes[theme].canvas}}>
      <View ref={screen} collapsable={false} style={{flex:1,backgroundColor:themes[theme].canvas}}>
        <SafeAreaProvider><MemoHome theme={theme} onChangeTheme={changeTheme} onPreviewSplash={previewSplash}/></SafeAreaProvider>
      </View>
      {snapshot&&<Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill,{opacity}]}>
        <Image source={{uri:snapshot}} style={StyleSheet.absoluteFill} resizeMode="stretch" fadeDuration={0}
          onLoad={()=>{
            const current=transition.current;
            if(current?.uri!==snapshot)return;
            clearTimeout(current.loadTimeout);
            setTheme(current.next);
          }}
          onError={()=>finishTransition(transition.current)}/>
      </Animated.View>}
      {showSplash&&<SplashPortal onDone={()=>setShowSplash(false)}/>}
    </View>
  </ThemeProvider>;
}
