import Image from "next/image";
import Link from "next/link";

export function AuthHeader({ register = false }: { register?: boolean }) {
  return (
    <header className="site-nav">
      <div className="nav-inner auth-header">
        <Link href="/" className="brand">
          <Image className="brand-mark" src="/poysha-logo.png" alt="" width={34} height={34} />
          <span>Poysha</span>
        </Link>
        <div className="auth-sign-in">
          <span>{register ? "Already a member?" : "New to Poysha?"}</span>
          <Link href={register ? "/login" : "/join"} className="landing-metal-rim">
            {register ? "Log in" : "Sign up"}
          </Link>
        </div>
      </div>
    </header>
  );
}
