// The app opens the live site. Set SPENDWISE_APP_URL before `npm run sync` to use another one.
const url = process.env.SPENDWISE_APP_URL || 'https://spendwise-mauve.vercel.app';

/** @type {import('@capacitor/cli').CapacitorConfig} */
module.exports = {
  appId: 'com.rk1703.spendwise',
  appName: 'SpendWise',
  webDir: 'www',
  server: { url, cleartext: url.startsWith('http://'), errorPath: 'offline.html' },
  android: { adjustMarginsForEdgeToEdge: 'auto' },
};
