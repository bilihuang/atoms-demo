"use client";

import { Check, ChevronRight, Code, Copy, FileText, Folder } from "lucide-react";
import { useMemo, useState } from "react";
import type { ProjectFiles, StackId } from "@/lib/types";
import { getStackDefaultCodeFile, getStackProjectLabel } from "@/lib/stacks";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { buildFileTree, type FileTreeNode } from "./file-tree";

const LEGACY_FILE = "index.html";

interface CodeViewProps {
  files: ProjectFiles | null;
  html: string;
  versionNumber: number;
  stack: StackId;
}

function defaultFile(files: ProjectFiles, stack: StackId): string | null {
  const preferred = getStackDefaultCodeFile(stack);
  if (files[preferred] !== undefined) return preferred;
  if (files[LEGACY_FILE] !== undefined) return LEGACY_FILE;
  return Object.keys(files).sort()[0] ?? null;
}

function FileTree({
  nodes,
  selectedPath,
  onSelect,
}: {
  nodes: FileTreeNode[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
}) {
  return (
    <ul className="space-y-0.5">
      {nodes.map((node) =>
        node.type === "directory" ? (
          <li key={node.path}>
            <details open className="group">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-ink-soft transition-colors hover:bg-paper [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  className="h-3 w-3 shrink-0 transition-transform group-open:rotate-90"
                  aria-hidden="true"
                />
                <Folder className="h-3 w-3 shrink-0 text-muted" aria-hidden="true" />
                <span className="truncate">{node.name}</span>
              </summary>
              <div className="ml-3 border-l border-line pl-2">
                <FileTree nodes={node.children} selectedPath={selectedPath} onSelect={onSelect} />
              </div>
            </details>
          </li>
        ) : (
          <li key={node.path}>
            <button
              type="button"
              onClick={() => onSelect(node.path)}
              aria-pressed={selectedPath === node.path}
              title={node.path}
              className={cn(
                "flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[11px] transition-colors",
                selectedPath === node.path
                  ? "bg-ink text-paper"
                  : "text-ink-soft hover:bg-paper hover:text-ink",
              )}
            >
              <FileText
                className={cn(
                  "h-3 w-3 shrink-0",
                  selectedPath === node.path ? "text-paper/80" : "text-muted",
                )}
                aria-hidden="true"
              />
              <span className="truncate">{node.name}</span>
            </button>
          </li>
        ),
      )}
    </ul>
  );
}

/**
 * Read-only source browser for one version. Framework versions show the full
 * project file tree; legacy HTML versions show a single index.html source.
 * Source is rendered only as text and never inserted into the host DOM.
 */
export function CodeView({ files, html, versionNumber, stack }: CodeViewProps) {
  const projectFiles = useMemo<ProjectFiles>(() => {
    if (files && Object.keys(files).length > 0) return files;
    return html ? { [LEGACY_FILE]: html } : {};
  }, [files, html]);

  const tree = useMemo(() => buildFileTree(Object.keys(projectFiles)), [projectFiles]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<{ path: string; status: "copied" | "failed" } | null>(null);
  const fallbackPath = defaultFile(projectFiles, stack);
  const activePath =
    selectedPath && projectFiles[selectedPath] !== undefined ? selectedPath : fallbackPath;
  const activeContent = activePath ? projectFiles[activePath] ?? "" : "";
  const hasProjectFiles = files !== null && Object.keys(files).length > 0;
  const fileCount = Object.keys(projectFiles).length;
  const copyStatus = copyState?.path === activePath ? copyState.status : "idle";
  const lines = activeContent.split("\n");
  const lineNumbers = lines.map((_, index) => index + 1).join("\n");

  async function copyCode() {
    if (!activePath) return;
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopyState({ path: activePath, status: "copied" });
    } catch {
      setCopyState({ path: activePath, status: "failed" });
    }
  }

  return (
    <section
      aria-label={`Version ${versionNumber} 的项目源代码（只读）`}
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-paper-strong"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Code className="h-3.5 w-3.5 text-ink-soft" aria-hidden="true" />
          <span className="text-xs font-medium text-ink">
            {hasProjectFiles ? getStackProjectLabel(stack) : "HTML 文件"}
          </span>
          <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] text-muted">
            只读
          </span>
          <span className="text-[11px] text-muted">
            Version {versionNumber} · {fileCount} 个文件
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span role="status" aria-live="polite" className="text-[11px] text-muted">
            {copyStatus === "copied"
              ? "已复制当前文件"
              : copyStatus === "failed"
                ? "复制失败，请手动选择"
                : ""}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyCode()}
            aria-label="复制当前文件"
            disabled={!activePath}
          >
            {copyStatus === "copied" ? (
              <Check className="h-3.5 w-3.5 text-moss" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            复制
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <nav
          aria-label="工程文件"
          className="max-h-44 shrink-0 overflow-y-auto border-b border-line bg-paper/60 p-2 sm:max-h-none sm:w-56 sm:border-b-0 sm:border-r"
        >
          <p className="px-2 pb-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
            文件
          </p>
          <FileTree
            nodes={tree}
            selectedPath={activePath}
            onSelect={(path) => {
              setSelectedPath(path);
              setCopyState(null);
            }}
          />
        </nav>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-paper-strong px-3 py-2 sm:px-4">
            <span className="min-w-0 truncate font-mono text-[11px] text-ink-soft" title={activePath ?? undefined}>
              {activePath ?? "未选择文件"}
            </span>
            <span className="shrink-0 text-[10px] text-muted">
              {activeContent.length.toLocaleString("zh-CN")} 字符
            </span>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-label="源代码内容"
            className="min-h-0 flex-1 overflow-auto bg-night p-4 font-mono text-[11px] leading-5 [tab-size:2]"
          >
            <div className="flex min-w-max">
              <pre aria-hidden="true" className="select-none pr-4 text-right text-paper/50">
                {lineNumbers}
              </pre>
              <pre className="text-paper/85">
                <code>{activeContent}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
