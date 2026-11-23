/*
  src/app/(auth)/login/page.tsx — placeholder login page (demo mode).
  Server component; entrance motion is pure CSS so no JS ships for it.
*/
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { StaticBackdrop } from "@/presentation/components/layout/AmbientLayers";
import { BrandMark } from "@/presentation/components/layout/BrandMark";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4">
      <StaticBackdrop />
      <div className="surface w-full max-w-sm animate-slide-up rounded-3xl p-8">
        <BrandMark className="h-11 w-11" />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">Welcome to PulseBoard</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Sign in to your workspace</p>

        <Link
          href="/dashboard"
          className="group mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-2.5 text-sm font-semibold text-background shadow-[0_8px_30px_-8px_hsl(var(--brand)/0.6)] transition-all hover:bg-white active:scale-[0.98]"
        >
          Continue to Dashboard
          <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
        </Link>

        <p className="mt-6 text-center text-xs text-muted-foreground">Demo mode — no credentials required.</p>
      </div>
    </main>
  );
}
