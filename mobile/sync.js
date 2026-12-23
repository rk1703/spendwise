// Writes the site's address into the offline page's "Try again" button, then updates the Android project.
// The address has to be inside the page itself: Capacitor serves only that one file when the site can't load.
const { readFileSync, writeFileSync } = require('node:fs');
const { execSync } = require('node:child_process');
const { server } = require('./capacitor.config.js');

const page = `${__dirname}/www/offline.html`;
writeFileSync(page, readFileSync(page, 'utf8').replace(/data-site="[^"]*"/, `data-site="${server.url}"`));
execSync('npx cap sync android', { cwd: __dirname, stdio: 'inherit' });
