"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { joinUrl } from "@/src/lib/join-url";

const UsernameContext = createContext<{ username: string; setUsername: (username: string) => void }>({
  username: "",
  setUsername() {},
});

export function LandingUsername({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState("");
  return <UsernameContext value={{ username, setUsername }}>{children}</UsernameContext>;
}

export function UsernameForm({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { username, setUsername } = useContext(UsernameContext);

  return (
    <form action="/join" className="username-form" onSubmit={(event) => {
      event.preventDefault();
      const user = String(new FormData(event.currentTarget).get("user") ?? "");
      router.push(joinUrl(user));
    }}>
      <label className="username-box">
        <span>poysha.bd/</span>
        <input name="user" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="username" aria-label="Username" />
      </label>
      <button type="submit" className="hero-button landing-metal-rim">{children}</button>
    </form>
  );
}

export function SignupLink({ children, className }: { children: ReactNode; className?: string }) {
  const { username } = useContext(UsernameContext);
  return <Link href={joinUrl(username)} prefetch={false} className={className}>{children}</Link>;
}

export function UsernameExample() {
  const { username } = useContext(UsernameContext);
  return <strong>{username || "rafsan"}</strong>;
}
