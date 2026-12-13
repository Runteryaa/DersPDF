import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import { Alert, Animated, AppState, BackHandler, Easing, Keyboard, PanResponder, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions, Vibration } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Linking from 'expo-linking';
import Constants from 'expo-constants';
import { fetch } from 'expo/fetch';
import QRCode from 'react-native-qrcode-svg';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  cancelSession, checkpoint, checkpointAt, creditSession, deleteSignature, fileFor,
  listSignatures, readerState, saveInk, savePage, saveRotations, saveSettings, saveSignature, startSession
} from './store';
import { Button, Cover, LiquidGlass, SurfaceWash, c, s } from './ui';
import { DuriLoading, DuriSpeech, VisualColorPicker } from './reader-widgets';
import { duriLine, nextDuriVariant } from './duri-dialogue';
import {
  ERASER_SIZES, HIGHLIGHT_COLORS, PEN_COLORS, SHAPE_COLORS, STROKE_STYLES,
  countAnnotations, exportAnnotatedPdf, normalizeAnnotations
} from './preview-model';
import { NoteModal, SidebarDrawer, SignatureModal, TextBoxModal } from './PreviewSheets';
import {
  ArrowLeft, ArrowUpRight, Bell, Bluetooth, Check, ChevronDown, ChevronLeft, ChevronRight,
  Circle, Clipboard, Columns2, Copy, Eraser, File as FileIcon, FileWarning, Highlighter,
  Grip, Minus, MoreHorizontal, MousePointer, Palette, PanelLeft, Pause, PenLine, PenTool, Pin, Play, QrCode, Redo2,
  RotateCcw, RotateCw, Save, Scan, Share2, Shapes, Signature, SlidersHorizontal,
  Square, StickyNote, Strikethrough, Timer, Trash2, Type, Underline, Undo2, Wand2,
  X, ZoomIn, ZoomOut
} from 'lucide-react-native';

function formatClock(sec){
  const h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),ss=sec%60;
  const pad=n=>String(n).padStart(2,'0');
  return h>0?`${h}:${pad(m)}:${pad(ss)}`:`${pad(m)}:${pad(ss)}`;
}

export function relay(){
  const host=Constants.expoConfig?.hostUri;
  if(!host)throw Error('Yerel paylaşım için Expo geliştirme sunucusuna bağlan.');
  return 'http://'+host+'/derspdf/books';
}

function chooseDuriLine(kind){
  return duriLine(kind,nextDuriVariant(kind));
}

function ColorGrid({colors,selected,onSelect}){
  return <View style={r.colorGrid}>
    {colors.map(({hex,label})=><Pressable key={hex} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{selected:selected===hex}} onPress={()=>onSelect(hex)}
      style={[r.swatchOuter,selected===hex&&r.swatchActive]}>
      <View style={[r.swatchDot,{backgroundColor:hex==='transparent'?'#FFFFFF':hex,borderStyle:hex==='transparent'?'dashed':'solid'}]}/>
    </Pressable>)}
  </View>;
}

function DraggableOverlay({children,preferredPosition,width,bounds,defaultPoint,onPositionChange,zIndex=38}){
  const position=useRef(new Animated.ValueXY()).current;
  const frame=useRef({height:0,origin:null});
  const limits=useRef(null);
  limits.current={...bounds,width};

  function clamp(point){
    const {left,top,right,bottom,width:panelWidth}=limits.current;
    return {
      x:Math.max(left,Math.min(right-panelWidth,point.x)),
      y:Math.max(top,Math.min(bottom-frame.current.height,point.y)),
    };
  }

  function reposition(height){
    frame.current.height=height;
    const point=preferredPosition.current||defaultPoint||{x:bounds.right-width,y:bounds.top+100};
    position.setValue(clamp(point));
  }

  useLayoutEffect(()=>{reposition(frame.current.height);},[bounds.left,bounds.right,bounds.top,bounds.bottom,width,defaultPoint?.x,defaultPoint?.y]);

  const drag=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onPanResponderGrant:()=>{
      position.stopAnimation(point=>{frame.current.origin=point;});
    },
    onPanResponderMove:(_event,{dx,dy})=>{
      const start=frame.current.origin;
      if(start)position.setValue(clamp({x:start.x+dx,y:start.y+dy}));
    },
    onPanResponderRelease:(_event,{dx,dy})=>{
      const start=frame.current.origin;
      if(!start)return;
      const point=clamp({x:start.x+dx,y:start.y+dy});
      preferredPosition.current=point;
      onPositionChange?.(point);
      position.setValue(point);
      frame.current.origin=null;
    },
    onPanResponderTerminate:()=>{
      position.stopAnimation(point=>{preferredPosition.current=clamp(point);});
      frame.current.origin=null;
    },
  }),[position,preferredPosition,onPositionChange]);

  return <Animated.View onLayout={({nativeEvent})=>reposition(nativeEvent.layout.height)}
    style={[r.movableInkPanel,{zIndex,width,transform:position.getTranslateTransform()}]}>
    {children(drag.panHandlers)}
  </Animated.View>;
}

function MovableInkPanel({children,title,onClose,maxHeight,...dragProps}){
  return <DraggableOverlay {...dragProps}>{handlers=><LiquidGlass style={[r.popCard,{maxHeight,minWidth:0}]}>
      <View style={r.panelHeading}>
        <View {...handlers} style={r.gripArea}>
          <Grip size={17} color="#E0C9EF"/>
          <Text numberOfLines={1} style={r.popTitle}>{title}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Paneli kapat" onPress={onClose} style={r.popClose}>
          <X size={15} color="#FAF5FF"/>
        </Pressable>
      </View>
      {children}
    </LiquidGlass>}</DraggableOverlay>;
}

