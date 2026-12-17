"use client";

import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";
import { PreviewFrame } from "@/components/project/preview-frame";

export function PublicApp({ slug, html }: { slug: string; html: string }) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-night">
      <div className="min-h-0 flex-1 bg-paper-strong">
        <PreviewFrame
          html={html}
          storageEndpoint={`/api/public/apps/${slug}/kv`}
          title="已发布的应用"
          className="h-full w-full"
        />
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-3 bg-night px-4 py-2.5 text-[11px] text-paper/70 sm:px-5">
        <Link href="/" className="inline-flex items-center gap-2 text-paper/80 hover:text-paper">
          <BrandMark className="h-3.5 w-3.5" />
          Built with Atoms Demo
        </Link>
        <span className="text-paper/55">Unofficial demo</span>
      </footer>
    </div>
  );
}
