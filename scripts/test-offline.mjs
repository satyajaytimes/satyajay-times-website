import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the no-internet page works on its own, with the header and a retry button', () => {
  const page = read('public/offline.html');
  assert.match(page, /सत्यजय टाइम्स/);
  assert.match(page, /इंटरनेट कनेक्शन नहीं है/);
  assert.match(page, /location\.reload\(\)/);
  assert.match(page, /addEventListener\('online'/);
  assert.doesNotMatch(page, /<link[^>]+stylesheet|<script[^>]+src=|<img[^>]+src="\//, 'nothing outside the page is needed offline');
});

test('the worker keeps OneSignal and only answers failed page loads with the saved page', () => {
  const worker = read('public/OneSignalSDKWorker.js');
  assert.match(worker, /^importScripts\("https:\/\/cdn\.onesignal\.com\/sdks\/web\/v16\/OneSignalSDK\.sw\.js"\);/);
  assert.match(worker, /request\.mode !== 'navigate'/);
  assert.match(worker, /caches\.match\(OFFLINE_URL/);
  assert.doesNotMatch(worker, /cache\.put\(event\.request/, 'news pages are never stored');
});

test('the site registers the same worker file OneSignal uses, for the whole site', () => {
  const main = read('src/main.jsx');
  assert.match(main, /serviceWorker\.register\('\/OneSignalSDKWorker\.js', \{ scope: '\/' \}\)/);
  assert.match(main, /<OfflineBar \/>/);
});
