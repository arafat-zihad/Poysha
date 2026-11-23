import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getServerSnapshot = () => "localhost:3000";
const getClientSnapshot = () => window.location.host;

export function useSiteHost() {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}
