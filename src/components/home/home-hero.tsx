"use client";

import { ArrowUp, ArrowUpRight, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { TEAM_LIST } from "@/lib/agents/team";
import { postJson } from "@/lib/client-api";
import { EAGER_PROJECT_PREFETCH_COUNT } from "@/lib/navigation";
import type { CreateProjectResponse, ProjectListItem, StackId } from "@/lib/types";
import { FRONTEND_STACK_OPTIONS, getStackLabel } from "@/lib/stacks";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { Button } from "@/components/ui/button";

const EXAMPLES = [
  "做一个带分类筛选的记账本",
  "给一家街角咖啡店做一个落地页",
  "做一个每日习惯打卡小应用",
];

interface HomeHeroProps {
  projects: ProjectListItem[];
  maxPromptChars: number;
  mockMode: boolean;
}

export function HomeHero({ projects, maxPromptChars, mockMode }: HomeHeroProps) {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [prompt, setPrompt] = useState("");
  const [stack, setStack] = useState<StackId>("react");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const trimmed = prompt.trim();
    if (pending) return;
    if (!trimmed) {
      setError("先写下你想构建的应用吧。");
      textareaRef.current?.focus();
      return;
    }

    setPending(true);
    setError(null);
    const result = await postJson<CreateProjectResponse>("/api/projects", {
      prompt: trimmed,
      stack,
    });
    if (!result.ok) {
      setPending(false);
      setError(result.error);
      return;
    }
    router.push(`/projects/${result.data.projectId}`);
    // The workspace sidebar now lives in a persistent layout. A refresh after
    // navigation ensures the newly created project is present without waiting
    // for the first generation run to finish.
    router.refresh();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      const form = event.currentTarget.form;
      if (form) form.requestSubmit();
    }
  }

  function pickExample(example: string) {
    setPrompt(example);
    setError(null);
    textareaRef.current?.focus();
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-night text-paper">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[660px] hero-glow" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-dot-grid opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_65%)]"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[1180px] flex-1 flex-col px-5 pb-20 pt-10 sm:px-8 sm:pt-14 lg:px-12 lg:pt-16">
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-paper/55">
            <Sparkles className="h-3.5 w-3.5 text-ember" aria-hidden="true" />
            Unofficial Atoms Demo
          </div>

          <div className="mt-7 flex items-center gap-3" aria-label="智能体团队：bili、william、neve">
            <div className="flex -space-x-2.5">
              {TEAM_LIST.map((agent) => (
                <AgentAvatar
                  key={agent.id}
                  agent={agent.id}
                  size="xl"
                  className="ring-4 ring-night"
                />
              ))}
            </div>
          </div>
          <p className="mt-3 text-[12px] text-paper/55">bili 策划 · william 工程 · neve 验收</p>

          <h1 className="mt-8 max-w-[860px] font-display text-[clamp(3rem,7.2vw,6.1rem)] font-normal leading-[0.93] tracking-[-0.035em] text-paper">
            From a sentence <span className="text-paper/50">to a</span>{" "}
            <em className="text-ember">working app.</em>
          </h1>
          <p className="mt-5 max-w-[560px] text-balance text-[15px] leading-7 text-paper/70 sm:text-base">
            把一句话，变成能真正使用的应用。生成、试用、修改、发布，都在同一个工作台里发生。
          </p>

          {mockMode ? (
            <div className="mt-6 flex max-w-[620px] items-start gap-2.5 rounded-2xl border border-honey/25 bg-honey/[0.08] px-4 py-3 text-left text-[12px] leading-relaxed text-honey-soft">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-honey" />
              <span>
                当前使用本地 Mock 模型（未配置 DeepSeek key）。生成结果来自内置示例引擎，用于演示完整体验；
                配置服务端 key 后会自动切换到真实模型。
              </span>
            </div>
          ) : null}

          <form
            onSubmit={handleSubmit}
            className="mt-8 w-full max-w-[760px] rounded-[28px] border border-white/12 bg-white/[0.055] p-4 text-left shadow-[0_24px_100px_rgba(0,0,0,0.28)] backdrop-blur-sm transition-colors focus-within:border-ember/45"
          >
            <label htmlFor="idea" className="sr-only">
              描述你想构建的应用
            </label>
            <textarea
              ref={textareaRef}
              id="idea"
              name="idea"
              rows={3}
              maxLength={maxPromptChars}
              value={prompt}
              onChange={(event) => {
                setPrompt(event.target.value);
                if (error) setError(null);
              }}
              onKeyDown={handleKeyDown}
              placeholder="描述你想构建的应用，比如：帮我做一个带分类筛选的记账本，可以记录支出和收入……"
              aria-describedby="idea-hint"
              className="w-full resize-none bg-transparent px-1 pt-1 text-[15px] leading-7 text-paper placeholder:text-paper/55 focus:outline-none"
            />
            <fieldset className="mt-1 flex flex-wrap items-center gap-2">
              <legend className="sr-only">前端技术栈</legend>
              <span className="text-[11px] text-paper/45" aria-hidden="true">
                技术栈
              </span>
              <div className="flex items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.035] p-0.5">
                {FRONTEND_STACK_OPTIONS.map((option) => (
                  <label key={option.id} className="cursor-pointer">
                    <input
                      type="radio"
                      name="stack"
                      value={option.id}
                      checked={stack === option.id}
                      onChange={() => setStack(option.id)}
                      disabled={pending}
                      className="peer sr-only"
                    />
                    <span className="block rounded-full px-2.5 py-1 text-[11px] text-paper/55 transition-colors peer-checked:bg-paper/10 peer-checked:text-paper peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ember peer-disabled:opacity-50">
                      {option.label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-2 flex items-center justify-between gap-3">
              <span id="idea-hint" className="text-[11px] text-paper/50">
                Enter 开始 · Shift + Enter 换行
              </span>
              <Button
                type="submit"
                variant="ember"
                size="icon"
                aria-label="开始生成应用"
                aria-busy={pending}
                disabled={pending}
                className="h-11 w-11"
              >
                {pending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
          </form>

          {error ? (
            <p role="alert" className="mt-3 max-w-[760px] text-left text-[12px] text-ember-soft">
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className="mr-1 text-[11px] text-paper/55">试试：</span>
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => pickExample(example)}
                className="rounded-full border border-white/10 px-3 py-1.5 text-[12px] text-paper/65 transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-paper"
              >
                {example}
              </button>
            ))}
          </div>

          <p className="mt-4 text-[11px] text-paper/55">
            无需注册 · 匿名工作区 · 支持 React / Vue + TypeScript 工程
          </p>
        </div>

        <section aria-labelledby="recent-projects" className="mt-16 border-t border-white/10 pt-8 sm:mt-20">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-paper/55">Your projects</div>
              <h2 id="recent-projects" className="mt-1 font-display text-3xl text-paper">
                最近的项目
              </h2>
            </div>
            <span className="text-[12px] text-paper/50">
              {projects.length > 0 ? `${projects.length} 个项目` : "从一个想法开始"}
            </span>
          </div>

          {projects.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-white/[0.025] px-5 py-8 text-center">
              <p className="text-sm text-paper/70">还没有项目。</p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-paper/55">
                在上面写下你的第一个想法，团队会把它拆解、实现并交到你手上。
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {projects.map((project, index) => (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  prefetch={index < EAGER_PROJECT_PREFETCH_COUNT}
                  className="group relative flex min-h-[164px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035] p-5 transition-colors hover:border-ember/35 hover:bg-white/[0.065]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="line-clamp-2 text-[15px] font-medium leading-snug text-paper">
                      {project.name}
                    </h3>
                    <span className="flex shrink-0 items-center gap-1">
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-paper/60">
                        {getStackLabel(project.stack)}
                      </span>
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-paper/60">
                        {project.currentVersionNumber ? `v${project.currentVersionNumber}` : "草稿"}
                      </span>
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 min-h-10 text-[12px] leading-relaxed text-paper/50">
                    {project.summary || "还没有摘要，打开项目让团队开始拆解你的想法。"}
                  </p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-[12px] text-paper/60 transition-colors group-hover:text-paper">
                    继续编辑
                    <ArrowUpRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
