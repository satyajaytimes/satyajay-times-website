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

/** Which install steps to show when the browser has no install prompt to open. */
export function installPlatform(userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent) {
  if (/FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(userAgent)) return 'in-app';
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)) return 'ios';
  return 'other';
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
