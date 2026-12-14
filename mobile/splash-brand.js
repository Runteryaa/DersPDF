import { Asset } from 'expo-asset';

export const SPLASH_BACKGROUND='#6B21A8';
export const SPLASH_LOGO_BOOK_WIDTH=560/768;
export const SPLASH_LOGO_BOOK_CENTER=271/768;

const logoModule=require('../assets/splash-lockup.png');
let download;

export function preloadSplashLogo(){
  if(!download){
    download=Asset.fromModule(logoModule).downloadAsync()
      .then(asset=>asset.localUri?{uri:asset.localUri}:logoModule)
      .catch(()=>{
        download=null;
        return logoModule;
      });
  }
  return download;
}
