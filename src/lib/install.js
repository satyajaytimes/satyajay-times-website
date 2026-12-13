import { useEffect, useState } from 'react';

// Chrome, Edge and Samsung Internet fire this once the site can be installed.
// Keep it so the "ऐप डाउनलोड करें" button can open the browser's own install prompt.
let deferredPrompt = null;
let installedNow = false;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedNow = true;
    notify();
  });
}

export function isRunningAsApp() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

/**
 * Which phone and browser opened the page, so the install pop-up can show the right steps.
 * os: 'android' | 'ios' | 'other'
 * browser: 'chrome' | 'samsung' | 'edge' | 'firefox' | 'opera' | 'safari' | 'ios-chrome' | 'ios-other' | 'in-app' | 'other'
 * app: name of the app whose built-in browser opened the link (WhatsApp, Facebook, Instagram…), if any.
 */
export function detectEnvironment(userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent, touchPoints = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints) {
  const ua = String(userAgent);
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touchPoints > 1);
  const android = !ios && /Android/i.test(ua);
  const os = ios ? 'ios' : android ? 'android' : 'other';

  const inApps = [
    ['WhatsApp', /WhatsApp/i],
    ['Facebook', /FBAN|FBAV|FB_IAB|FBIOS/i],
    ['Instagram', /Instagram/i],
    ['Messenger', /Messenger|FBMSGR/i],
    ['Telegram', /Telegram/i],
    ['Snapchat', /Snapchat/i],
    ['LinkedIn', /LinkedInApp/i],
    ['X', /Twitter/i],
    ['Google', /GSA\//i],
  ];
  const found = inApps.find(([, pattern]) => pattern.test(ua));
  const androidWebView = android && /; wv\)/.test(ua);
  if (found || androidWebView) return { os, browser: 'in-app', app: found ? found[0] : '' };

  if (ios) {
    if (/CriOS/i.test(ua)) return { os, browser: 'ios-chrome', app: '' };
    if (/FxiOS|EdgiOS|OPiOS|OPT\//i.test(ua)) return { os, browser: 'ios-other', app: '' };
    return { os, browser: 'safari', app: '' };
  }
  if (/SamsungBrowser/i.test(ua)) return { os, browser: 'samsung', app: '' };
  if (/EdgA?\//i.test(ua)) return { os, browser: 'edge', app: '' };
  if (/OPR\/|Opera/i.test(ua)) return { os, browser: 'opera', app: '' };
  if (/Firefox\//i.test(ua)) return { os, browser: 'firefox', app: '' };
  if (/Chrome\//i.test(ua)) return { os, browser: 'chrome', app: '' };
  if (/Safari\//i.test(ua)) return { os, browser: 'safari', app: '' };
  return { os, browser: 'other', app: '' };
}

/** Android link that reopens a page in Chrome from an app's built-in browser. */
export function openInChromeUrl(pageUrl) {
  const url = new URL(pageUrl);
  return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${url.protocol.replace(':', '')};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url.href)};end`;
}

export function useInstall() {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const listener = () => setVersion((value) => value + 1);
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);

  return {
    installed: installedNow || isRunningAsApp(),
    justInstalled: installedNow,
    canPrompt: Boolean(deferredPrompt),
    async prompt() {
      const event = deferredPrompt;
      if (!event) return 'unavailable';
      deferredPrompt = null;
      notify();
      event.prompt();
      const choice = await event.userChoice;
      return choice?.outcome || 'dismissed';
    },
  };
}

const COUNTED_KEY = 'sjt_app_counted';

/**
 * Count this phone once, the first time the installed app is opened from the home screen.
 * Only a row with a time is saved: no name, number or device details.
 */
export async function countAppOpen(supabase) {
  if (!isRunningAsApp()) return;
  try {
    if (localStorage.getItem(COUNTED_KEY)) return;
    const { error } = await supabase.from('app_installs').insert({});
    if (!error) localStorage.setItem(COUNTED_KEY, String(Date.now()));
  } catch {
    // Counting must never break the app; it will try again on the next open.
  }
}
