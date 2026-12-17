"use client";

import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { BrandMark } from "@/components/ui/brand-mark";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[atoms-demo] page error", { name: error.name });
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-night px-6 py-16 text-center text-paper">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-paper/50">
        <BrandMark className="h-4 w-4" />
        Atoms Demo
      </div>
      <div>
        <h1 className="font-display text-4xl tracking-[-0.02em] text-paper">页面暂时没能加载。</h1>
        <p className="mx-auto mt-3 max-w-[440px] text-sm leading-7 text-paper/60">
          数据还在。可以先重新尝试加载；如果仍然失败，回到 Home 再打开这个项目。
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-full bg-paper px-5 py-3 text-sm font-medium text-night transition-colors hover:bg-paper-strong"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          重新加载
        </button>
        <Link
          href="/"
          className="rounded-full border border-white/20 px-5 py-3 text-sm text-paper/80 transition-colors hover:border-white/40 hover:text-paper"
        >
          回到 Home
        </Link>
      </div>
    </main>
  );
}
