import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ligaestrela.manager',
  appName: 'Liga Estrela',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#060a12',
    allowMixedContent: false,
  },
};

export default config;
