export const isThemeColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);

export function nextHomeTheme(mode,activeId,profiles){
  const index=profiles.findIndex(profile=>profile.id===activeId);
  if(index<0&&mode==='light')return {mode:'dark',id:null};
  const profile=profiles[index+1];
  if(!profile)return {mode:'light',id:null};
  const color=[profile.colors?.accent,profile.colors?.background].find(isThemeColor);
  return {mode,id:profile.id,name:profile.name,color};
}

export function readThemeLibrary(settings){
  const saved=settings?.plusThemeLibrary;
  const mode=settings?.theme==='dark'?'dark':'light';
  if(Array.isArray(saved?.profiles)){
    const activeId=saved.activeId===undefined?saved.active?.[mode]:saved.activeId;
    return {profiles:saved.profiles,activeId:saved.profiles.some(profile=>profile.id===activeId)?activeId:null};
  }
  const profiles=['light','dark'].flatMap(mode=>{
    const colors=settings?.customThemes?.[mode];
    if(!isThemeColor(colors?.accent)&&!isThemeColor(colors?.background))return [];
    return [{id:'previous-'+mode,colors,name:mode==='dark'?'Koyu temam':'Açık temam'}];
  });
  return {profiles,activeId:profiles.find(profile=>profile.id==='previous-'+mode)?.id??null};
}

function rgb(hex){
  return [1,3,5].map(offset=>parseInt(hex.slice(offset,offset+2),16));
}

function mix(first,second,ratio){
  const from=rgb(first),to=rgb(second);
  return '#'+from.map((value,index)=>Math.round(value+(to[index]-value)*ratio).toString(16).padStart(2,'0')).join('');
}

function luminance(hex){
  const [r,g,b]=rgb(hex).map(value=>{
    const channel=value/255;
    return channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4;
  });
  return 0.2126*r+0.7152*g+0.0722*b;
}

function contrast(first,second){
  const a=luminance(first),b=luminance(second);
  return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
}

function readable(color,against,toward,min=4.5){
  for(let ratio=0;ratio<1;ratio+=0.05){
    const candidate=mix(color,toward,ratio);
    if(contrast(candidate,against)>=min)return candidate;
  }
  return toward;
}

export function applyPlusColors(base,selection){
  const accent=isThemeColor(selection?.accent)?selection.accent:null;
  const background=isThemeColor(selection?.background)?selection.background:null;
  if(!accent&&!background)return base;
  const canvas=background?readable(background,base.muted,base.dark?'#000000':'#FFFFFF'):base.canvas;
  const paper=mix(base.paper,canvas,background?0.3:0);
  const buttonFill=accent?readable(accent,'#FFFFFF','#000000'):base.plumBright;
  const tintSource=accent||base.plumBright;
  const lavender=mix(paper,tintSource,base.dark?0.16:0.085);
  const violet=mix(paper,tintSource,base.dark?0.32:0.16);
  const plum=readable(accent||base.plum,violet,base.dark?'#FFFFFF':'#000000');
  return {
    ...base,canvas,paper,plum,lavender,violet,
    paperAlt:mix(paper,tintSource,base.dark?0.11:0.06),
    inputBg:mix(base.inputBg,canvas,background?0.3:0),
    lavenderDeep:mix(paper,tintSource,0.20),
    plumBright:buttonFill,
    plumEdge:mix(buttonFill,'#000000',0.28),
    selectedInk:readable(plum,violet,base.dark?'#FFFFFF':'#000000'),
    line:mix(paper,tintSource,base.dark?0.34:0.18),
    edge:mix(paper,tintSource,base.dark?0.45:0.29),
    btnLip:mix(paper,tintSource,base.dark?0.53:0.41),
    bubbleBorder:mix(lavender,plum,0.25),
    bubbleLip:mix(lavender,plum,0.40),
    badgeTrack:mix(paper,tintSource,0.22),
    ambientGlowA:mix(canvas,tintSource,base.dark?0.26:0.11),
    ambientGlowB:mix(canvas,base.apricot,base.dark?0.17:0.16),
    ambientGlowC:mix(canvas,tintSource,base.dark?0.18:0.09),
    heroBg:buttonFill,
    heroBorder:buttonFill,
    heroLip:mix(buttonFill,'#000000',0.28),
    heroFrom:mix(buttonFill,'#000000',0.35),
    heroMid:buttonFill,
    heroTo:buttonFill,
  };
}
