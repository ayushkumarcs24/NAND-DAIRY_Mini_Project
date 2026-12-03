import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// SecureStore has no web support, so the browser build uses localStorage.
const web = Platform.OS === 'web';

export async function getItem(key: string): Promise<string | null> {
  return web ? globalThis.localStorage?.getItem(key) ?? null : SecureStore.getItemAsync(key);
}
export async function setItem(key: string, value: string): Promise<void> {
  if (web) globalThis.localStorage?.setItem(key, value);
  else await SecureStore.setItemAsync(key, value);
}
export async function deleteItem(key: string): Promise<void> {
  if (web) globalThis.localStorage?.removeItem(key);
  else await SecureStore.deleteItemAsync(key);
}
