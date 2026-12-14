import { useCallback,useEffect,useRef,useState } from 'react';
import { AppState } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ENTITLEMENT, adsAvailable, clearRewardSession, playRewardedAd, purchaseAvailable, purchaseStore,
  readRewardSession, rewardRequest, rewardsAvailable, saveRewardSession } from './plus-services';

const REWARD_CACHE='derspdf.plus.earned';
const messageOf=error=>error?.message||'İşlem tamamlanamadı. Biraz sonra tekrar dene.';
const confirmationDelay=()=>new Promise(resolve=>setTimeout(resolve,1700));

export function usePlus(){
  const [storePlus,setStorePlus]=useState(false);
  const [rewardPlus,setRewardPlus]=useState(false);
  const [preview,setPreview]=useState(false);
  const [offer,setOffer]=useState(null);
  const [account,setAccount]=useState(null);
  const [busy,setBusy]=useState(null);
  const [message,setMessage]=useState('');
  const storeRef=useRef(null);
  const sessionRef=useRef(null);
  const action=useRef(null);
  const refresh=useRef(null);

  const updatePurchase=useCallback(info=>setStorePlus(!!info?.entitlements?.active?.[ENTITLEMENT]),[]);

  const refreshAccount=useCallback(()=>{
    if(refresh.current)return refresh.current;
    const initial=sessionRef.current;
    if(!initial)return Promise.resolve(null);

    refresh.current=(async()=>{
      let auth=initial;
      let status;
      try{
        status=await rewardRequest('/me',{accessToken:auth.accessToken});
      }catch(error){
        if(error.status!==401)throw error;
        try{
          auth=await rewardRequest('/auth/refresh',{body:{refreshToken:auth.refreshToken}});
        }catch(refreshError){
          if(refreshError.status===401&&sessionRef.current===initial){
            sessionRef.current=null;
            setAccount(null);
            setRewardPlus(false);
            await Promise.all([clearRewardSession(),SecureStore.deleteItemAsync(REWARD_CACHE)]);
          }
          throw refreshError;
        }
        if(sessionRef.current!==initial)return null;
        await saveRewardSession(auth);
        sessionRef.current=auth;
        status=await rewardRequest('/me',{accessToken:auth.accessToken});
      }
      if(sessionRef.current!==auth)return null;
      await SecureStore.setItemAsync(REWARD_CACHE,status.plus?'yes':'no');
      if(sessionRef.current!==auth)return null;
      setAccount(status);
      setRewardPlus(status.plus===true);
      return status;
    })().finally(()=>{refresh.current=null;});
    return refresh.current;
  },[]);

  useEffect(()=>{
    let active=true, sdk;
    purchaseStore().then(async value=>{
      if(!active||!value)return;
      sdk=value;
      storeRef.current=value;
      sdk.addCustomerInfoUpdateListener(updatePurchase);
      const [info,offers]=await Promise.allSettled([sdk.getCustomerInfo(),sdk.getOfferings()]);
      if(!active)return;
      if(info.status==='fulfilled')updatePurchase(info.value);
      if(offers.status==='fulfilled')setOffer(offers.value.current?.lifetime||null);
    }).catch(()=>{});
    if(rewardsAvailable){
      Promise.all([readRewardSession(),SecureStore.getItemAsync(REWARD_CACHE)]).then(([session,cached])=>{
        if(!active||!session||sessionRef.current)return;
        sessionRef.current=session;
        setRewardPlus(cached==='yes');
        return refreshAccount();
      }).catch(()=>{});
    }
    const app=AppState.addEventListener('change',state=>{
      if(state!=='active')return;
      storeRef.current?.getCustomerInfo().then(info=>{if(active)updatePurchase(info);}).catch(()=>{});
      refreshAccount().catch(()=>{});
    });
    return ()=>{
      active=false;
      sdk?.removeCustomerInfoUpdateListener(updatePurchase);
      app.remove();
    };
  },[refreshAccount,updatePurchase]);

  async function run(name,work){
    if(action.current)return false;
    action.current=name;
    setBusy(name);
    setMessage('');
    try{
      await work();
      return true;
    }catch(error){
      if(!error?.userCancelled)setMessage(messageOf(error));
      return false;
    }finally{
      action.current=null;
      setBusy(null);
    }
  }

  return {
    active:storePlus||rewardPlus||preview,preview,offer,account,busy,message,
    purchaseAvailable,rewardsAvailable,adsAvailable,
    togglePreview:()=>{if(__DEV__)setPreview(value=>!value);},
    clearMessage:()=>setMessage(''),
    purchase:()=>run('purchase',async()=>{
      if(!storeRef.current||!offer)throw Error('Satın alma seçeneği şu anda hazır değil.');
      const {customerInfo}=await storeRef.current.purchasePackage(offer);
      updatePurchase(customerInfo);
      if(!customerInfo.entitlements.active[ENTITLEMENT])setMessage('Mağaza onayı bekleniyor.');
    }),
    restore:()=>run('restore',async()=>{
      if(!storeRef.current)throw Error('Mağazaya ulaşılamadı.');
      const info=await storeRef.current.restorePurchases();
      updatePurchase(info);
      if(!info.entitlements.active[ENTITLEMENT])setMessage('Bu mağaza hesabında bir Plus satın alımı bulunamadı.');
    }),
    sendCode:email=>run('sendCode',async()=>{
      await rewardRequest('/auth/send',{body:{email}});
      setMessage('Doğrulama kodunu e-posta kutunda görebilirsin.');
    }),
    signIn:(email,code)=>run('signIn',async()=>{
      const session=await rewardRequest('/auth/verify',{body:{email,code}});
      if(refresh.current)await refresh.current.catch(()=>{});
      await saveRewardSession(session);
      sessionRef.current=session;
      await refreshAccount();
    }),
    signOut:()=>run('signOut',async()=>{
      if(refresh.current)await refresh.current.catch(()=>{});
      sessionRef.current=null;
      setAccount(null);
      setRewardPlus(false);
      await Promise.all([clearRewardSession(),SecureStore.deleteItemAsync(REWARD_CACHE)]);
    }),
    acceptInvite:code=>run('invite',async()=>{
      await refreshAccount();
      await rewardRequest('/invites/accept',{body:{code},accessToken:sessionRef.current?.accessToken});
      await refreshAccount();
      setMessage('Davet kabul edildi.');
    }),
    refreshRewards:()=>run('refresh',refreshAccount),
    watchAd:()=>run('video',async()=>{
      const before=await refreshAccount();
      if(!before||before.plus)return;
      const {ticket,userId}=await rewardRequest('/reward/ticket',{body:{},accessToken:sessionRef.current?.accessToken});
      if(!await playRewardedAd(ticket,userId)){
        setMessage('Video tamamlanmadı.');
        return;
      }
      setMessage('Ödül doğrulanıyor…');
      for(let attempt=0;attempt<4;attempt++){
        const status=await refreshAccount();
        if(status?.ads>before.ads){setMessage('Ödüllü video sayacına eklendi.');return;}
        if(attempt<3)await confirmationDelay();
      }
      setMessage('Doğrulama sürüyor. İlerlemeni Yenile ile kontrol edebilirsin.');
    }),
  };
}
