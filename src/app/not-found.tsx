import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-night px-6 py-16 text-center text-paper">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-paper/50">
        <BrandMark className="h-4 w-4" />
        Atoms Demo
      </div>
      <div>
        <p className="font-display text-[clamp(2.8rem,8vw,5rem)] leading-none tracking-[-0.03em] text-paper">
          404
        </p>
        <h1 className="mt-4 font-display text-3xl text-paper">这个页面不在工作区里。</h1>
        <p className="mx-auto mt-3 max-w-[420px] text-sm leading-7 text-paper/60">
          链接可能已经失效，或者这个项目属于另一个浏览器里的匿名工作区。
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-full bg-paper px-5 py-3 text-sm font-medium text-night transition-colors hover:bg-paper-strong"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        回到 Home
      </Link>
    </main>
  );
}
