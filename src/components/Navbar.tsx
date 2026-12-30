"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { FaqAiMark } from "@/components/FaqAiMark";
import { LogOut, LayoutDashboard } from "lucide-react";

export function Navbar({
  userEmail,
  showSectionLinks = false,
}: {
  userEmail?: string | null;
  showSectionLinks?: boolean;
}) {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-[#f7f7f4]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          href={userEmail && !showSectionLinks ? "/dashboard" : "/"}
          className="flex items-center gap-2.5 font-semibold tracking-tight text-slate-900"
        >
          <FaqAiMark className="h-7 w-7 shadow-xs rounded-[9px]" />
          <span className="text-[15px]">FAQ AI</span>
        </Link>

        {showSectionLinks && (
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a href="#sandbox" className="hover:text-slate-900 transition">
              Interactive demo
            </a>
            <a href="#features" className="hover:text-slate-900 transition">
              Capabilities
            </a>
            <a href="#faq" className="hover:text-slate-900 transition">
              FAQ
            </a>
          </nav>
        )}

        <div className="flex items-center gap-3">
          {userEmail ? (
            <>
              <Link
                href="/dashboard"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200/60 transition"
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>
              {!showSectionLinks && (
                <span className="hidden md:inline text-xs text-slate-500">
                  {userEmail}
                </span>
              )}
              <button
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-3 py-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 transition"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 transition"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
