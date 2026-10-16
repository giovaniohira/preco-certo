// The user's receipts: kept on the device (AsyncStorage) and, when Supabase is configured,
// mirrored to their account. A tiny external store so every screen re-renders on change.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { Receipt } from '../nfce/types';
import { demoReceipts, isDemo } from './demo';
import { deleteRemoteReceipt, pushReceipt } from './supabase';

const KEY = 'receipts:v1';

let receipts: Receipt[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit(next: Receipt[]) {
  receipts = [...next].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(receipts)).catch(() => {});
}

export async function loadReceipts() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) receipts = JSON.parse(raw);
  } catch {
    receipts = [];
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useReceipts(): Receipt[] {
  return useSyncExternalStore(subscribe, () => receipts, () => receipts);
}

export const findReceipt = (chave: string) => receipts.find((r) => r.chave === chave);

/** Saves a scanned receipt. Returns false when it was already saved. */
export function addReceipt(r: Receipt): boolean {
  if (receipts.some((x) => x.chave === r.chave)) return false;
  emit([...receipts, r]);
  pushReceipt(r).catch((e) => console.warn('sync failed', e));
  return true;
}

export function removeReceipt(chave: string) {
  emit(receipts.filter((r) => r.chave !== chave));
  if (!chave.startsWith('DEMO')) deleteRemoteReceipt(chave).catch((e) => console.warn('delete sync failed', e));
}

export function loadDemo() {
  emit([...receipts.filter((r) => !isDemo(r)), ...demoReceipts()]);
}

export function clearDemo() {
  emit(receipts.filter((r) => !isDemo(r)));
}

export const hasDemo = (list: Receipt[]) => list.some(isDemo);
