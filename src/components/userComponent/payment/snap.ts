"use client";

// Midtrans Snap popup (https://docs.midtrans.com/docs/snap-snap-integration-guide).
// snap.js comes from Midtrans and needs the public client key; the server key
// never reaches the browser. Without a client key the buyer goes to the Snap page.

type SnapResult = Record<string, unknown>;

interface SnapCallbacks {
  onSuccess?: (result: SnapResult) => void;
  onPending?: (result: SnapResult) => void;
  onError?: (result: SnapResult) => void;
  onClose?: () => void;
}

declare global {
  interface Window {
    snap?: { pay: (token: string, callbacks: SnapCallbacks) => void };
  }
}

let loading: Promise<void> | null = null;

function loadSnap(scriptUrl: string, clientKey: string) {
  if (window.snap) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = scriptUrl;
    script.dataset.clientKey = clientKey;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("snap.js failed to load"));
    };
    document.head.append(script);
  });
  return loading;
}

/** The Snap token is the last part of the Snap page URL (…/snap/v4/redirection/{token}). */
export const snapToken = (redirectUrl: string) => new URL(redirectUrl).pathname.split("/").filter(Boolean).at(-1) ?? "";

export interface SnapConfig {
  clientKey: string;
  scriptUrl: string;
}

/**
 * Opens Snap for the payment and calls `done` once the buyer finishes, leaves
 * it pending or closes it; the payment page then checks the status. Falls back
 * to the Snap page when there is no client key or snap.js can't load.
 */
export async function openSnap(redirectUrl: string, config: SnapConfig | null, done: () => void) {
  if (!config?.clientKey) {
    window.location.assign(redirectUrl);
    return;
  }
  try {
    await loadSnap(config.scriptUrl, config.clientKey);
  } catch {
    window.location.assign(redirectUrl);
    return;
  }
  window.snap?.pay(snapToken(redirectUrl), { onSuccess: done, onPending: done, onError: done, onClose: done });
}