export default function Reader({book,back,returningFromDuriBreak,onDuriReturn,settings={idleMinutes:5,responseSeconds:10,idleCheckEnabled:true,pencilQuickToggle:true}}){
  const web=useRef(null), initial=useRef(null), annotationsRef=useRef({v:2,pages:{}}), rotationsRef=useRef({}), timer=useRef(null);
  const pillTimer=useRef(null), autoTimer=useRef(null), savedTimer=useRef(null), requestedThumbs=useRef(new Set());

  const [source,setSource]=useState(null),[page,setPage]=useState(0),[total,setTotal]=useState(0);
  const [error,setError]=useState('');
  const [tools,setTools]=useState(false),[markupOpen,setMarkupOpen]=useState(false);
  const [activeTool,setActiveTool]=useState('select');
  const [fingerDraw,setFingerDraw]=useState(false);
  const [openDropdown,setOpenDropdown]=useState(null);
  const [customColor,setCustomColor]=useState(false);
  const [customColors,setCustomColors]=useState(()=>Array.isArray(settings.readerCustomColors)?settings.readerCustomColors:[]);
  const [jumpDraft,setJumpDraft]=useState('');
  const [keyboardInset,setKeyboardInset]=useState(0);

  // Tool settings remembered across pages
  const [toolProps,setToolProps]=useState({
    penColor:'#ac315d',penThickness:2.8,penOpacity:1,penStyle:'solid',
    hiColor:'#facc15',hiThickness:14,hiOpacity:0.36,
    shapeStroke:'#6b21a8',shapeFill:'transparent',shapeThickness:2.5,shapeOpacity:1,shapeStyle:'solid',
    eraserSize:20
  });

  // View, sidebar, search, info
  const [viewMode,setViewMode]=useState('continuous');
  const [fitMode,setFitMode]=useState('fit-width');
  const [zoom,setZoom]=useState(1);
  const zoomRef=useRef(1);
  const [sidebarOpen,setSidebarOpen]=useState(false);
  const [sidebarTab,setSidebarTab]=useState('thumbs');
  const [thumbs,setThumbs]=useState({});
  const [docInfo,setDocInfo]=useState(null);
  const [searchQuery,setSearchQuery]=useState('');
  const [searchResults,setSearchResults]=useState(null);

  // Annotation editing modals & selection state
  const [canUndo,setCanUndo]=useState(false),[canRedo,setCanRedo]=useState(false);
  const [selectedInfo,setSelectedInfo]=useState({page:0,item:null});
  const [hasClipboard,setHasClipboard]=useState(false);
  const [textSel,setTextSel]=useState(null);
  const [sketchCandidate,setSketchCandidate]=useState(null);
  const [editingText,setEditingText]=useState(null);
  const [editingNote,setEditingNote]=useState(null);
  const [sigOpen,setSigOpen]=useState(false);
  const [signatures,setSignatures]=useState(()=>listSignatures());
  const [savedToast,setSavedToast]=useState(false);

  // Study timer state
  const [seconds,setSeconds]=useState(0),[running,setRunning]=useState(false),[pauseReason,setPauseReason]=useState(null);
  const paused=!!pauseReason;
  const [general,setGeneral]=useState(()=>book.subject==='+');
  const [timerPinned,setTimerPinned]=useState(()=>settings.readerTimerPinned===true);
  const [showDeviceClock,setShowDeviceClock]=useState(()=>settings.readerDeviceClock===true);
  const [deviceTime,setDeviceTime]=useState(()=>new Date());
  const [alarmMinutes,setAlarmMinutes]=useState(()=>settings.readerAlarmMinutes||0);
  const [alarmDraft,setAlarmDraft]=useState(()=>settings.readerAlarmMinutes?String(settings.readerAlarmMinutes):'');
  const [alarmAutoPause,setAlarmAutoPause]=useState(()=>settings.readerAlarmAutoPause!==false);
  const [alarmTarget,setAlarmTarget]=useState(()=>alarmMinutes?alarmMinutes*60:null);
  const [alarmReached,setAlarmReached]=useState(false);
  const [timerDetails,setTimerDetails]=useState(false);
  const alarmConfig=useRef({minutes:alarmMinutes,autoPause:alarmAutoPause,target:alarmTarget});
  const [idlePrompt,setIdlePrompt]=useState(null),[pendingIdleMs,setPendingIdleMs]=useState(0),[idleCredited,setIdleCredited]=useState(false);
  const idleCreditPending=useRef(0);
  const [autoBanner,setAutoBanner]=useState(false);
  const [duriCheckLine,setDuriCheckLine]=useState('');
  const [duriPause,setDuriPause]=useState(null);
  const [duriAutoLine,setDuriAutoLine]=useState('');
  const [duriReturnLine,setDuriReturnLine]=useState('');
  const duriReturnTimer=useRef(null);
  const duriBreakPending=useRef(returningFromDuriBreak);
  const backgroundBreakPending=useRef(false);
  const sawPausedReturn=useRef(false);

  // Share state
  const [sharing,setSharing]=useState(false),[marked,setMarked]=useState(true),[link,setLink]=useState(''),[busy,setBusy]=useState(false);
  const [scrollBadge,setScrollBadge]=useState(false);

  const runningRef=useRef(false), pausedRef=useRef(null), idlePromptRef=useRef(null);
  const lastActivityRef=useRef(Date.now()), accumulatedMsRef=useRef(0);
  const inkStreakRef=useRef(null), autoSuppressUntil=useRef(0);
  const settingsRef=useRef(settings), generalRef=useRef(general), bookRef=useRef(book);
  settingsRef.current=settings; generalRef.current=general; bookRef.current=book;

  const insets=useSafeAreaInsets();
  const {width,height}=useWindowDimensions();
  const chromeAnim=useRef(new Animated.Value(0)).current;
  const pagePillAnim=useRef(new Animated.Value(0)).current;
  const shareAnim=useRef(new Animated.Value(0)).current;
  const pulseAnim=useRef(new Animated.Value(1)).current;
  const backAction=useRef(null);
  const inkPanelPosition=useRef(null);
  const inkTrayPosition=useRef(null);
  const timerPosition=useRef(settings.readerTimerPosition||null);
  const clockPosition=useRef(settings.readerClockPosition||null);
  const saveTimerPosition=useCallback(point=>saveSettings({readerTimerPosition:point}),[]);
  const saveClockPosition=useCallback(point=>saveSettings({readerClockPosition:point}),[]);
  const pagerSwipe=useRef(null);
  const pagerResponder=useMemo(()=>PanResponder.create({
    onMoveShouldSetPanResponderCapture:(_event,{dx,dy})=>!!pagerSwipe.current&&Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.4,
    onPanResponderRelease:(_event,{dx})=>{if(Math.abs(dx)>=32)pagerSwipe.current?.(dx<0?1:-1);},
  }),[]);

  const command=m=>web.current?.injectJavaScript('window.command('+JSON.stringify(m)+');true;');

  useEffect(()=>{
    if(!showDeviceClock)return;
    setDeviceTime(new Date());
    const interval=setInterval(()=>setDeviceTime(new Date()),10000);
    return ()=>clearInterval(interval);
  },[showDeviceClock]);

  useEffect(()=>{
    if(Platform.OS!=='ios'||openDropdown!=='jump')return;
    const show=Keyboard.addListener('keyboardWillShow',event=>setKeyboardInset(event.endCoordinates.height));
    const hide=Keyboard.addListener('keyboardWillHide',()=>setKeyboardInset(0));
    return ()=>{show.remove();hide.remove();setKeyboardInset(0);};
  },[openDropdown]);

  function sessionScope(){
    const b=bookRef.current;
    if(generalRef.current||b.subject==='+')return {subject:'Genel',tag:''};
    return {subject:b.subject,tag:b.tag||''};
  }

  function clearDuriReturn(){
    clearTimeout(duriReturnTimer.current);
    setDuriReturnLine('');
  }

  function showDuriReturn(kind){
    clearTimeout(duriReturnTimer.current);
    setDuriReturnLine(chooseDuriLine(kind));
    duriReturnTimer.current=setTimeout(()=>setDuriReturnLine(''),4000);
  }

  function greetDuriReturn(kind){
    backgroundBreakPending.current=false;
    if(duriBreakPending.current){
      duriBreakPending.current=false;
      onDuriReturn?.();
    }
    showDuriReturn(kind);
  }

  function beginSession(backdateMs=0){
    if(timer.current)return;
    const {subject,tag}=sessionScope();
    const resuming=pausedRef.current||backgroundBreakPending.current||duriBreakPending.current;
    timer.current=startSession(subject,tag,Date.now()-backdateMs);
    runningRef.current=true;pausedRef.current=null;idlePromptRef.current=null;lastActivityRef.current=Date.now();
    idleCreditPending.current=0;
    setRunning(true);setPauseReason(null);setIdlePrompt(null);setPendingIdleMs(0);setIdleCredited(false);setAlarmReached(false);
    setSeconds(elapsedAt(Date.now()));
    if(resuming)greetDuriReturn('timerReturn');
  }

  function elapsedMsAt(now){
    const current=timer.current;
    return accumulatedMsRef.current+(current?Math.max(0,now-current.start):0);
  }

  function elapsedAt(now){
    return Math.floor(elapsedMsAt(now)/1000);
  }

  function finishSegment(reason=null,end=idlePromptRef.current!==null?lastActivityRef.current:Date.now()){
    if(timer.current){
      checkpointAt(timer.current.id,Math.max(timer.current.start,end));
      accumulatedMsRef.current=elapsedMsAt(end);
      timer.current=null;
    }
    runningRef.current=false;pausedRef.current=reason;idlePromptRef.current=null;
    setRunning(false);setPauseReason(reason);setIdlePrompt(null);setAutoBanner(false);
    setSeconds(elapsedAt(end));
    clearDuriReturn();
  }

  function endStudy(){
    finishSegment();
    accumulatedMsRef.current=0;
    idleCreditPending.current=0;
    setSeconds(0);
    setPendingIdleMs(0);
    setIdleCredited(false);
    setAlarmReached(false);
    setStudyAlarmTarget(alarmConfig.current.minutes?alarmConfig.current.minutes*60:null);
    inkStreakRef.current=null;
  }

  function setStudyAlarmTarget(target){
    alarmConfig.current.target=target;
    setAlarmTarget(target);
  }

  function changeStudyAlarm(minutes){
    saveSettings({readerAlarmMinutes:minutes});
    alarmConfig.current.minutes=minutes;
    setAlarmMinutes(minutes);
    setAlarmDraft(minutes?String(minutes):'');
    setAlarmReached(false);
    const now=idlePromptRef.current!==null?lastActivityRef.current:Date.now();
    setStudyAlarmTarget(minutes?elapsedAt(now)+minutes*60:null);
  }

  function checkStudyAlarm(elapsed,now){
    const {target,autoPause}=alarmConfig.current;
    if(target===null||elapsed<target)return;
    setStudyAlarmTarget(null);
    if(autoPause)finishSegment('alarm',now);
    Vibration.vibrate(500);
    setAlarmReached(true);
  }

  function undoAutoStart(){
    if(timer.current){cancelSession(timer.current.id);timer.current=null;}
    runningRef.current=false;pausedRef.current=null;idlePromptRef.current=null;
    setRunning(false);setPauseReason(null);setIdlePrompt(null);setAutoBanner(false);
    setSeconds(elapsedAt(Date.now()));
    inkStreakRef.current=null;autoSuppressUntil.current=Date.now()+60000;
  }

  function confirmStillWorking(){
    lastActivityRef.current=Date.now();
    idlePromptRef.current=null;
    setIdlePrompt(null);
    greetDuriReturn('stillHere');
  }

  function creditIdleStretch(){
    const duration=idleCreditPending.current;
    if(!duration)return;
    idleCreditPending.current=0;
    const {subject,tag}=sessionScope();
    creditSession(subject,tag,duration);
    accumulatedMsRef.current+=duration;
    setSeconds(elapsedAt(Date.now()));setIdleCredited(true);setPendingIdleMs(0);
  }

  function persistAll(showToast=false){
    saveInk(book.id,annotationsRef.current);
    saveRotations(book.id,rotationsRef.current);
    if(page>0)savePage(book.id,page);
    if(showToast){
      setSavedToast(true);
      clearTimeout(savedTimer.current);
      savedTimer.current=setTimeout(()=>setSavedToast(false),1500);
    }
  }

  function leave(){persistAll(false);finishSegment();back();}

  backAction.current=()=>{
    if(sharing){setSharing(false);return true;}
    if(sigOpen){setSigOpen(false);return true;}
    if(editingText){setEditingText(null);return true;}
    if(editingNote){setEditingNote(null);return true;}
    if(sidebarOpen){setSidebarOpen(false);return true;}
    if(openDropdown){setOpenDropdown(null);return true;}
    if(markupOpen){setMarkupOpen(false);selectTool('select');return true;}
    leave();return true;
  };

  useEffect(()=>{
    let live=true;
    (async()=>{
      const state=readerState(book.id);
      let rawInk={};
      try{rawInk=JSON.parse(state.ink||'{}');}catch{}
      annotationsRef.current=normalizeAnnotations(rawInk);
      rotationsRef.current=JSON.parse(state.rotations||'{}');
      const asset=await Asset.fromModule(require('./pdf.reader')).downloadAsync();
      const html=await new File(asset.localUri).text();
      initial.current={
        type:'load',page:state.page,annotations:annotationsRef.current,rotations:rotationsRef.current,
        data:await fileFor(book.id).base64(),
        top:insets.top+62,bottom:insets.bottom+72
      };
      if(live)setSource({html});
    })().catch(e=>{if(live)setError(e.message);});

    const interval=setInterval(()=>{
      if(!runningRef.current||!timer.current)return;
      const now=Date.now(),cfg=settingsRef.current||{};
      const idleMs=Math.max(1,cfg.idleMinutes||5)*60000,respSec=Math.max(3,cfg.responseSeconds||10);
      if(idlePromptRef.current!==null){
        const next=idlePromptRef.current-1;
        if(next<=0){
          const activeEnd=lastActivityRef.current;
          finishSegment('idle',activeEnd);
          idleCreditPending.current=idleMs;
          setPendingIdleMs(idleMs);setIdleCredited(false);
          sawPausedReturn.current=false;
          setDuriPause({line:chooseDuriLine('timerPaused'),returned:false});
        }else{idlePromptRef.current=next;setIdlePrompt(next);}
        return;
      }
      checkpoint(timer.current.id);
      const elapsed=elapsedAt(now);
      setSeconds(elapsed);
      if(cfg.idleCheckEnabled!==false&&now-lastActivityRef.current>=idleMs){
        setDuriCheckLine(chooseDuriLine('idleCheck'));
        idlePromptRef.current=respSec;setIdlePrompt(respSec);
      }else{
        checkStudyAlarm(elapsed,now);
      }
    },1000);

    const sub=AppState.addEventListener('change',st=>{
      if(st!=='background')return;
      persistAll(false);
      if(runningRef.current){
        backgroundBreakPending.current=true;
        finishSegment('background');
      }
    });
    const hw=BackHandler.addEventListener('hardwareBackPress',()=>backAction.current());
    return ()=>{
      live=false;clearInterval(interval);clearTimeout(pillTimer.current);clearTimeout(autoTimer.current);clearTimeout(savedTimer.current);
      clearTimeout(duriReturnTimer.current);
      sub.remove();hw.remove();if(timer.current)checkpoint(timer.current.id);
    };
  },[book.id]);

  const barVisible=tools||markupOpen||!!error||!page;

  useEffect(()=>{
    Animated.spring(chromeAnim,{toValue:barVisible&&!sharing?1:0,damping:22,stiffness:250,mass:0.8,useNativeDriver:true}).start();
  },[barVisible,sharing]);

  useEffect(()=>{
    if(!sharing){shareAnim.setValue(0);return;}
    Animated.spring(shareAnim,{toValue:1,damping:21,stiffness:240,mass:0.85,useNativeDriver:true}).start();
  },[sharing]);

  useEffect(()=>{
    Animated.timing(pagePillAnim,{toValue:scrollBadge&&!barVisible&&!sharing&&page>0?1:0,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();
  },[scrollBadge,barVisible,sharing,page]);

  useEffect(()=>{
    if(!running){pulseAnim.setValue(1);return;}
    const loop=Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim,{toValue:0.3,duration:750,useNativeDriver:true}),
      Animated.timing(pulseAnim,{toValue:1,duration:750,useNativeDriver:true})
    ]));
    loop.start();return ()=>loop.stop();
  },[running]);

  function selectTool(nextTool,nextFinger=fingerDraw){
    setActiveTool(nextTool);
    setOpenDropdown(null);
    setTextSel(null);
    command({type:'tool',tool:nextTool,fingerDraw:nextFinger});
  }

  function updateToolProps(patch){
    const next={...toolProps,...patch};
    setToolProps(next);
    command({type:'props',props:next});
  }

  function applyView(nextMode=viewMode,nextFit=fitMode,nextZoom=zoomRef.current){
    const z=Math.max(0.5,Math.min(4.0,Math.round(nextZoom*100)/100));
    zoomRef.current=z;
    setViewMode(nextMode);setFitMode(nextFit);setZoom(z);
    command({type:'view',viewMode:nextMode,fitMode:nextFit,zoom:z});
  }

  function handleActivity(kind){
    const now=Date.now();
    lastActivityRef.current=now;
    if(idlePromptRef.current!==null){
      confirmStillWorking();
    }else if(pausedRef.current==='idle'&&!sawPausedReturn.current){
      sawPausedReturn.current=true;
      setDuriPause({line:chooseDuriLine('pausedReturn'),returned:true});
    }else if(duriBreakPending.current||backgroundBreakPending.current){
      greetDuriReturn('welcomeBack');
    }
    if(kind==='ink'&&bookRef.current.counts&&!runningRef.current&&!pausedRef.current&&now>autoSuppressUntil.current){
      const streak=inkStreakRef.current;
      if(!streak||now-streak.last>20000){
        inkStreakRef.current={start:now,last:now,strokes:1};
      }else{
        streak.strokes+=1;streak.last=now;
        if(streak.strokes>=2&&now-streak.start>=58000){
          inkStreakRef.current=null;beginSession(60000);setDuriAutoLine(chooseDuriLine('autoStart'));setAutoBanner(true);
          clearTimeout(autoTimer.current);autoTimer.current=setTimeout(()=>setAutoBanner(false),12000);
        }
      }
    }
  }

  function message(event){
    const m=JSON.parse(event.nativeEvent.data);
    if(m.type==='ready'){command(initial.current);command({type:'props',props:toolProps});}
    if(m.type==='page'){setPage(m.page);setTotal(m.total);savePage(book.id,m.page);}
    if(m.type==='scroll'){setScrollBadge(true);clearTimeout(pillTimer.current);pillTimer.current=setTimeout(()=>setScrollBadge(false),1400);}
    if(m.type==='drawstart'){setOpenDropdown(null);}
    if(m.type==='activity')handleActivity(m.kind);
    if(m.type==='ink'){
      annotationsRef.current=m.data;saveInk(book.id,m.data);setLink('');
      if(typeof m.canUndo==='boolean')setCanUndo(m.canUndo);
      if(typeof m.canRedo==='boolean')setCanRedo(m.canRedo);
    }
    if(m.type==='rotations'){rotationsRef.current=m.rotations||{};saveRotations(book.id,rotationsRef.current);}
    if(m.type==='zoom'&&typeof m.zoom==='number'){zoomRef.current=m.zoom;setZoom(m.zoom);}
    if(m.type==='selection')setSelectedInfo({page:m.page||0,item:m.item||null});
    if(m.type==='textSelected')setTextSel({page:m.page,text:m.text,rects:m.rects});
    if(m.type==='sketchCandidate')setSketchCandidate({page:m.page,id:m.id,candidate:m.candidate});
    if(m.type==='editItem'){
      if(m.item?.type==='textbox')setEditingText({page:m.page,item:m.item,isNew:!!m.isNew});
      else if(m.item?.type==='note')setEditingNote({page:m.page,item:m.item,isNew:!!m.isNew});
    }
    if(m.type==='toolChanged')setActiveTool(m.tool||'select');
    if(m.type==='docInfo')setDocInfo(m);
    if(m.type==='searchResults')setSearchResults(m.results||[]);
    if(m.type==='thumb')setThumbs(prev=>({...prev,[m.page]:m.uri}));
    if(m.type==='error')setError(m.message);
    if(m.type==='controls'){lastActivityRef.current=Date.now();setTools(v=>!v);setOpenDropdown(null);}
  }

  async function share(qr){
    setBusy(true);
    try{
      let file=fileFor(book.id);
      const hasAnns=countAnnotations(annotationsRef.current)>0||Object.values(rotationsRef.current||{}).some(Boolean);
      if(marked&&hasAnns){
        const doc=await PDFDocument.load(await file.bytes());
        await exportAnnotatedPdf(doc,annotationsRef.current,rotationsRef.current,{StandardFonts,degrees,rgb});
        file=new File(Paths.cache,book.id+'-cizimli.pdf');
        file.write(await doc.save());
      }
      if(qr){
        const response=await fetch(relay(),{method:'POST',headers:{'Content-Type':'application/pdf'},body:file});
        if(!response.ok)throw Error(response.status===413?'En fazla 64 MB paylaşılabilir.':'Yerel paylaşım sunucusuna ulaşılamadı.');
        const {id}=await response.json();setLink(Linking.createURL('kitap',{queryParams:{id}}));
      }else await Sharing.shareAsync(file.uri,{mimeType:'application/pdf',UTI:'com.adobe.pdf'});
    }catch(e){Alert.alert('Paylaşım tamamlanamadı',e.message);}finally{setBusy(false);}
  }

  const pageNumbers=useMemo(()=>Array.from({length:total},(_,i)=>i+1),[total]);
  const onViewableItemsChanged=useRef(({viewableItems})=>{
    if(!viewableItems?.length)return;
    const batch=[];
    for(const it of viewableItems){const n=it.item;if(n&&!requestedThumbs.current.has(n)){requestedThumbs.current.add(n);batch.push(n);}}
    if(batch.length)web.current?.injectJavaScript('window.command('+JSON.stringify({type:'thumbs',pages:batch})+');true;');
  }).current;
  const viewabilityConfig=useRef({itemVisiblePercentThreshold:20}).current;

  function toolBtn(Icon,label,active,onPress,{disabled=false,badge=false,dropdown=false,accent=false}={}){
    return <Pressable hitSlop={3} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active,disabled}} disabled={disabled} onPress={onPress}
      style={({pressed})=>[r.toolBtn,active&&r.toolBtnActive,accent&&r.accentBtn,pressed&&r.pressed,disabled&&r.disabled]}>
      <Icon size={17} color={accent?'#291D35':active?c.apricot:'#FAF5FF'} strokeWidth={2.1}/>
      {dropdown&&<ChevronDown size={11} color={active?c.apricot:'#D8C7E6'}/>}
      {badge&&<View style={r.dot}/>}
    </Pressable>;
  }

  function inkButton(Icon,label,tool,color){
    const active=activeTool===tool;
    return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}}
      onPress={()=>selectTool(tool)} style={({pressed})=>[r.inkButton,active&&r.inkButtonActive,pressed&&r.pressed]}>
      <Icon size={19} color={color} strokeWidth={2.3}/>
      <View style={[r.inkIndicator,{backgroundColor:active?color:'transparent'}]}/>
    </Pressable>;
  }

  const isShapeActive=['rect','circle','arrow','line','freeform'].includes(activeTool);
  const isTextMarkActive=['highlighter','underline','strikethrough'].includes(activeTool);
  const ActiveShapeIcon=activeTool==='circle'?Circle:activeTool==='arrow'?ArrowUpRight:activeTool==='line'?Minus:activeTool==='freeform'?Shapes:Square;
  const ActiveTextMarkIcon=activeTool==='underline'?Underline:activeTool==='strikethrough'?Strikethrough:Highlighter;
  const paletteField=isShapeActive?'shapeStroke':activeTool==='highlighter'?'hiColor':'penColor';
  const paletteColors=paletteField==='hiColor'?HIGHLIGHT_COLORS:PEN_COLORS;
  const colorChoices=[...paletteColors,...customColors.filter(hex=>!paletteColors.some(color=>color.hex===hex)).map(hex=>({hex,label:'Kayıtlı özel renk'}))];
  const paletteColor=toolProps[paletteField];
  const panelHeight=Math.max(132,height-insets.top-insets.bottom-112);
  const panelBounds={left:insets.left+10,top:insets.top+10,right:width-insets.right-10,bottom:height-insets.bottom-10};
  const inkPanelWidth=Math.min(316,panelBounds.right-panelBounds.left);
  const inkPanelProps={preferredPosition:inkPanelPosition,width:inkPanelWidth,maxHeight:panelHeight,bounds:panelBounds,onClose:()=>setOpenDropdown(null)};
  const zoomBy=delta=>applyView(viewMode,fitMode,zoomRef.current+delta);
  const clock=formatClock(seconds);
  const subjectLabel=book.subject==='+'?'+ Alanı':[book.subject,book.tag].filter(Boolean).join(' › ');
  const idleMinLabel=Math.max(1,settings?.idleMinutes||5);
  const nextAlarmMinutes=Number(alarmDraft);
  const validAlarmMinutes=Number.isInteger(nextAlarmMinutes)&&nextAlarmMinutes>=1&&nextAlarmMinutes<=180;
  const pageStep=viewMode==='two-page'?2:1;
  const firstPage=viewMode==='two-page'&&page%2===0?page-1:page;
  const lastPage=Math.min(total,firstPage+pageStep-1);
  const pageCountLabel=`${firstPage===lastPage?firstPage:`${firstPage}–${lastPage}`} / ${total}`;
  function jumpToPage(){
    const target=Number(jumpDraft);
    if(!Number.isInteger(target)||target<1||target>total)return;
    Keyboard.dismiss();
    command({type:'page',page:target});
    setOpenDropdown(null);
  }
  function flipPage(direction){
    const next=firstPage+direction*pageStep;
    if(next>=1&&next<=total)command({type:'page',page:next});
  }
  pagerSwipe.current=pageStep===2?flipPage:null;
  const showTimer=page>0&&!!book.counts&&!sharing&&openDropdown!=='timer'&&(timerPinned||(running&&!barVisible));
  const timerTop=insets.top+(barVisible&&!markupOpen?58:10);
  const duriEvent=idlePrompt!==null?'check':pauseReason==='idle'?'paused':autoBanner&&running?'auto':duriReturnLine&&!paused?'return':null;
  const duriLineText=duriEvent==='check'?duriCheckLine:duriEvent==='paused'?duriPause?.line:duriEvent==='auto'?duriAutoLine:duriEvent==='return'?duriReturnLine:null;

  return <View style={r.screen}>
    <StatusBar hidden/>
    <View style={StyleSheet.absoluteFill} accessibilityElementsHidden={sharing} importantForAccessibility={sharing?'no-hide-descendants':'auto'}>
      {error?<View style={r.feedback}><FileWarning size={32} color={c.apricot}/><Text style={r.label}>PDF açılamadı</Text><Text style={r.detail}>{error}</Text></View>:
      source?<WebView ref={web} source={source} originWhitelist={['*']} javaScriptEnabled onMessage={message}
        contentInsetAdjustmentBehavior="never" setBuiltInZoomControls={false} setDisplayZoomControls={false} nestedScrollEnabled overScrollMode="never"
        onShouldStartLoadWithRequest={req=>req.url==='about:blank'||req.url.startsWith('data:text/html')} style={r.screen}/>:null}
      {!error&&!page&&<View pointerEvents="none" style={r.feedback}>
        <DuriLoading/>
      </View>}
    </View>

    {/* Floating Page Pill during scroll */}
    {page>0&&<Animated.View pointerEvents="none" style={[r.floatingBadge,{top:insets.top+10,left:insets.left+12,opacity:pagePillAnim}]}>
      <LiquidGlass style={r.pillGlass}><Text style={r.floatingBadgeText}>{pageCountLabel}</Text></LiquidGlass>
    </Animated.View>}

    {/* Ambient Timer Pill when Chrome hidden */}
    {showTimer&&<DraggableOverlay preferredPosition={timerPosition} width={126} bounds={panelBounds} zIndex={28}
      defaultPoint={{x:panelBounds.right-126,y:timerTop}} onPositionChange={saveTimerPosition}>
      {handlers=>
      <LiquidGlass style={r.ambientTimer}>
        <View {...handlers} style={r.widgetGrip}><Grip size={14} color="#C8AED9"/></View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Çalışma sayacı, ${clock}`}
          onPress={()=>{setTools(true);setOpenDropdown('timer');}} style={r.ambientTimeButton}>
          <Text style={r.ambientTimerText}>{clock}</Text>
        </Pressable>
        {timerPinned&&toolBtn(running?Pause:Play,running?'Sayacı duraklat':paused?'Sayaca devam et':'Sayacı başlat',false,
          ()=>running?finishSegment('manual'):beginSession())}
      </LiquidGlass>}
    </DraggableOverlay>}
    {showDeviceClock&&page>0&&!sharing&&<DraggableOverlay preferredPosition={clockPosition} width={88} bounds={panelBounds} zIndex={28}
      defaultPoint={{x:panelBounds.left,y:timerTop}} onPositionChange={saveClockPosition}>
      {handlers=><LiquidGlass style={r.ambientTimer}><View {...handlers} style={r.widgetGrip}><Grip size={14} color="#C8AED9"/></View>
        <Text style={r.ambientTimerText}>{deviceTime.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})}</Text>
      </LiquidGlass>}
    </DraggableOverlay>}

    {/* TOP APPLE PREVIEW WINDOW BAR */}
    {!markupOpen&&<Animated.View pointerEvents={barVisible&&!sharing?'box-none':'none'} style={[r.topWrap,{top:insets.top+8,left:insets.left+10,right:insets.right+10,opacity:chromeAnim,transform:[{translateY:chromeAnim.interpolate({inputRange:[0,1],outputRange:[-20,0]})}]}]}>
      <View style={r.topBar}>
        <LiquidGlass style={r.leftCluster}>
          {toolBtn(ArrowLeft,'Kitaplık',false,leave)}
          {toolBtn(PanelLeft,'Kenar çubuğu',sidebarOpen,()=>{
            setSidebarOpen(v=>!v);setOpenDropdown(null);
            if(!sidebarOpen&&total>0)command({type:'thumbs',pages:Array.from({length:Math.min(12,total)},(_,i)=>i+1)});
          },{disabled:!page})}
          <View style={r.titleWrap}>
            <Text numberOfLines={1} style={r.name}>{book.name}</Text>
            {page>0&&<Text numberOfLines={1} style={r.subName}>{pageCountLabel} · %{Math.round(zoom*100)}</Text>}
          </View>
        </LiquidGlass>

        <LiquidGlass style={r.rightCluster}>
          {toolBtn(Scan,'Görünüm, yakınlaştırma ve döndürme',openDropdown==='view',()=>setOpenDropdown(d=>d==='view'?null:'view'),{disabled:!page})}
          {!!book.counts&&toolBtn(Timer,'Çalışma sayacı',openDropdown==='timer'||running||paused,()=>setOpenDropdown(d=>d==='timer'?null:'timer'),{badge:running||paused})}
          {toolBtn(PenTool,'İşaretleme araç çubuğu',markupOpen,()=>{
            const next=!markupOpen;setMarkupOpen(next);setOpenDropdown(null);
            if(!next)selectTool('select');
          },{disabled:!page})}
          {toolBtn(Save,'Kaydet',savedToast,()=>persistAll(true),{disabled:!page})}
          {toolBtn(Share2,'Paylaş',false,()=>{persistAll(false);setSharing(true);},{disabled:!page})}
        </LiquidGlass>
      </View>

    </Animated.View>}
    {markupOpen&&!sharing&&<DraggableOverlay preferredPosition={inkTrayPosition} width={Math.min(330,panelBounds.right-panelBounds.left)} bounds={panelBounds}
      defaultPoint={{x:(width-Math.min(330,panelBounds.right-panelBounds.left))/2,y:insets.top+10}} zIndex={24}>
      {handlers=><View style={r.inkTray}>
        <View {...handlers} style={r.widgetGrip}><Grip size={14} color="#C8AED9"/></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={r.inkTrayTools}>
        {inkButton(PenLine,'Kalem','pen',toolProps.penColor==='#ffffff'?'#FAF5FF':toolProps.penColor==='#1f1b24'?'#D5CAE2':toolProps.penColor)}
        {inkButton(Highlighter,'Fosforlu kalem','highlighter',toolProps.hiColor)}
        {inkButton(Eraser,'Silgi','eraser','#E3CFDA')}
        <View style={r.vDiv}/>
        <Pressable accessibilityRole="button" accessibilityLabel="Renk paleti"
          accessibilityState={{expanded:openDropdown==='palette'}}
          onPress={()=>{setCustomColor(false);setOpenDropdown(d=>d==='palette'?null:'palette');}}
          style={({pressed})=>[r.paletteButton,openDropdown==='palette'&&r.inkButtonActive,pressed&&r.pressed]}>
          <View style={[r.paletteChip,{backgroundColor:paletteColor}]}/><ChevronDown size={11} color="#F8EFFA"/>
        </Pressable>
        {toolBtn(Undo2,'Geri al',false,()=>command({type:'undo'}),{disabled:!canUndo})}
        {toolBtn(Redo2,'İleri al',false,()=>command({type:'redo'}),{disabled:!canRedo})}
        {toolBtn(MoreHorizontal,'Diğer işaretleme araçları',openDropdown==='inkMenu',()=>setOpenDropdown(d=>d==='inkMenu'?null:'inkMenu'))}
        </ScrollView>
        {toolBtn(X,'Kalem çubuğunu kapat',false,()=>{setMarkupOpen(false);selectTool('select');setTools(true);})}
      </View>}
    </DraggableOverlay>}

    {/* DROPDOWNS & INSPECTOR POPOVERS */}
    {barVisible&&markupOpen&&!sharing&&openDropdown==='inkMenu'&&<View style={[r.popoverPos,{top:insets.top+110,right:insets.right+12}]}>
      <LiquidGlass style={[r.popCard,{width:296}]}>
        <Text style={r.popTitle}>İşaretleme araçları</Text>
        <View style={r.gridWrap}>
          {toolBtn(MousePointer,'Seçim aracı',activeTool==='select',()=>selectTool('select'))}
          {toolBtn(Type,'Metin seçimi',activeTool==='text-select',()=>selectTool('text-select'))}
          {toolBtn(Wand2,'Eskiz aracı',activeTool==='sketch',()=>selectTool('sketch'))}
          {toolBtn(ActiveTextMarkIcon,'Metin işaretleme',isTextMarkActive,()=>setOpenDropdown('textmark'),{dropdown:true})}
          {toolBtn(ActiveShapeIcon,'Şekiller',isShapeActive,()=>setOpenDropdown('shapes'),{dropdown:true})}
          {toolBtn(PenTool,'Metin kutusu',activeTool==='textbox',()=>selectTool('textbox'))}
          {toolBtn(StickyNote,'Not ekle',activeTool==='note',()=>selectTool('note'))}
          {toolBtn(Signature,'İmza',sigOpen,()=>{setOpenDropdown(null);setSigOpen(true);})}
          {toolBtn(SlidersHorizontal,'Araç ayarları',false,()=>setOpenDropdown('props'))}
          {toolBtn(Scan,'Görünüm ve yakınlaştırma',false,()=>setOpenDropdown('view'))}
          {!!book.counts&&toolBtn(Timer,'Çalışma sayacı',false,()=>setOpenDropdown('timer'))}
        </View>
      </LiquidGlass>
    </View>}

    {barVisible&&markupOpen&&!sharing&&openDropdown==='palette'&&<MovableInkPanel {...inkPanelProps}
      title={paletteField==='hiColor'?'Fosfor renkleri':paletteField==='shapeStroke'?'Şekil renkleri':'Kalem renkleri'}>
        <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" style={{flexGrow:0,flexShrink:1}} contentContainerStyle={{gap:8}}>
          <ColorGrid colors={colorChoices} selected={paletteColor} onSelect={hex=>updateToolProps({[paletteField]:hex})}/>
          <View style={r.gridWrap}>
            <Pressable accessibilityRole="button" accessibilityState={{expanded:customColor}} onPress={()=>setCustomColor(v=>!v)} style={r.shapeTile}>
              <Palette size={15} color="#FAF5FF"/><Text style={r.shapeLbl}>Özel renk</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={()=>setOpenDropdown('props')} style={r.shapeTile}>
              <SlidersHorizontal size={15} color="#FAF5FF"/><Text style={r.shapeLbl}>Araç ayarları</Text>
            </Pressable>
          </View>
          {customColor&&<VisualColorPicker onSave={hex=>{
            const updated=[hex,...customColors.filter(color=>color!==hex)].slice(0,12);
            saveSettings({readerCustomColors:updated});
            setCustomColors(updated);updateToolProps({[paletteField]:hex});setCustomColor(false);
          }}/>}
        </ScrollView>
    </MovableInkPanel>}
    {barVisible&&!sharing&&openDropdown==='textmark'&&<View style={[r.popoverPos,{top:insets.top+(markupOpen?114:62),left:insets.left+14}]}>
      <LiquidGlass style={r.popCard}>
        <Text style={r.popTitle}>Metin İşaretleme</Text>
        <View style={r.popRow}>
          {toolBtn(Highlighter,'Vurgulayıcı',activeTool==='highlighter',()=>selectTool('highlighter'))}
          <Text style={r.popLabel} onPress={()=>selectTool('highlighter')}>Vurgulayıcı</Text>
        </View>
        <View style={r.popRow}>
          {toolBtn(Underline,'Altını Çiz',activeTool==='underline',()=>selectTool('underline'))}
          <Text style={r.popLabel} onPress={()=>selectTool('underline')}>Altını Çiz</Text>
        </View>
        <View style={r.popRow}>
          {toolBtn(Strikethrough,'Üstünü Çiz',activeTool==='strikethrough',()=>selectTool('strikethrough'))}
          <Text style={r.popLabel} onPress={()=>selectTool('strikethrough')}>Üstünü Çiz</Text>
        </View>
      </LiquidGlass>
    </View>}

    {barVisible&&!sharing&&openDropdown==='shapes'&&<View style={[r.popoverPos,{top:insets.top+(markupOpen?114:62),left:insets.left+52}]}>
      <LiquidGlass style={r.popCard}>
        <Text style={r.popTitle}>Şekiller</Text>
        <View style={r.gridWrap}>
          {[
            ['rect','Dikdörtgen',Square],
            ['circle','Daire',Circle],
            ['arrow','Ok',ArrowUpRight],
            ['line','Çizgi',Minus],
            ['freeform','Serbest',Shapes]
          ].map(([id,lbl,Ic])=><Pressable key={id} onPress={()=>selectTool(id)} style={[r.shapeTile,activeTool===id&&r.shapeTileActive]}>
            <Ic size={17} color={activeTool===id?c.apricot:'#FAF5FF'}/>
            <Text style={r.shapeLbl}>{lbl}</Text>
          </Pressable>)}
        </View>
      </LiquidGlass>
    </View>}

    {/* TOOL SETTINGS POPOVER (Pen, Sketch, Highlighter, Shapes, Eraser) */}
    {barVisible&&!sharing&&openDropdown==='props'&&<MovableInkPanel {...inkPanelProps}
      title={activeTool==='eraser'?'Silgi Ayarları':activeTool==='highlighter'?'Vurgulayıcı':isShapeActive?'Şekil Özellikleri':'Kalem ve Çizim'}>

        <ScrollView style={{flexGrow:0,flexShrink:1}} contentContainerStyle={{gap:8}}>
        {activeTool==='eraser'?<>
          <Text style={r.popMeta}>Silgi Boyutu</Text>
          <View style={s.row}>
            {ERASER_SIZES.map(es=><Pressable key={es.label} onPress={()=>updateToolProps({eraserSize:es.size})} style={[r.segBtn,toolProps.eraserSize===es.size&&r.segBtnActive]}>
              <Text style={r.segText}>{es.label}</Text>
            </Pressable>)}
          </View>
          <View style={s.between}>
            <Text style={r.popMeta}>Parmakla silme</Text>
            <Switch trackColor={{true:c.plum}} value={fingerDraw} onValueChange={v=>{setFingerDraw(v);command({type:'tool',tool:activeTool,fingerDraw:v});}}/>
          </View>
        </>:activeTool==='highlighter'?<>
          <Text style={r.popMeta}>Renk</Text>
          <ColorGrid colors={HIGHLIGHT_COLORS} selected={toolProps.hiColor} onSelect={hiColor=>updateToolProps({hiColor})}/>
          <Text style={r.popMeta}>Kalınlık & Şeffaflık</Text>
          <View style={s.row}>
            {[10,14,22].map(w=><Pressable key={w} onPress={()=>updateToolProps({hiThickness:w})} style={[r.segBtn,toolProps.hiThickness===w&&r.segBtnActive]}><Text style={r.segText}>{w}pt</Text></Pressable>)}
            {[0.25,0.36,0.55].map(o=><Pressable key={o} onPress={()=>updateToolProps({hiOpacity:o})} style={[r.segBtn,toolProps.hiOpacity===o&&r.segBtnActive]}><Text style={r.segText}>%{Math.round(o*100)}</Text></Pressable>)}
          </View>
          <View style={s.between}>
            <Text style={r.popMeta}>Serbest parmak vurgusu</Text>
            <Switch trackColor={{true:c.plum}} value={fingerDraw} onValueChange={v=>{setFingerDraw(v);command({type:'tool',tool:activeTool,fingerDraw:v});}}/>
          </View>
        </>:isShapeActive?<>
          <Text style={r.popMeta}>Kenarlık Rengi</Text>
          <View style={s.row}>
            {SHAPE_COLORS.filter(x=>x.hex!=='transparent').map(sw=><Pressable key={sw.hex} onPress={()=>updateToolProps({shapeStroke:sw.hex})} style={[r.swatchOuter,toolProps.shapeStroke===sw.hex&&r.swatchActive]}>
              <View style={[r.swatchDot,{backgroundColor:sw.hex}]}/>
            </Pressable>)}
          </View>
          {(activeTool==='rect'||activeTool==='circle'||activeTool==='freeform')&&<>
            <Text style={r.popMeta}>Dolgu Rengi</Text>
            <View style={s.row}>
              {SHAPE_COLORS.map(sw=><Pressable key={sw.hex} onPress={()=>updateToolProps({shapeFill:sw.hex})} style={[r.swatchOuter,toolProps.shapeFill===sw.hex&&r.swatchActive]}>
                <View style={[r.swatchDot,{backgroundColor:sw.hex==='transparent'?'#FFFFFF':sw.hex,borderStyle:sw.hex==='transparent'?'dashed':'solid'}]}/>
              </Pressable>)}
            </View>
          </>}
          <Text style={r.popMeta}>Kalınlık, Stil & Şeffaflık</Text>
          <View style={s.row}>
            {[1.5,2.5,4.5].map(w=><Pressable key={w} onPress={()=>updateToolProps({shapeThickness:w})} style={[r.segBtn,toolProps.shapeThickness===w&&r.segBtnActive]}><Text style={r.segText}>{w}px</Text></Pressable>)}
            {STROKE_STYLES.map(st=><Pressable key={st.id} onPress={()=>updateToolProps({shapeStyle:st.id})} style={[r.segBtn,toolProps.shapeStyle===st.id&&r.segBtnActive]}><Text style={r.segText}>{st.label}</Text></Pressable>)}
            {[0.5,1].map(o=><Pressable key={o} onPress={()=>updateToolProps({shapeOpacity:o})} style={[r.segBtn,toolProps.shapeOpacity===o&&r.segBtnActive]}><Text style={r.segText}>%{Math.round(o*100)}</Text></Pressable>)}
          </View>
        </>:<>
          <Text style={r.popMeta}>Kalem Rengi</Text>
          <ColorGrid colors={PEN_COLORS} selected={toolProps.penColor} onSelect={penColor=>updateToolProps({penColor})}/>
          <Text style={r.popMeta}>Kalınlık</Text>
          <View style={s.row}>
            {[1.6,2.8,5,8.5].map(w=><Pressable key={w} onPress={()=>updateToolProps({penThickness:w})} style={[r.segBtn,toolProps.penThickness===w&&r.segBtnActive]}>
              <Text style={r.segText}>{w}pt</Text>
            </Pressable>)}
          </View>
          <Text style={r.popMeta}>Stil & Opaklık</Text>
          <View style={s.row}>
            {STROKE_STYLES.map(st=><Pressable key={st.id} onPress={()=>updateToolProps({penStyle:st.id})} style={[r.segBtn,toolProps.penStyle===st.id&&r.segBtnActive]}><Text style={r.segText}>{st.label}</Text></Pressable>)}
            {[0.5,0.8,1].map(o=><Pressable key={o} onPress={()=>updateToolProps({penOpacity:o})} style={[r.segBtn,toolProps.penOpacity===o&&r.segBtnActive]}><Text style={r.segText}>%{Math.round(o*100)}</Text></Pressable>)}
          </View>
          <View style={s.between}>
            <Text style={r.popMeta}>Parmakla çiz (kapalıysa yalnızca kalem)</Text>
            <Switch trackColor={{true:c.plum}} value={fingerDraw} onValueChange={v=>{setFingerDraw(v);command({type:'tool',tool:activeTool,fingerDraw:v});}}/>
          </View>
        </>}
        </ScrollView>
    </MovableInkPanel>}

    {/* VIEW, FIT, TWO-PAGE & ROTATE POPOVER */}
    {barVisible&&!sharing&&openDropdown==='view'&&<View style={[r.popoverPos,{top:insets.top+62,right:insets.right+12}]}>
      <LiquidGlass style={[r.popCard,{width:288}]}>
        <View style={s.between}>
          <Text style={r.popTitle}>Görünüm ve Sayfa</Text>
          <Pressable onPress={()=>setOpenDropdown(null)} style={r.popClose}><X size={14} color="#FAF5FF"/></Pressable>
        </View>
        <Text style={r.popMeta}>Düzen Modu</Text>
        <View style={r.gridWrap}>
          {[
            ['continuous','Sürekli',PanelLeft],
            ['single','Tek Sayfa',FileIcon],
            ['two-page','İki Sayfa',Columns2]
          ].map(([m,lbl,Ic])=><Pressable key={m} onPress={()=>{if(m==='two-page'&&viewMode!==m)applyView(m,'fit-page',1);else applyView(m);}}
            style={[r.shapeTile,viewMode===m&&r.shapeTileActive]}>
            <Ic size={15} color={viewMode===m?c.apricot:'#FAF5FF'}/><Text style={r.shapeLbl}>{lbl}</Text>
          </Pressable>)}
        </View>
        <Text style={r.popMeta}>Sığdırma & Gerçek Boyut</Text>
        <View style={r.gridWrap}>
          {[
            ['fit-width','Genişliğe'],
            ['fit-page','Sayfaya'],
            ['actual','Gerçek %100']
          ].map(([fm,lbl])=><Pressable key={fm} onPress={()=>applyView(viewMode,fm,1)} style={[r.shapeTile,fitMode===fm&&zoom===1&&r.shapeTileActive]}>
            <Text style={r.shapeLbl}>{lbl}</Text>
          </Pressable>)}
        </View>
        <Text style={r.popMeta}>Yakınlaştırma & Döndürme</Text>
        <View style={r.gridWrap}>
          <Pressable accessibilityRole="button" accessibilityLabel="Uzaklaştır" disabled={zoom<=0.5} onPress={()=>zoomBy(-0.25)} style={[r.shapeTile,zoom<=0.5&&r.disabled]}><ZoomOut size={15} color="#FAF5FF"/></Pressable>
          <Pressable onPress={()=>applyView(viewMode,fitMode,1)} style={r.shapeTile}><Text style={r.shapeLbl}>%{Math.round(zoom*100)}</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Yakınlaştır" disabled={zoom>=4} onPress={()=>zoomBy(0.25)} style={[r.shapeTile,zoom>=4&&r.disabled]}><ZoomIn size={15} color="#FAF5FF"/></Pressable>
          <Pressable onPress={()=>command({type:'rotate',page,delta:-90})} style={r.shapeTile}><RotateCcw size={15} color="#FAF5FF"/><Text style={r.shapeLbl}>Sola</Text></Pressable>
          <Pressable onPress={()=>command({type:'rotate',page,delta:90})} style={r.shapeTile}><RotateCw size={15} color="#FAF5FF"/><Text style={r.shapeLbl}>Sağa</Text></Pressable>
        </View>
        {!book.counts&&<View style={r.popRow}>
          <Text style={[r.popLabel,{flex:1}]}>Cihaz saatini göster</Text>
          <Switch accessibilityLabel="Cihaz saatini göster" value={showDeviceClock}
            onValueChange={value=>{saveSettings({readerDeviceClock:value});setShowDeviceClock(value);}}/>
        </View>}
      </LiquidGlass>
    </View>}

    {/* STUDY TIMER POPOVER */}
    {barVisible&&!sharing&&openDropdown==='timer'&&!!book.counts&&<View style={[r.popoverPos,{top:insets.top+62,right:insets.right+12}]}>
      <LiquidGlass style={[r.popCard,{width:296,maxHeight:Math.max(146,height-insets.top-insets.bottom-76)}]}>
        <View style={s.between}>
          <Text style={r.popTitle}>Çalışma Sayacı</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Sayacı ekrana sabitle" accessibilityState={{selected:timerPinned}}
            onPress={()=>{saveSettings({readerTimerPinned:!timerPinned});setTimerPinned(!timerPinned);}}
            style={[r.shapeTile,timerPinned&&r.shapeTileActive]}>
            <Pin size={14} color={timerPinned?c.apricot:'#FAF5FF'}/>
            <Text style={r.shapeLbl}>{timerPinned?'Mini sayaç açık':'Mini sayaç'}</Text>
          </Pressable>
        </View>
        <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled"
          style={{flexGrow:0,flexShrink:1}} contentContainerStyle={{gap:9}}>
          <View style={r.timerReadout}>
            <Text style={r.studyClock}>{clock}</Text>
            {!!alarmTarget&&<Text style={r.popMeta}>Alarma {formatClock(Math.max(0,alarmTarget-seconds))}</Text>}
            {paused&&!alarmTarget&&<Text style={r.popMeta}>Duraklatıldı</Text>}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Çalışma kapsamı"
            disabled={running||paused||book.subject==='+'} onPress={()=>setGeneral(!general)} style={r.scopeBtn}>
            <Text numberOfLines={1} style={r.scopeText}>{general?'Genel Çalışma':subjectLabel}</Text>
          </Pressable>
          <View style={r.popRow}>
            <Pressable accessibilityRole="button" onPress={()=>running?finishSegment('manual'):beginSession()}
              style={[r.studyCta,{flex:1},running?r.runningBtn:r.startBtn]}>
              {running?<Pause size={15} color="#291D35"/>:<Play size={15} color="#291D35" fill="#291D35"/>}
              <Text style={r.startBtnText}>{running?'Duraklat':paused?'Devam et':'Başlat'}</Text>
            </Pressable>
            {(running||paused)&&<Pressable accessibilityRole="button" onPress={endStudy} style={r.shapeTile}>
              <Square size={14} color="#FAF5FF"/><Text style={r.shapeLbl}>Bitir</Text>
            </Pressable>}
          </View>
          {pendingIdleMs>0&&!idleCredited&&pauseReason==='idle'&&<Pressable onPress={creditIdleStretch} style={r.scopeBtn}>
            <Text style={r.scopeText}>Son {idleMinLabel} dk’yı ekle</Text>
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityState={{expanded:timerDetails}} onPress={()=>setTimerDetails(value=>!value)}
            style={r.timerDetailsButton}>
            <Bell size={15} color={c.apricot}/><Text style={[r.shapeLbl,{flex:1}]}>Süre alarmı</Text>
            {alarmMinutes>0&&<Text style={r.popMeta}>{alarmMinutes} dk</Text>}
            <ChevronDown size={13} color="#D8C7E6"/>
          </Pressable>
          {timerDetails&&<View style={{gap:8}}>
            <View style={r.gridWrap}>
              {[5,15,25,45].map(minutes=><Pressable key={minutes} accessibilityRole="button" accessibilityState={{selected:nextAlarmMinutes===minutes}}
                onPress={()=>setAlarmDraft(String(minutes))} style={[r.segBtn,nextAlarmMinutes===minutes&&r.segBtnActive]}>
                <Text style={r.segText}>{minutes} dk</Text>
              </Pressable>)}
            </View>
            <View style={r.popRow}>
              <TextInput accessibilityLabel="Alarm süresi, dakika" keyboardType="number-pad" placeholder="Dakika" placeholderTextColor="#B5A3C4"
                value={alarmDraft} onChangeText={value=>setAlarmDraft(value.replace(/\D/g,''))} maxLength={3} style={r.hexInput}/>
              <Pressable accessibilityRole="button" disabled={!validAlarmMinutes} onPress={()=>changeStudyAlarm(nextAlarmMinutes)}
                style={[r.shapeTile,!validAlarmMinutes&&r.disabled]}><Text style={r.shapeLbl}>Ayarla</Text></Pressable>
            </View>
            <Text style={r.popMeta}>1–180 dakika. Yalnızca çalışırken azalır.</Text>
            <View style={r.popRow}>
              <Text style={[r.popLabel,{flex:1}]}>Süre dolunca duraklat</Text>
              <Switch accessibilityLabel="Süre dolunca duraklat" value={alarmAutoPause} trackColor={{true:c.plum}} onValueChange={value=>{
                saveSettings({readerAlarmAutoPause:value});
                alarmConfig.current.autoPause=value;
                setAlarmAutoPause(value);
              }}/>
            </View>
            {alarmMinutes>0&&<Pressable accessibilityRole="button" onPress={()=>changeStudyAlarm(0)} style={r.shapeTile}>
              <Text style={r.shapeLbl}>Alarmı kapat</Text>
            </Pressable>}
          </View>}
          <View style={r.popRow}>
            <Text style={[r.popLabel,{flex:1}]}>Cihaz saatini göster</Text>
            <Switch accessibilityLabel="Cihaz saatini göster" value={showDeviceClock}
              onValueChange={value=>{saveSettings({readerDeviceClock:value});setShowDeviceClock(value);}}/>
          </View>
        </ScrollView>
      </LiquidGlass>
    </View>}

    <View pointerEvents={sharing?'none':'box-none'} style={[r.bannerHost,{bottom:insets.bottom+60,left:insets.left+12,right:insets.right+12}]}>
      <DuriSpeech line={sharing||alarmReached?null:duriLineText}
        mood={duriEvent==='check'?'curious':duriEvent==='paused'&&!duriPause?.returned?'calm':'cheer'}
        subtitle={duriEvent==='check'?`${idlePrompt} sn içinde sayaç duraklar.`:
          duriEvent==='paused'?`Sayaç durakladı (${clock}).`:duriEvent==='auto'?'İlk dakikanı da saydım.':null}>
        {duriEvent==='check'?<Pressable onPress={confirmStillWorking} style={r.bannerCta}><Text style={r.bannerCtaText}>Devam ediyorum</Text></Pressable>:
          duriEvent==='paused'?<View style={r.gridWrap}>
            {pendingIdleMs>0&&!idleCredited&&<Pressable onPress={creditIdleStretch} style={r.bannerCta}><Text style={r.bannerCtaText}>+{idleMinLabel} dk ekle</Text></Pressable>}
            <Pressable onPress={()=>beginSession()} style={r.bannerGhost}><Text style={r.bannerGhostText}>Devam</Text></Pressable>
          </View>:duriEvent==='auto'?<Pressable onPress={undoAutoStart} style={r.bannerGhost}><Text style={r.bannerGhostText}>Geri al</Text></Pressable>:null}
      </DuriSpeech>
    </View>

    {/* Saved / study alarm and selection banners */}
    {!sharing&&(alarmReached||savedToast||sketchCandidate||textSel||selectedInfo.item)&&<View pointerEvents="box-none" style={[r.bannerHost,{bottom:insets.bottom+58,left:insets.left+12,right:insets.right+12}]}>
      {savedToast&&<LiquidGlass style={r.toastPill}><Check size={15} color={c.apricot}/><Text style={r.bannerTitle}>Tüm değişiklikler kaydedildi</Text></LiquidGlass>}

      {alarmReached&&<LiquidGlass style={r.smartBanner}>
        <Bell size={19} color={c.apricot}/>
        <View style={{flex:1}}><Text style={r.bannerTitle}>Alarm süresi doldu</Text>
          <Text style={r.bannerSub}>{pauseReason==='alarm'?'Sayaç duraklatıldı.':'Sayaç çalışmaya devam ediyor.'}</Text></View>
        {pauseReason==='alarm'&&<Pressable accessibilityRole="button" onPress={()=>beginSession()} style={r.bannerCta}><Text style={r.bannerCtaText}>Devam et</Text></Pressable>}
        <Pressable accessibilityRole="button" onPress={()=>setAlarmReached(false)} style={r.bannerGhost}><Text style={r.bannerGhostText}>Kapat</Text></Pressable>
      </LiquidGlass>}

      {sketchCandidate&&<LiquidGlass style={r.smartBanner}>
        <View style={{flex:1}}><Text style={r.bannerTitle}>Eskiz tanındı</Text><Text style={r.bannerSub}>İstersen düzgün geometrik şekle dönüştür.</Text></View>
        <View style={s.row}>
          <Pressable onPress={()=>{command({type:'acceptSketch',...sketchCandidate});setSketchCandidate(null);}} style={r.bannerCta}><Text style={r.bannerCtaText}>Dönüştür</Text></Pressable>
          <Pressable onPress={()=>setSketchCandidate(null)} style={r.bannerGhost}><Text style={r.bannerGhostText}>Doğal kalsın</Text></Pressable>
        </View>
      </LiquidGlass>}

      {textSel&&<LiquidGlass style={r.smartBanner}>
        <Text numberOfLines={1} style={[r.bannerTitle,{flex:1}]}>“{textSel.text}”</Text>
        <View style={s.row}>
          <Pressable onPress={()=>{command({type:'applyTextMarkup',kind:'highlighter',...textSel});setTextSel(null);}} style={r.bannerCta}><Text style={r.bannerCtaText}>Vurgula</Text></Pressable>
          <Pressable onPress={()=>{command({type:'applyTextMarkup',kind:'underline',...textSel});setTextSel(null);}} style={r.bannerGhost}><Text style={r.bannerGhostText}>Altını çiz</Text></Pressable>
          <Pressable onPress={()=>{command({type:'applyTextMarkup',kind:'strike',...textSel});setTextSel(null);}} style={r.bannerGhost}><Text style={r.bannerGhostText}>Üstünü çiz</Text></Pressable>
        </View>
      </LiquidGlass>}

      {selectedInfo.item&&<LiquidGlass style={r.smartBanner}>
        <Text style={[r.bannerTitle,{marginRight:6}]}>Seçili öğe</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
          {(selectedInfo.item.type==='textbox'||selectedInfo.item.type==='note')&&<Pressable onPress={()=>{
            if(selectedInfo.item.type==='textbox')setEditingText({page:selectedInfo.page,item:selectedInfo.item,isNew:false});
            else setEditingNote({page:selectedInfo.page,item:selectedInfo.item,isNew:false});
          }} style={r.bannerCta}><Text style={r.bannerCtaText}>Düzenle</Text></Pressable>}
          <Pressable onPress={()=>{command({type:'copySelected'});setHasClipboard(true);}} style={r.bannerGhost}><Copy size={13} color="#FAF5FF"/><Text style={r.bannerGhostText}>Kopyala</Text></Pressable>
          <Pressable onPress={()=>command({type:'duplicateSelected'})} style={r.bannerGhost}><Text style={r.bannerGhostText}>Çoğalt</Text></Pressable>
          {hasClipboard&&<Pressable onPress={()=>command({type:'pasteClipboard'})} style={r.bannerGhost}><Clipboard size={13} color="#FAF5FF"/><Text style={r.bannerGhostText}>Yapıştır</Text></Pressable>}
          {(selectedInfo.item.stroke||selectedInfo.item.color)&&<Pressable onPress={()=>setOpenDropdown(d=>d==='selProps'?null:'selProps')} style={r.bannerGhost}><Text style={r.bannerGhostText}>Özellikler</Text></Pressable>}
          <Pressable onPress={()=>command({type:'deleteSelected'})} style={[r.bannerGhost,{backgroundColor:'rgba(220,38,38,0.45)'}]}><Trash2 size={13} color="#FAF5FF"/><Text style={r.bannerGhostText}>Sil</Text></Pressable>
        </ScrollView>
      </LiquidGlass>}
    </View>}

    {/* SELECTED OBJECT PROPERTIES POPOVER */}
    {!sharing&&openDropdown==='selProps'&&selectedInfo.item&&<View style={[r.popoverPos,{bottom:insets.bottom+116,right:insets.right+12}]}>
      <LiquidGlass style={[r.popCard,{width:288}]}>
        <View style={s.between}>
          <Text style={r.popTitle}>Öğe Özellikleri</Text>
          <Pressable onPress={()=>setOpenDropdown(null)} style={r.popClose}><X size={14} color="#FAF5FF"/></Pressable>
        </View>
        {(selectedInfo.item.stroke!==undefined||selectedInfo.item.color!==undefined)&&<>
          <Text style={r.popMeta}>Kenarlık / Renk</Text>
          <View style={s.row}>
            {SHAPE_COLORS.filter(x=>x.hex!=='transparent').map(sw=>{
              const cur=selectedInfo.item.stroke??selectedInfo.item.color;
              return <Pressable key={sw.hex} onPress={()=>{
                const next=selectedInfo.item.stroke!==undefined?{...selectedInfo.item,stroke:sw.hex}:{...selectedInfo.item,color:sw.hex};
                command({type:'upsertItem',page:selectedInfo.page,item:next});
              }} style={[r.swatchOuter,cur===sw.hex&&r.swatchActive]}>
                <View style={[r.swatchDot,{backgroundColor:sw.hex}]}/>
              </Pressable>;
            })}
          </View>
        </>}
        {(selectedInfo.item.type==='rect'||selectedInfo.item.type==='circle'||selectedInfo.item.type==='freeform')&&<>
          <Text style={r.popMeta}>Dolgu</Text>
          <View style={s.row}>
            {SHAPE_COLORS.map(sw=><Pressable key={sw.hex} onPress={()=>command({type:'upsertItem',page:selectedInfo.page,item:{...selectedInfo.item,fill:sw.hex}})} style={[r.swatchOuter,selectedInfo.item.fill===sw.hex&&r.swatchActive]}>
              <View style={[r.swatchDot,{backgroundColor:sw.hex==='transparent'?'#FFFFFF':sw.hex,borderStyle:sw.hex==='transparent'?'dashed':'solid'}]}/>
            </Pressable>)}
          </View>
        </>}
        <Text style={r.popMeta}>Kalınlık & Şeffaflık</Text>
        <View style={s.row}>
          {[1.5,2.5,4.5,8].map(w=><Pressable key={w} onPress={()=>command({type:'upsertItem',page:selectedInfo.page,item:{...selectedInfo.item,thickness:w}})} style={[r.segBtn,selectedInfo.item.thickness===w&&r.segBtnActive]}>
            <Text style={r.segText}>{w}px</Text>
          </Pressable>)}
          {[0.35,0.65,1].map(o=><Pressable key={o} onPress={()=>command({type:'upsertItem',page:selectedInfo.page,item:{...selectedInfo.item,opacity:o}})} style={[r.segBtn,Math.abs((selectedInfo.item.opacity??1)-o)<0.05&&r.segBtnActive]}>
            <Text style={r.segText}>%{Math.round(o*100)}</Text>
          </Pressable>)}
        </View>
      </LiquidGlass>
    </View>}

    {/* BOTTOM PAGE STEPPER */}
    <Animated.View pointerEvents={barVisible&&!sharing?'box-none':'none'} style={[r.bottom,{bottom:insets.bottom+10,left:insets.left+10,right:insets.right+10,opacity:chromeAnim,transform:[{translateY:chromeAnim.interpolate({inputRange:[0,1],outputRange:[20,0]})}]}]}>
      {page>0&&<View style={r.bottomControls}>
      <View {...pagerResponder.panHandlers}>
      <LiquidGlass style={r.bottomPagePill}>
        {toolBtn(ChevronLeft,pageStep===2?'Önceki iki sayfa':'Önceki sayfa',false,()=>flipPage(-1),{disabled:firstPage<=1})}
        <Pressable accessibilityRole="button" accessibilityLabel="Hızlı sayfaya git" onPress={()=>{setJumpDraft(String(page));setOpenDropdown(v=>v==='jump'?null:'jump');}} style={r.counterPill}>
          <Text style={r.counter}>{pageCountLabel}</Text>
        </Pressable>
        {toolBtn(ChevronRight,pageStep===2?'Sonraki iki sayfa':'Sonraki sayfa',false,()=>flipPage(1),{disabled:lastPage>=total})}
      </LiquidGlass>
      </View>
      <LiquidGlass style={r.bottomPagePill}>
        {toolBtn(ZoomOut,'Uzaklaştır',false,()=>zoomBy(-0.25),{disabled:zoom<=0.5})}
        {toolBtn(ZoomIn,'Yakınlaştır',false,()=>zoomBy(0.25),{disabled:zoom>=4})}
      </LiquidGlass>
      </View>}
    </Animated.View>

    {barVisible&&!sharing&&openDropdown==='jump'&&<View style={[r.popoverPos,{bottom:Math.max(insets.bottom,keyboardInset)+60,alignSelf:'center'}]}>
      <LiquidGlass style={[r.popCard,{width:220}]}>
        <Text style={r.popTitle}>Hızlı sayfaya git</Text>
        <View style={r.popRow}>
          <TextInput accessibilityLabel="Sayfa numarası" style={r.hexInput} keyboardType="number-pad"
            value={jumpDraft} onChangeText={value=>setJumpDraft(value.replace(/\D/g,''))}
            maxLength={String(total).length} autoFocus selectTextOnFocus onSubmitEditing={jumpToPage}/>
          <Button title="Git" onPress={jumpToPage} disabled={Number(jumpDraft)<1||Number(jumpDraft)>total}/>
        </View>
        <Text style={r.popMeta}>1–{total}</Text>
      </LiquidGlass>
    </View>}

    {/* SIDEBAR DRAWER */}
    {sidebarOpen&&<SidebarDrawer
      tab={sidebarTab} setTab={setSidebarTab} onClose={()=>setSidebarOpen(false)}
      page={page} total={total} thumbs={thumbs} pageNumbers={pageNumbers}
      onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig}
      onGoPage={p=>{command({type:'page',page:p});}}
      docInfo={docInfo} onGoDest={dest=>command({type:'goDest',dest})}
      searchQuery={searchQuery} setSearchQuery={setSearchQuery}
      onSearch={()=>command({type:'search',query:searchQuery})}
      searchResults={searchResults}
      onPickSearchPage={p=>command({type:'focusSearchPage',page:p})}
      annotationCount={countAnnotations(annotationsRef.current)}
      bookName={book.name} insets={insets}
    />}

    {/* TEXT BOX, NOTE, SIGNATURE MODALS */}
    {editingText&&<TextBoxModal
      draftItem={editingText.item}
      onCancel={()=>setEditingText(null)}
      onDelete={editingText.isNew?undefined:()=>{command({type:'deleteSelected'});setEditingText(null);}}
      onSave={item=>{command({type:'upsertItem',page:editingText.page,item});setEditingText(null);selectTool('select');}}
    />}

    {editingNote&&<NoteModal
      draftItem={editingNote.item}
      onCancel={()=>setEditingNote(null)}
      onDelete={editingNote.isNew?undefined:()=>{command({type:'deleteSelected'});setEditingNote(null);}}
      onSave={item=>{command({type:'upsertItem',page:editingNote.page,item});setEditingNote(null);selectTool('select');}}
    />}

    {sigOpen&&<SignatureModal
      signatures={signatures}
      onClose={()=>setSigOpen(false)}
      onSaveNew={(strokes,aspect)=>{
        saveSignature(strokes);
        setSignatures(listSignatures());
        command({type:'insertSignature',strokes,aspect,color:'#1f1b24'});
        setSigOpen(false);
      }}
      onInsert={(strokes,aspect)=>{
        command({type:'insertSignature',strokes,aspect,color:'#1f1b24'});
        setSigOpen(false);
      }}
      onDelete={id=>{deleteSignature(id);setSignatures(listSignatures());}}
    />}

    {/* SHARE MODAL */}
    {sharing&&<Animated.View style={[r.shareBackdrop,{opacity:shareAnim}]} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={()=>{if(!busy)setSharing(false);}} accessibilityElementsHidden/>
      <ScrollView contentContainerStyle={[r.shareScroll,{paddingTop:insets.top+14,paddingBottom:insets.bottom+14,paddingLeft:insets.left+12,paddingRight:insets.right+12}]}>
        <Animated.View style={[r.sharePanel,{transform:[{translateY:shareAnim.interpolate({inputRange:[0,1],outputRange:[22,0]})},{scale:shareAnim.interpolate({inputRange:[0,1],outputRange:[0.94,1]})}]}]}>
          <SurfaceWash from="#F3EEFA" to="#FAF7F2" strength={.64} fade={.24}/>
          <View style={s.between}><Text accessibilityRole="header" style={s.title}>Kitabı paylaş</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Okuyucuya dön" disabled={busy} onPress={()=>setSharing(false)} style={({pressed})=>[r.close,pressed&&s.pressed]}>
              <X size={21} color={c.plum}/>
            </Pressable>
          </View>
          <View style={[s.book,r.shareBook]}><Cover seed={book.name.length}/><View style={r.bookInfo}><Text style={s.bookTitle}>{book.name}</Text><Text style={s.meta}>{subjectLabel}</Text></View></View>
          <View style={r.versions}><Text style={s.field}>Paylaşılacak sürüm</Text>
            <View style={s.row}>{[true,false].map(v=><Button key={String(v)} selected={marked===v} icon={v?PenLine:FileIcon} title={v?'Çizimlerimle':'Temiz Kopya'} disabled={busy} onPress={()=>{setMarked(v);setLink('');}}/>)}</View>
          </View>
          {!!link&&<View style={r.qrCard}><View style={r.qrCode}><QRCode value={link} size={160} quietZone={12}/></View><Text style={[s.meta,r.center]}>Aynı Wi-Fi ağındaki arkadaşın Expo Go ile açabilir.</Text></View>}
          <View style={r.shareActions}>
            <Button title={busy?'Hazırlanıyor…':'QR ile paylaş'} icon={QrCode} primary disabled={busy||!page} onPress={()=>share(true)}/>
            <Button title="PDF olarak gönder" icon={Share2} disabled={busy||!page} onPress={()=>share(false)}/>
          </View>
          <View style={r.roadmapPill}>
            <Bluetooth size={15} color={c.plum}/>
            <Text style={r.roadmapText}>Bluetooth ile doğrudan eşleşme mobil yol haritasında planlandı.</Text>
          </View>
        </Animated.View>
      </ScrollView>
    </Animated.View>}
  </View>;
}

const r=StyleSheet.create({
  screen:{flex:1,backgroundColor:'#191520'},
  topWrap:{position:'absolute',gap:6,zIndex:20},
  topBar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  leftCluster:{flex:1,minWidth:110,flexDirection:'row',alignItems:'center',borderRadius:24,padding:3,gap:2},
  rightCluster:{flexDirection:'row',alignItems:'center',flexShrink:0,borderRadius:24,padding:3,gap:2},
  titleWrap:{flex:1,paddingRight:8,minWidth:0},
  name:{color:'#FAF5FF',fontSize:13,fontWeight:'700'},
  subName:{color:'#D8C7E6',fontSize:11,fontWeight:'600',fontVariant:['tabular-nums']},
  inkTray:{alignSelf:'center',flexDirection:'row',alignItems:'center',gap:2,borderRadius:18,padding:4,
    backgroundColor:'#241D30',borderWidth:1,borderColor:'#52445D',boxShadow:'0 6px 20px #0D081B52'},
  inkTrayTools:{flexDirection:'row',alignItems:'center',gap:2},
  widgetGrip:{width:22,minHeight:38,alignItems:'center',justifyContent:'center'},
  inkButton:{width:38,height:40,borderRadius:13,alignItems:'center',justifyContent:'center',gap:3},
  inkButtonActive:{backgroundColor:'#493958'},
  inkIndicator:{width:14,height:2,borderRadius:1},
  paletteButton:{height:38,minWidth:42,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3,borderRadius:12},
  paletteChip:{width:22,height:22,borderRadius:11,borderWidth:1.5,borderColor:'#E7D8EF'},
  colorGrid:{flexDirection:'row',flexWrap:'wrap',gap:3},
  hexInput:{minWidth:0,flex:1,minHeight:42,paddingHorizontal:10,borderWidth:1,borderColor:'#766485',borderRadius:12,color:'#FAF5FF',fontVariant:['tabular-nums']},
  bottomControls:{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:8},
  vDiv:{width:1,height:22,backgroundColor:'rgba(255,255,255,0.2)',marginHorizontal:3},
  toolBtn:{minWidth:36,height:36,paddingHorizontal:6,borderRadius:18,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:2,position:'relative'},
  toolBtnActive:{backgroundColor:'rgba(107,33,168,0.85)'},
  accentBtn:{backgroundColor:c.apricot},
  pressed:{opacity:0.8,transform:[{scale:0.95}]},
  disabled:{opacity:0.38},
  dot:{position:'absolute',top:6,right:6,width:7,height:7,borderRadius:3.5,backgroundColor:c.apricot},
  popoverPos:{position:'absolute',zIndex:35,maxWidth:'92%'},
  movableInkPanel:{position:'absolute',left:0,top:0,zIndex:38},
  panelHeading:{flexDirection:'row',alignItems:'center',gap:5},
  gripArea:{flex:1,minWidth:0,minHeight:40,flexDirection:'row',alignItems:'center',gap:8},
  popCard:{borderRadius:22,padding:13,gap:9,minWidth:210},
  popTitle:{color:'#FAF5FF',fontSize:13,fontWeight:'800'},
  popMeta:{color:'#D8C7E6',fontSize:11,fontWeight:'700'},
  popClose:{width:28,height:28,borderRadius:14,backgroundColor:'rgba(255,255,255,0.12)',alignItems:'center',justifyContent:'center'},
  popRow:{flexDirection:'row',alignItems:'center',gap:8},
  popLabel:{color:'#FAF5FF',fontSize:13,fontWeight:'600'},
  gridWrap:{flexDirection:'row',flexWrap:'wrap',gap:6},
  shapeTile:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:10,paddingVertical:8,borderRadius:12,backgroundColor:'rgba(255,255,255,0.09)',borderWidth:1,borderColor:'rgba(255,255,255,0.14)'},
  shapeTileActive:{backgroundColor:'rgba(107,33,168,0.85)',borderColor:c.apricot},
  shapeLbl:{color:'#FAF5FF',fontSize:12,fontWeight:'700'},
  segBtn:{paddingHorizontal:10,paddingVertical:6,borderRadius:11,backgroundColor:'rgba(255,255,255,0.10)',borderWidth:1,borderColor:'rgba(255,255,255,0.14)'},
  segBtnActive:{backgroundColor:'rgba(107,33,168,0.85)',borderColor:c.apricot},
  segText:{color:'#FAF5FF',fontSize:11,fontWeight:'700'},
  swatchOuter:{width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:'transparent'},
  swatchActive:{borderColor:'#FAF5FF',backgroundColor:'rgba(255,255,255,0.16)'},
  swatchDot:{width:22,height:22,borderRadius:11,borderWidth:1,borderColor:'rgba(255,255,255,0.45)'},
  studyClock:{color:c.apricot,fontSize:18,fontWeight:'800',fontVariant:['tabular-nums']},
  timerReadout:{alignItems:'center',justifyContent:'center',gap:3,padding:10,borderRadius:13,backgroundColor:'rgba(255,255,255,0.07)'},
  timerDetailsButton:{minHeight:42,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,borderRadius:12,backgroundColor:'rgba(255,255,255,0.09)'},
  scopeBtn:{minHeight:38,borderRadius:12,paddingHorizontal:12,justifyContent:'center',backgroundColor:'rgba(255,255,255,0.10)',borderWidth:1,borderColor:'rgba(255,255,255,0.16)'},
  scopeText:{color:'#FAF5FF',fontSize:12,fontWeight:'600',textAlign:'center'},
  studyCta:{minHeight:40,borderRadius:14,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,paddingHorizontal:14},
  startBtn:{backgroundColor:c.apricot},runningBtn:{backgroundColor:'#F6EBFF'},
  startBtnText:{color:'#291D35',fontSize:13,fontWeight:'700'},
  liveDot:{width:8,height:8,borderRadius:4,backgroundColor:c.apricot},
  floatingBadge:{position:'absolute',zIndex:15},
  pillGlass:{paddingHorizontal:12,paddingVertical:7,borderRadius:18},
  floatingBadgeText:{color:'#FAF5FF',fontSize:12,fontWeight:'700',fontVariant:['tabular-nums']},
  ambientTimer:{flexDirection:'row',alignItems:'center',gap:2,paddingHorizontal:4,borderRadius:20},
  ambientTimeButton:{flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:8,minHeight:38},
  ambientTimerText:{color:'#FAF5FF',fontSize:13,fontWeight:'700',fontVariant:['tabular-nums']},
  bannerHost:{position:'absolute',alignItems:'center',gap:8,zIndex:25},
  toastPill:{flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:14,paddingVertical:9,borderRadius:18},
  smartBanner:{width:'100%',maxWidth:620,flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8,padding:11,borderRadius:20},
  bannerTitle:{color:'#FAF5FF',fontSize:13,fontWeight:'800'},
  bannerSub:{color:'#DFD0ED',fontSize:12},
  bannerCta:{paddingHorizontal:12,paddingVertical:8,borderRadius:12,backgroundColor:c.apricot},
  bannerCtaText:{color:'#291D35',fontSize:12,fontWeight:'800'},
  bannerGhost:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:10,paddingVertical:8,borderRadius:12,backgroundColor:'rgba(255,255,255,0.14)',borderWidth:1,borderColor:'rgba(255,255,255,0.22)'},
  bannerGhostText:{color:'#FAF5FF',fontSize:12,fontWeight:'700'},
  bottom:{position:'absolute',alignItems:'center',zIndex:15},
  bottomPagePill:{flexDirection:'row',alignItems:'center',borderRadius:24,padding:3,gap:2},
  counterPill:{minHeight:34,justifyContent:'center',paddingHorizontal:8,borderRadius:17},
  counter:{color:'#FAF5FF',fontSize:13,fontWeight:'700',fontVariant:['tabular-nums']},
  label:{color:'#FFF6FF',fontSize:17,fontWeight:'700'},
  detail:{color:'#E2D6EA',textAlign:'center'},
  feedback:{...StyleSheet.absoluteFill,backgroundColor:'#191520',alignItems:'center',justifyContent:'center',padding:24,gap:14},
  shareBackdrop:{...StyleSheet.absoluteFill,backgroundColor:'#1A1125B8',zIndex:50},
  shareScroll:{flexGrow:1,justifyContent:'center'},
  sharePanel:{alignSelf:'center',width:'100%',maxWidth:520,overflow:'hidden',padding:16,gap:14,borderRadius:29,borderWidth:1.5,borderBottomWidth:4,borderColor:'#FFFFFFCC',borderBottomColor:'#D2C2E6',backgroundColor:'#FAF7F2F6'},
  close:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:c.paper,borderWidth:1.5,borderBottomWidth:3,borderColor:c.edge},
  shareBook:{backgroundColor:'#FFFDF9'},bookInfo:{flex:1,gap:4},
  versions:{gap:9,padding:12,borderRadius:18,borderWidth:1.5,borderBottomWidth:4,borderColor:c.line,borderBottomColor:c.edge,backgroundColor:c.lavender},
  qrCard:{gap:10,alignItems:'center',padding:12,borderRadius:19,borderWidth:1.5,borderBottomWidth:4,borderColor:c.line,borderBottomColor:c.edge,backgroundColor:c.lavender},
  qrCode:{borderRadius:13,overflow:'hidden',backgroundColor:'#FFF'},
  center:{textAlign:'center'},
  shareActions:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8},
  roadmapPill:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,paddingVertical:9,borderRadius:14,backgroundColor:c.lavender,borderWidth:1,borderColor:c.line},
  roadmapText:{flex:1,color:c.plum,fontSize:12,fontWeight:'600'}
});
