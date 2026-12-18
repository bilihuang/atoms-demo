"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

function Bone({
  tone = "light",
  className,
}: {
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-full motion-reduce:animate-none",
        tone === "light" ? "bg-fog" : "bg-paper/[0.08]",
        className,
      )}
    />
  );
}

function HomeLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-night text-paper"
    >
      <span className="sr-only">正在打开 Home…</span>
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[660px] hero-glow" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-dot-grid opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_65%)]"
      />
      <div
        aria-hidden="true"
        className="relative z-10 mx-auto flex w-full max-w-[1180px] flex-1 flex-col items-center px-5 pb-20 pt-10 sm:px-8 sm:pt-14 lg:px-12 lg:pt-16"
      >
        <div className="flex items-center gap-2">
          <div className="h-3.5 w-3.5 animate-pulse rounded-full bg-ember/45 motion-reduce:animate-none" />
          <Bone tone="dark" className="h-2.5 w-40" />
        </div>

        <div className="mt-7 flex -space-x-2.5">
          <div className="h-16 w-16 animate-pulse rounded-full border-4 border-night bg-paper/[0.08] motion-reduce:animate-none" />
          <div className="h-16 w-16 animate-pulse rounded-full border-4 border-night bg-paper/[0.08] motion-reduce:animate-none" />
          <div className="h-16 w-16 animate-pulse rounded-full border-4 border-night bg-paper/[0.08] motion-reduce:animate-none" />
        </div>
        <Bone tone="dark" className="mt-4 h-2.5 w-36" />

        <Bone tone="dark" className="mt-8 h-12 w-[min(700px,92%)] rounded-2xl" />
        <Bone tone="dark" className="mt-3 h-12 w-[min(520px,75%)] rounded-2xl" />
        <div className="mt-6 space-y-2">
          <Bone tone="dark" className="mx-auto h-3 w-[min(460px,72vw)]" />
          <Bone tone="dark" className="mx-auto h-3 w-[min(340px,55vw)]" />
        </div>

        <div className="mt-8 w-full max-w-[760px] rounded-[28px] border border-white/10 bg-white/[0.045] p-4">
          <div className="space-y-3">
            <Bone tone="dark" className="h-3 w-3/4" />
            <Bone tone="dark" className="h-3 w-1/2" />
          </div>
          <div className="mt-4 flex items-center justify-between">
            <Bone tone="dark" className="h-2.5 w-28" />
            <div className="h-11 w-11 animate-pulse rounded-full bg-ember/40 motion-reduce:animate-none" />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Bone tone="dark" className="h-7 w-32" />
          <Bone tone="dark" className="h-7 w-40" />
          <Bone tone="dark" className="h-7 w-36" />
        </div>
      </div>
    </div>
  );
}

function ProjectLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-1 flex-col bg-paper lg:h-full"
    >
      <span className="sr-only">正在打开项目…</span>
      <div aria-hidden="true" className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <header className="flex shrink-0 flex-wrap items-start justify-between gap-x-4 gap-y-3 border-b border-line bg-paper-strong/80 px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <Bone className="h-2.5 w-44" />
            <Bone className="mt-2 h-7 w-56 rounded-lg" />
            <Bone className="mt-2 hidden h-3 w-full max-w-[520px] sm:block" />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Bone className="h-9 w-24 rounded-full" />
            <Bone className="h-9 w-20 rounded-full" />
          </div>
        </header>

        <div className="flex shrink-0 items-center border-b border-line bg-paper-strong px-4 py-2 lg:hidden">
          <div className="flex w-full rounded-full bg-fog p-1">
            <Bone className="mx-1 h-7 flex-1" />
            <Bone className="mx-1 h-7 flex-1" />
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:grid lg:grid-cols-[minmax(360px,0.9fr)_minmax(0,1.1fr)]">
          <div className="flex min-h-0 flex-1 flex-col bg-paper">
            <div className="flex shrink-0 items-center gap-2.5 border-b border-line px-4 py-3 sm:px-6">
              <Bone className="h-6 w-6 rounded-full" />
              <Bone className="h-6 w-6 rounded-full" />
              <Bone className="h-6 w-6 rounded-full" />
              <Bone className="ml-1 h-3 w-32" />
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-hidden px-4 py-4 sm:px-6">
              <div className="ml-auto max-w-[78%] rounded-2xl bg-fog/70 px-4 py-3">
                <Bone className="h-3 w-44" />
              </div>
              <div className="max-w-[90%] space-y-2 rounded-2xl border border-line bg-paper-strong px-4 py-3">
                <Bone className="h-2.5 w-28" />
                <Bone className="h-3 w-full" />
                <Bone className="h-3 w-4/5" />
              </div>
              <div className="ml-auto max-w-[78%] rounded-2xl bg-fog/70 px-4 py-3">
                <Bone className="h-3 w-36" />
              </div>
              <div className="max-w-[90%] space-y-2 rounded-2xl border border-line bg-paper-strong px-4 py-3">
                <Bone className="h-2.5 w-24" />
                <Bone className="h-3 w-full" />
                <Bone className="h-3 w-2/3" />
              </div>
            </div>

            <div className="shrink-0 border-t border-line p-3 sm:p-4">
              <div className="space-y-3 rounded-[22px] border border-line bg-paper-strong p-4">
                <Bone className="h-3 w-1/3" />
                <Bone className="h-3 w-1/2" />
                <div className="flex items-center justify-between">
                  <Bone className="h-2.5 w-32" />
                  <Bone className="h-9 w-9 rounded-full" />
                </div>
              </div>
            </div>
          </div>

          <div className="hidden min-h-0 flex-col bg-sand/45 p-3 sm:p-4 lg:flex">
            <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-paper-strong">
              <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-2.5">
                <Bone className="h-2.5 w-28" />
                <div className="flex items-center gap-2">
                  <Bone className="h-7 w-24 rounded-full" />
                  <Bone className="h-7 w-7 rounded-full" />
                  <Bone className="h-7 w-7 rounded-full" />
                </div>
              </div>
              <div className="flex min-h-0 flex-1 items-center justify-center p-8">
                <div className="w-full max-w-[280px] space-y-3">
                  <div className="mx-auto h-11 w-11 animate-pulse rounded-2xl bg-fog motion-reduce:animate-none" />
                  <Bone className="mx-auto h-3 w-48" />
                  <Bone className="mx-auto h-2.5 w-64" />
                  <Bone className="mx-auto h-2.5 w-52" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Route-level fallback inside the persistent workspace layout. Keeping it
 * path-aware lets Home and project switches render an immediate, matching
 * skeleton instead of holding the previous page while RSC data loads.
 */
export function WorkspaceLoading() {
  const pathname = usePathname();
  return pathname === "/" ? <HomeLoading /> : <ProjectLoading />;
}
