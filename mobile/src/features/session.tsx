import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { type Account, errorMessage, isEndedSession, request } from "@/lib/api";
import { loadToken, removeToken, saveToken } from "@/lib/token-storage";

type Credentials = { email: string; password: string };
type Registration = Credentials & { username: string; fullName: string };
type SessionState =
  | { state: "loading" }
  | { state: "failed"; message: string }
  | { state: "signedOut"; notice?: string }
  | { state: "signedIn"; token: string; account: Account };

const SessionContext = createContext<{
  session: SessionState;
  restore: () => Promise<void>;
  authenticate: (input: Credentials | Registration) => Promise<void>;
  signOut: () => Promise<void>;
  endSession: (token: string, error: unknown) => void;
} | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>({ state: "loading" });
  const generation = useRef(0);
  const activeToken = useRef<string | null>(null);
  const operation = useRef(false);

  const verify = useCallback(async (token: string | null, version: number) => {
    if (!token) {
      if (version === generation.current) setSession({ state: "signedOut" });
      return;
    }
    try {
      const account = await request<Account>("/auth/me", { token });
      if (!account.username || !account.profileRevision) throw new Error("This account has no creator profile. Contact Poysha support.");
      if (version === generation.current) {
        activeToken.current = token;
        setSession({ state: "signedIn", account, token });
      }
    } catch (error) {
      if (version !== generation.current) return;
      if (isEndedSession(error)) {
        await removeToken();
        if (version === generation.current) setSession({ state: "signedOut", notice: errorMessage(error, "") });
      } else {
        setSession({ state: "failed", message: errorMessage(error, "Could not restore your session.") });
      }
    }
  }, []);

  const readSavedSession = useCallback(async () => {
    const version = ++generation.current;
    try {
      await verify(await loadToken(), version);
    } catch {
      if (generation.current === version) setSession({ state: "failed", message: "Could not read your saved session. Try again." });
    }
  }, [verify]);

  useEffect(() => {
    void readSavedSession();
    return () => { generation.current += 1; };
  }, [readSavedSession]);

  async function restore() {
    setSession({ state: "loading" });
    await readSavedSession();
  }

  async function authenticate(input: Credentials | Registration) {
    if (operation.current) return;
    operation.current = true;
    try {
      const path = "username" in input ? "/auth/register" : "/auth/login";
      const { sessionToken } = await request<{ sessionToken: string }>(path, { method: "POST", body: input });
      if (!sessionToken) throw new Error("Poysha did not return a mobile session.");
      try {
        await saveToken(sessionToken);
      } catch {
        await request("/auth/logout", { method: "POST", token: sessionToken }).catch(() => {});
        throw new Error("Could not store your session on this device. Try signing in again.");
      }
      const version = ++generation.current;
      setSession({ state: "loading" });
      await verify(sessionToken, version);
    } finally {
      operation.current = false;
    }
  }

  async function signOut() {
    const token = activeToken.current;
    if (token) await request("/auth/logout", { method: "POST", token });
    await removeToken();
    generation.current += 1;
    activeToken.current = null;
    setSession({ state: "signedOut" });
  }

  function endSession(token: string, error: unknown) {
    if (token !== activeToken.current || !isEndedSession(error)) return;
    generation.current += 1;
    activeToken.current = null;
    setSession({ state: "signedOut", notice: errorMessage(error, "") });
    void removeToken().catch(() => {});
  }

  return <SessionContext.Provider value={{ session, restore, authenticate, signOut, endSession }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("Session provider is missing.");
  return context;
}
