"use client";

import { useSyncExternalStore } from "react";

// سجل مؤقت على الجوال يُستخدم فقط عندما تكون القاعدة متوقفة
export type OfflineEntry = {
  id: string;
  food: string;
  grams: number;
  calories: number;
  eatenAt: string;
};

const KEY = "offline-entries";
const listeners = new Set<() => void>();
const EMPTY: OfflineEntry[] = [];
let cacheRaw: string | null = null;
let cache = EMPTY;

export function readOffline(): OfflineEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== cacheRaw) {
      const parsed = raw ? JSON.parse(raw) : EMPTY;
      cache = Array.isArray(parsed) ? parsed : EMPTY;
      cacheRaw = raw;
    }
    return cache;
  } catch {
    return EMPTY;
  }
}

// false = الجوال رفض الحفظ، فلا ندّعي أن الوجبة انحفظت
function write(entries: OfflineEntry[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    return false;
  }
  listeners.forEach((listener) => listener());
  return true;
}

export const addOffline = (entry: OfflineEntry) =>
  write([...readOffline(), entry]);

export const removeOffline = (ids: string[]) =>
  write(readOffline().filter((entry) => !ids.includes(entry.id)));

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export const useOfflineEntries = () =>
  useSyncExternalStore(subscribe, readOffline, () => EMPTY);
