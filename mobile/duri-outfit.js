import { useSyncExternalStore } from 'react';
import { duriItems } from './store';
import { itemById } from './duri-items';

// Duri'nin üzerindekiler uygulama genelinde tek yerden okunur: her Duri (balon, tur, yükleme) aynı kıyafeti giyer.
let plusActive=false;
let state=null;
const subs=new Set();

function read(){
  const out={};
  try{
    for(const row of duriItems()){
      if(!row.equipped)continue;
      const item=itemById(row.id);
      if(!item||(item.plus&&!plusActive))continue;
      out[row.slot]=row.id;
    }
  }catch{}
  return out;
}

export const getOutfit=()=>{if(!state)state=read();return state;};
export function refreshOutfit(){state=read();subs.forEach(fn=>fn());}
export function setOutfitPlus(active){
  if(plusActive===!!active)return;
  plusActive=!!active;
  refreshOutfit();
}
export const useOutfit=()=>useSyncExternalStore(cb=>{subs.add(cb);return ()=>subs.delete(cb);},getOutfit,getOutfit);
