import * as SecureStore from "expo-secure-store";

const key = "poysha.creator.session";
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const loadToken = () => SecureStore.getItemAsync(key, options);
export const saveToken = (token: string) => SecureStore.setItemAsync(key, token, options);
export const removeToken = () => SecureStore.deleteItemAsync(key, options);
