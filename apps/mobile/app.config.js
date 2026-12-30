// Two apps from one folder. app.json is the game, and is used as it is. With APP_VARIANT=light this makes the light app: the same
// buses and trips without the game, installed beside it. Its screens are in src/light.

const LIGHT_BG = '#ffffff';

const light = (config) => ({
  ...config,
  // A working name.
  name: 'Bus Light',
  scheme: 'transportlight',
  icon: './assets/light/icon.png',
  ios: { ...config.ios, bundleIdentifier: 'sg.transportapp.light' },
  android: {
    ...config.android,
    package: 'sg.transportapp.light',
    adaptiveIcon: { backgroundColor: '#152238', foregroundImage: './assets/light/icon-front.png' },
  },
  plugins: config.plugins.map((plugin) => {
    const [name, options] = [plugin].flat();
    if (name === 'expo-router') return [name, { ...options, root: 'src/light' }];
    if (name === 'expo-splash-screen') return [name, { ...options, backgroundColor: LIGHT_BG, image: './assets/light/splash.png' }];
    return plugin;
  }),
  extra: { ...config.extra, light: true },
});

module.exports = ({ config }) => (process.env.APP_VARIANT === 'light' ? light(config) : config);
