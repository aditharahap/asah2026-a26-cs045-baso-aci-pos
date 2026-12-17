// Satu-satunya pintu data untuk halaman. VITE_API_BASE_URL terisi = pakai back-end, kosong = mode demo.
import { useEffect, useSyncExternalStore } from 'react';
import { getState, subscribe, mockApi } from '../data/mockStore.js';
import * as live from './liveApi.js';
import { getConnectionError, liveApi, retryLive } from './liveApi.js';
import { API_URL } from './axiosClient.js';

export const USE_API = Boolean(API_URL);
export const orderApi = USE_API ? liveApi : mockApi;

// state = null berarti masih menunggu data pertama dari server.
export function useLiveState() {
  useEffect(() => { if (USE_API) live.startLive(); }, []);
  return useSyncExternalStore(USE_API ? live.subscribe : subscribe, USE_API ? live.getState : getState);
}

export const useConnected = () => useSyncExternalStore(
  USE_API ? live.subscribe : subscribe, USE_API ? live.getConnected : () => true);

export const useConnectionError = () => useSyncExternalStore(
  USE_API ? live.subscribe : subscribe, USE_API ? getConnectionError : () => null);

export { retryLive };
