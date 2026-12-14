import { registerRootComponent } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import { preloadSplashLogo } from './mobile/splash-brand';

SplashScreen.preventAutoHideAsync().catch(()=>{});
preloadSplashLogo();
registerRootComponent(require('./mobile/App').default);
