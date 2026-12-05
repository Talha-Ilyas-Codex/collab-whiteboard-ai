import { useCallback, useEffect, useState } from "react";
import { isValidRoomCode, normalizeRoomCode } from "./rooms";

export type Route = { name: "home" } | { name: "room"; code: string };

export function parseHash(hash: string): Route {
  const m = hash.match(/^#\/room\/([A-Za-z0-9-]+)$/);
  if (m) {
    const code = normalizeRoomCode(m[1]);
    if (isValidRoomCode(code)) return { name: "room", code };
  }
  return { name: "home" };
}

export const roomHash = (code: string) => `#/room/${code}`;

export function useRoute() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const navigate = useCallback((hash: string) => {
    window.location.hash = hash;
  }, []);
  return { route, navigate };
}
