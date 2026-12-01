import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.lifequest.mobile',
  appName: 'LifeQuest',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    backgroundColor: '#FCF8F2',
    allowMixedContent: true,
    webContentsDebuggingEnabled: true
  }
}

export default config
