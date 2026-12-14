module.exports = ({config})=>({
  ...config,
  extra:{
    ...config.extra,
    derspdfAds:{
      android:!!process.env.DERSPDF_ADMOB_ANDROID_APP_ID,
      ios:!!process.env.DERSPDF_ADMOB_IOS_APP_ID,
    },
  },
  plugins:[
    ...(config.plugins||[]),
    ['react-native-google-mobile-ads',{
      androidAppId:process.env.DERSPDF_ADMOB_ANDROID_APP_ID||'ca-app-pub-3940256099942544~3347511713',
      iosAppId:process.env.DERSPDF_ADMOB_IOS_APP_ID||'ca-app-pub-3940256099942544~1458002511',
      delayAppMeasurementInit:true,
    }],
  ],
});
