import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDownToLine, Smartphone } from "lucide-react";

export const metadata: Metadata = {
  title: "Download Poysha for Android",
  description: "Install Poysha on Android to edit your creator page, share it, and follow your analytics.",
};

function androidDownloadUrl() {
  const value = process.env.POYSHA_ANDROID_APK_URL?.trim();
  if (!value) return;
  if (value === "/downloads/poysha-android.apk") return value;

  const url = URL.parse(value);
  if (url?.protocol === "https:" && !url.username && !url.password) return url.href;
}

export default function DownloadPage() {
  const apkUrl = androidDownloadUrl();

  return (
    <div className="flex flex-1 flex-col bg-[#f8f8f3] text-[#151513]">
      <header className="site-nav">
        <div className="nav-inner">
          <Link href="/" className="brand">
            <Image className="brand-mark" src="/poysha-logo.png" alt="" width={34} height={34} />
            <span>Poysha</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 content-center px-4 py-10 sm:px-8 sm:py-16">
        <div className="overflow-hidden rounded-[2rem] border border-[#dfdfd5] bg-white md:grid md:grid-cols-[1.2fr_1fr]">
          <section className="flex min-w-0 flex-col items-start gap-5 p-6 sm:p-10 md:p-12">
            <Image src="/poysha-logo.png" alt="" width={68} height={68} className="rounded-2xl" />
            <div className="space-y-3">
              <h1 className="text-4xl leading-[1.06] font-extrabold tracking-tight sm:text-5xl">
                Download Poysha for Android
              </h1>
              <p className="max-w-md text-base leading-relaxed text-[#56564e]">
                Edit your creator page, share your link, and check your analytics from your phone.
              </p>
            </div>

            {apkUrl ? (
              <a
                href={apkUrl}
                download={apkUrl.startsWith("/") ? "poysha-android.apk" : undefined}
                className="landing-metal-rim hero-button inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 py-2 font-extrabold [--metal-fill:#ffdd00]"
              >
                <ArrowDownToLine aria-hidden="true" className="size-5 shrink-0" />
                Download Android APK
              </a>
            ) : (
              <p role="status" className="rounded-2xl border border-[#dfdfd5] bg-[#f8f8f3] px-4 py-3 text-sm font-semibold text-[#56564e]">
                The Android download will appear here when the app is available.
              </p>
            )}
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-sm text-sm font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Use Poysha on the web
            </Link>
          </section>

          <section aria-labelledby="install-heading" className="flex flex-col justify-center gap-5 bg-[#151513] p-6 text-white sm:p-10">
            <div className="grid size-12 place-items-center rounded-2xl bg-[#ffdd00] text-[#151513]">
              <Smartphone aria-hidden="true" className="size-6" />
            </div>
            <h2 id="install-heading" className="text-2xl font-extrabold tracking-tight">Install on Android</h2>
            <ol className="list-decimal space-y-3 pl-5 text-base leading-relaxed text-[#eae8dc] marker:font-bold marker:text-[#ffdd00]">
              <li>Open this page on your Android phone and download the APK.</li>
              <li>Open the downloaded file and tap <strong>Install</strong>.</li>
              <li>If Android asks for permission, allow installs from your browser and return to the installer.</li>
              <li>Open Poysha and sign in with your creator account.</li>
            </ol>
          </section>
        </div>
      </main>
    </div>
  );
}
