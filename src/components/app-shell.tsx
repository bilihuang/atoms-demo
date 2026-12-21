"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Home, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { ProjectListItem } from "@/lib/types";
import { EAGER_PROJECT_PREFETCH_COUNT } from "@/lib/navigation";
import { TEAM_LIST } from "@/lib/agents/team";
import { cn } from "@/lib/cn";
import { getStackLabel } from "@/lib/stacks";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { BrandMark } from "@/components/ui/brand-mark";

interface AppShellProps {
  projects: ProjectListItem[];
  mockMode: boolean;
  children: ReactNode;
}

interface SidebarContentProps {
  projects: ProjectListItem[];
  pathname: string;
  mockMode: boolean;
  onNavigate?: () => void;
}

interface SidebarProjectLinkProps {
  project: ProjectListItem;
  active: boolean;
  eagerPrefetch: boolean;
  onNavigate?: () => void;
}

// Other project links fall back to the loading boundary and get a full
// prefetch on hover or keyboard focus.

function SidebarProjectLink({
  project,
  active,
  eagerPrefetch,
  onNavigate,
}: SidebarProjectLinkProps) {
  const [intentPrefetch, setIntentPrefetch] = useState(false);
  const shouldPrefetch = eagerPrefetch || intentPrefetch;

  return (
    <Link
      href={`/projects/${project.id}`}
      prefetch={shouldPrefetch ? true : undefined}
      onMouseEnter={() => setIntentPrefetch(true)}
      onFocus={() => setIntentPrefetch(true)}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors",
        active
          ? "bg-white/10 text-paper"
          : "text-paper/60 hover:bg-white/[0.06] hover:text-paper",
      )}
    >
      <span
        className={cn(
          "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full transition-colors",
          active ? "bg-ember" : "bg-white/15 group-hover:bg-paper/40",
        )}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] leading-5">{project.name}</span>
        <span className="mt-0.5 block text-[11px] text-paper/50">
          {project.currentVersionNumber
            ? `v${project.currentVersionNumber} · ${getStackLabel(project.stack)}`
            : `等待第一次生成 · ${getStackLabel(project.stack)}`}
        </span>
      </span>
    </Link>
  );
}

function SidebarContent({ projects, pathname, mockMode, onNavigate }: SidebarContentProps) {
  const activeProjectId = pathname.startsWith("/projects/")
    ? pathname.slice("/projects/".length).split("/")[0]
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between px-5 pb-6 pt-6">
        <Link
          href="/"
          prefetch
          onClick={onNavigate}
          className="group flex items-center gap-2.5 rounded-lg text-paper"
          aria-label="Atoms Demo 首页"
        >
          <span className="text-paper transition-transform duration-300 group-hover:rotate-45">
            <BrandMark className="h-7 w-7" />
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.02em]">Atoms Demo</span>
        </Link>
      </div>

      <div className="px-5">
        <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-3.5">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-paper/55">
            <span className="h-1.5 w-1.5 rounded-full bg-ember" />
            Anonymous workspace
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-paper/60">
            无需注册。你的项目、对话和应用数据会保存在这个匿名工作区里。
          </p>
        </div>
      </div>

      <nav aria-label="主导航" className="mt-5 flex min-h-0 flex-1 flex-col px-3">
        <Link
          href="/"
          prefetch
          onClick={onNavigate}
          aria-current={pathname === "/" ? "page" : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors",
            pathname === "/"
              ? "bg-white/10 text-paper"
              : "text-paper/65 hover:bg-white/[0.06] hover:text-paper",
          )}
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>Home</span>
        </Link>
        <div className="mt-6 flex items-center justify-between px-3">
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-paper/55">
            项目
          </span>
          {projects.length > 0 ? (
            <span className="text-[11px] text-paper/50">{projects.length}</span>
          ) : null}
        </div>
        <div className="mt-2 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1 pb-2 scrollbar-none">
          {projects.length === 0 ? (
            <p className="px-3 py-3 text-[12px] leading-relaxed text-paper/55">
              还没有项目。
              <br />
              在 Home 写下一个想法开始吧。
            </p>
          ) : (
            projects.map((project, index) => (
              <SidebarProjectLink
                key={project.id}
                project={project}
                active={activeProjectId === project.id}
                eagerPrefetch={index < EAGER_PROJECT_PREFETCH_COUNT}
                onNavigate={onNavigate}
              />
            ))
          )}
        </div>
      </nav>

      <div className="mt-auto space-y-3 p-4">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex -space-x-2">
            {TEAM_LIST.map((agent) => (
              <AgentAvatar
                key={agent.id}
                agent={agent.id}
                size="sm"
                className="ring-2 ring-night"
              />
            ))}
          </div>
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-paper/80">bili · william · neve</p>
            <p className="text-[11px] text-paper/55">策划 · 工程 · 验收</p>
          </div>
        </div>

        <div className="flex items-center justify-between px-1 text-[11px] text-paper/55">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                mockMode ? "bg-honey" : "bg-online",
              )}
            />
            {mockMode ? "本地 Mock 模型" : "DeepSeek 已连接"}
          </span>
          <span>非官方 Demo</span>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ projects, mockMode, children }: AppShellProps) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col bg-paper lg:grid lg:h-dvh lg:grid-cols-[280px_minmax(0,1fr)] lg:overflow-hidden">
      <a
        href="#main"
        className="sr-only z-[60] rounded-full bg-paper px-4 py-2 text-sm text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        跳到主要内容
      </a>

      <header className="flex h-14 shrink-0 items-center justify-between bg-night px-4 text-paper lg:hidden">
        <Link
          href="/"
          prefetch
          className="flex items-center gap-2"
          aria-label="Atoms Demo 首页"
        >
          <BrandMark className="h-6 w-6" />
          <span className="text-sm font-semibold tracking-[-0.02em]">Atoms Demo</span>
        </Link>

        <Dialog.Root open={navOpen} onOpenChange={setNavOpen}>
          <Dialog.Trigger asChild>
            <button
              type="button"
              aria-label="打开项目导航"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-paper/80 transition-colors hover:bg-white/10 hover:text-paper"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]" />
            <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-[min(86vw,328px)] bg-night text-paper shadow-2xl">
              <Dialog.Title className="sr-only">项目导航</Dialog.Title>
              <Dialog.Description className="sr-only">
                在 Home 创建项目，或打开已有项目继续与智能体团队协作。
              </Dialog.Description>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="关闭项目导航"
                  className="absolute right-4 top-5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full text-paper/60 transition-colors hover:bg-white/10 hover:text-paper"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </Dialog.Close>
              <SidebarContent
                projects={projects}
                pathname={pathname}
                mockMode={mockMode}
                onNavigate={() => setNavOpen(false)}
              />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </header>

      <aside className="hidden h-dvh min-h-0 flex-col bg-night text-paper lg:flex" aria-label="侧边栏">
        <SidebarContent projects={projects} pathname={pathname} mockMode={mockMode} />
      </aside>

      <main id="main" className="flex min-h-0 min-w-0 flex-1 flex-col lg:h-dvh lg:overflow-hidden">
        {children}
      </main>
    </div>
  );
}
