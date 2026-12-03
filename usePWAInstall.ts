import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallPromptOutcome = 'accepted' | 'dismissed' | 'unavailable';

interface PWAStoreState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
}

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

const store: PWAStoreState = {
  deferredPrompt: null,
  isInstalled: checkIsStandalone(),
};

const listeners = new Set<() => void>();
let globalListenersAttached = false;

function notifySubscribers() {
  for (const listener of listeners) {
    listener();
  }
}

function attachGlobalPWAListeners() {
  if (globalListenersAttached || typeof window === 'undefined') return;
  globalListenersAttached = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    store.deferredPrompt = e as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    store.isInstalled = true;
    store.deferredPrompt = null;
    notifySubscribers();
  });

  const standaloneMedia = window.matchMedia?.('(display-mode: standalone)');
  standaloneMedia?.addEventListener?.('change', (e) => {
    if (e.matches) {
      store.isInstalled = true;
      store.deferredPrompt = null;
      notifySubscribers();
    }
  });
}

attachGlobalPWAListeners();

export function usePWAInstall() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    attachGlobalPWAListeners();
    const sync = () => setVersion((v) => v + 1);
    listeners.add(sync);
    if (checkIsStandalone() && !store.isInstalled) {
      store.isInstalled = true;
      sync();
    }
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const isClient = typeof window !== 'undefined';
  const ua = isClient ? window.navigator.userAgent.toLowerCase() : '';
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isAndroid = /android/.test(ua);
  const supportsInstallPrompt = isClient
    ? 'onbeforeinstallprompt' in window || 'BeforeInstallPromptEvent' in window
    : false;

  let isInIframe = false;
  if (isClient) {
    try {
      isInIframe = window.self !== window.top;
    } catch {
      isInIframe = true;
    }
  }

  const currentOrigin = isClient ? window.location.origin : '';
  const hostname = isClient ? window.location.hostname.toLowerCase() : '';
  const isHttps = isClient ? window.location.protocol === 'https:' : false;
  const isPreviewEnvironment =
    import.meta.env.DEV ||
    hostname.startsWith('ais-dev-') ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1';

  const install = async (): Promise<InstallPromptOutcome> => {
    const promptEvent = store.deferredPrompt;
    if (!promptEvent) return 'unavailable';
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      store.deferredPrompt = null;
      if (outcome === 'accepted') {
        store.isInstalled = true;
      }
      notifySubscribers();
      return outcome === 'accepted' ? 'accepted' : 'dismissed';
    } catch {
      store.deferredPrompt = null;
      notifySubscribers();
      return 'unavailable';
    }
  };

  return {
    isInstallable: Boolean(store.deferredPrompt),
    supportsInstallPrompt,
    isInstalled: store.isInstalled,
    isIOS,
    isAndroid,
    isInIframe,
    isHttps,
    isPreviewEnvironment,
    currentOrigin,
    install,
  };
}
