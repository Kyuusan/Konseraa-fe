"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { favoriteIdsAction, setFavoriteAction } from "@/app/(main)/saved/actions";

// Saved events, shared by every heart button on the page. Loaded once from
// GET /community/favorites; a toggle shows at once and rolls back if it fails.

type State = { ids: string[] | null; signedIn: boolean };

let state: State = { ids: null, signedIn: true };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((notify) => notify());
}

function load() {
  loading ??= favoriteIdsAction().then((ids) => set({ ids: ids ?? [], signedIn: ids !== null }));
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const SERVER_STATE: State = { ids: null, signedIn: true };

export function useFavorites() {
  const router = useRouter();
  // ids is null until the list arrives (and on the server).
  const { ids, signedIn } = useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);

  useEffect(() => {
    void load();
  }, []);

  async function toggle(eventId: string) {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    const before = state.ids ?? [];
    const saving = !before.includes(eventId);
    set({ ...state, ids: saving ? [...before, eventId] : before.filter((id) => id !== eventId) });
    if (!(await setFavoriteAction(eventId, saving))) set({ ...state, ids: before });
  }

  return { ids, isSaved: (eventId: string) => ids?.includes(eventId) ?? false, toggle };
}
