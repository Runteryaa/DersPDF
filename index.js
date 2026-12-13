import { registerRootComponent } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import App from './mobile/App';
SplashScreen.preventAutoHideAsync().catch(()=>{});
registerRootComponent(App);
