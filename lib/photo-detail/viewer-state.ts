"use client";

import { useSyncExternalStore } from "react";

// The mode outlives each photograph: every one is its own route, so moving to
// the next replaces the whole page component. Only a visit within the tab keeps
// it; a reload or a direct link always opens in Gallery Mode.
export type ViewerState = { projecting: boolean; behind: boolean };

const closed: ViewerState = { projecting: false, behind: false };
let state = closed;
const listeners = new Set<() => void>();

export function setViewerState(change: Partial<ViewerState>) {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}

export const getViewerState = () => state;

export function useViewerState() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getViewerState,
    () => closed,
  );
}
