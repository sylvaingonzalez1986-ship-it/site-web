"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

const serverSnapshot = () => true;
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export function useKqWorldResume(ownerId?: string, connectionKey?: string | null) {
  const key = ownerId && connectionKey ? `kq:world-resume:v1:${ownerId}` : null;
  const [dismissedInView, setDismissedInView] = useState<{ ownerId?: string; connectionKey?: string | null } | null>(null);
  const readDismissed = useCallback(() => {
    try { return !!key && window.localStorage.getItem(key) === connectionKey; }
    catch { return false; }
  }, [key, connectionKey]);
  const dismissedInStorage = useSyncExternalStore(subscribe, readDismissed, serverSnapshot);
  const dismiss = () => {
    setDismissedInView({ ownerId, connectionKey });
    try { if (key && connectionKey) window.localStorage.setItem(key, connectionKey); }
    catch { /* The shortcut still closes if browser storage is unavailable. */ }
  };
  return { dismissed: dismissedInStorage || (!!dismissedInView && dismissedInView.ownerId === ownerId
    && dismissedInView.connectionKey === connectionKey), dismiss };
}
