import test from 'node:test';
import assert from 'node:assert/strict';
import { detectEnvironment, openInChromeUrl } from '../src/lib/install.js';
import { buildSectionHeadTags, sectionMetadata, APP_LINK_PATH } from '../share-meta.mjs';

const UA = {
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidWhatsApp: 'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 WhatsApp/2.24.1',
  androidWebView: 'Mozilla/5.0 (Linux; Android 13; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36',
  androidFacebook: 'Mozilla/5.0 (Linux; Android 13; SM-A536E Build/TP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0.0.0;]',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36',
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  iphoneInstagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.0',
  desktopChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

test('install pop-up recognises phones, browsers and in-app browsers', () => {
  assert.deepEqual(detectEnvironment(UA.androidChrome), { os: 'android', browser: 'chrome', app: '' });
  assert.deepEqual(detectEnvironment(UA.androidWhatsApp), { os: 'android', browser: 'in-app', app: 'WhatsApp' });
  assert.deepEqual(detectEnvironment(UA.androidWebView), { os: 'android', browser: 'in-app', app: '' });
  assert.deepEqual(detectEnvironment(UA.androidFacebook), { os: 'android', browser: 'in-app', app: 'Facebook' });
  assert.equal(detectEnvironment(UA.samsung).browser, 'samsung');
  assert.deepEqual(detectEnvironment(UA.iphoneSafari), { os: 'ios', browser: 'safari', app: '' });
  assert.equal(detectEnvironment(UA.iphoneChrome).browser, 'ios-chrome');
  assert.deepEqual(detectEnvironment(UA.iphoneInstagram), { os: 'ios', browser: 'in-app', app: 'Instagram' });
  assert.deepEqual(detectEnvironment(UA.desktopChrome, 0), { os: 'other', browser: 'chrome', app: '' });
  assert.equal(detectEnvironment(UA.desktopChrome.replace('Intel Mac OS X', 'Intel Mac OS X'), 5).os, 'ios', 'iPad reports as a Mac with touch');
});

test('open-in-Chrome link keeps the page address and falls back to it', () => {
  const link = openInChromeUrl('https://satyajaytimes.com/app');
  assert.match(link, /^intent:\/\/satyajaytimes\.com\/app#Intent;scheme=https;package=com\.android\.chrome;/);
  assert.ok(link.includes('S.browser_fallback_url=https%3A%2F%2Fsatyajaytimes.com%2Fapp'));
});

test('/app link has its own share preview and stays out of search results', () => {
  assert.equal(APP_LINK_PATH, '/app');
  assert.match(sectionMetadata('/app').title, /ऐप डाउनलोड करें/);
  const tags = buildSectionHeadTags({ siteOrigin: 'https://satyajaytimes.com', pathname: '/app' });
  assert.match(tags, /name="robots" content="noindex, follow"/);
  assert.match(tags, /property="og:image" content="https:\/\/satyajaytimes.com\/app-share.jpg"/);
  assert.match(tags, /property="og:image:width" content="1200"/);
  assert.equal(sectionMetadata('/category/haryana').robots, undefined);
});
