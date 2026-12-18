import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "esbuild";
import type { ProjectFiles } from "@/lib/types";
import { normalizeProjectPath, type ProjectIssue } from "./project-files";

const ALLOWED_BARE_IMPORTS = new Set([
  "react",
  "react-dom",
  "react-dom/client",
  // The automatic JSX transform injects this import.
  "react/jsx-runtime",
]);

const MAX_COMPILED_HTML_CHARS = 2_500_000;

export interface CompileProjectInput {
  files: ProjectFiles;
  title: string;
}

export interface CompiledPreview {
  html: string;
  jsBytes: number;
  cssBytes: number;
}

export type CompileProjectResult =
  | { ok: true; preview: CompiledPreview }
  | { ok: false; issues: ProjectIssue[] };

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeInlineScript(value: string): string {
  return value.replace(/<\/script/gi, "<\\/script");
}

function safeInlineStyle(value: string): string {
  return value.replace(/<\/style/gi, "<\\/style");
}

function formatEsbuildError(error: unknown, workDir: string): string {
  if (typeof error !== "object" || error === null) return String(error);
  const maybeText = "text" in error ? error.text : undefined;
  const text = typeof maybeText === "string" && maybeText.trim() ? maybeText.trim() : "编译失败";
  let location = "";
  if ("location" in error) {
    const maybeLocation = error.location;
    if (typeof maybeLocation === "object" && maybeLocation !== null) {
      const file = "file" in maybeLocation && typeof maybeLocation.file === "string" ? maybeLocation.file : "";
      const line = "line" in maybeLocation && typeof maybeLocation.line === "number" ? maybeLocation.line : undefined;
      const column =
        "column" in maybeLocation && typeof maybeLocation.column === "number"
          ? maybeLocation.column
          : undefined;
      if (file) {
        const relative = path.relative(workDir, file) || file;
        location = `${relative}${line !== undefined ? `:${line}${column !== undefined ? `:${column}` : ""}` : ""}`;
      }
    }
  }
  return location ? `${location}: ${text}` : text;
}

function buildIssues(error: unknown, workDir: string): ProjectIssue[] {
  let messages: string[] = [];
  if (typeof error === "object" && error !== null && "errors" in error) {
    const candidateErrors = error.errors;
    if (Array.isArray(candidateErrors)) {
      messages = candidateErrors.map((item) => formatEsbuildError(item, workDir));
    }
  }
  if (messages.length === 0) {
    messages = [formatEsbuildError(error, workDir)];
  }
  const detail = messages.slice(0, 4).join("；").slice(0, 1_400);
  return [
    {
      code: "compile-error",
      severity: "blocking",
      title: "React 工程编译失败",
      detail: detail || "预览编译无法完成。",
    },
  ];
}

async function writeProjectFiles(workDir: string, files: ProjectFiles): Promise<Set<string>> {
  const written = new Set<string>();
  for (const [rawPath, content] of Object.entries(files)) {
    // Esbuild only needs src files; metadata/scaffold files are still stored
    // in the version for code browsing but do not need to be written here.
    if (!rawPath.startsWith("src/")) continue;
    const relative = normalizeProjectPath(rawPath);
    if (!relative) throw new Error(`不安全的项目文件路径：${rawPath}`);
    const target = path.resolve(workDir, relative);
    if (!target.startsWith(`${path.resolve(workDir)}${path.sep}`)) {
      throw new Error(`项目文件路径越界：${rawPath}`);
    }
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content, "utf8");
    written.add(target);
  }
  return written;
}

function compileHtml(js: string, css: string, title: string): string {
  const titleText = escapeHtml(title.trim() || "Generated App");
  const styleTag = css.trim() ? `<style>${safeInlineStyle(css)}</style>` : "";
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${titleText}</title>
${styleTag}
</head>
<body>
<div id="root"></div>
<script>${safeInlineScript(js)}</script>
</body>
</html>
`;
}

/**
 * Compile a generated React/Vite project into a self-contained preview HTML.
 * The generated source and static scaffold remain separate from the preview
 * output, so the workbench can show the real project files in a file tree.
 */
export async function compileProject({
  files,
  title,
}: CompileProjectInput): Promise<CompileProjectResult> {
  const workDir = await mkdtemp(path.join(tmpdir(), "atoms-project-"));
  try {
    const sourceFiles = await writeProjectFiles(workDir, files);
    const entry = path.join(workDir, "src/main.tsx");

    try {
      const result = await build({
        entryPoints: [entry],
        bundle: true,
        write: false,
        outdir: path.join(workDir, ".preview"),
        format: "iife",
        platform: "browser",
        target: ["es2020"],
        jsx: "automatic",
        jsxImportSource: "react",
        minify: true,
        charset: "utf8",
        define: { "process.env.NODE_ENV": '"production"' },
        nodePaths: [path.join(process.cwd(), "node_modules")],
        logLevel: "silent",
        plugins: [
          {
            name: "atoms-project-imports",
            setup(pluginBuild) {
              pluginBuild.onResolve({ filter: /.*/ }, (args) => {
                if (args.kind === "entry-point") return null;
                if (!sourceFiles.has(args.importer)) return null;

                if (args.path.startsWith(".")) return null;
                if (
                  args.path.startsWith("/") ||
                  args.path.includes(":") ||
                  !ALLOWED_BARE_IMPORTS.has(args.path)
                ) {
                  return {
                    errors: [
                      {
                        text: `仅允许导入 React/React DOM 或相对模块；不支持 ${args.path}`,
                      },
                    ],
                  };
                }
                return null;
              });
            },
          },
        ],
      });

      const outputFiles = result.outputFiles ?? [];
      const js = outputFiles
        .filter((file) => file.path.endsWith(".js"))
        .map((file) => Buffer.from(file.contents).toString("utf8"))
        .join("\n");
      const css = outputFiles
        .filter((file) => file.path.endsWith(".css"))
        .map((file) => Buffer.from(file.contents).toString("utf8"))
        .join("\n");

      if (!js.trim()) {
        return {
          ok: false,
          issues: [
            {
              code: "missing-preview-script",
              severity: "blocking",
              title: "预览脚本为空",
              detail: "React 入口没有生成可执行的预览脚本。",
            },
          ],
        };
      }

      const html = compileHtml(js, css, title);
      if (html.length > MAX_COMPILED_HTML_CHARS) {
        return {
          ok: false,
          issues: [
            {
              code: "preview-too-large",
              severity: "blocking",
              title: "预览体积超过限制",
              detail: `编译后的预览为 ${html.length} 字符，超过上限 ${MAX_COMPILED_HTML_CHARS} 字符。`,
            },
          ],
        };
      }

      return {
        ok: true,
        preview: {
          html,
          jsBytes: Buffer.byteLength(js),
          cssBytes: Buffer.byteLength(css),
        },
      };
    } catch (error) {
      return { ok: false, issues: buildIssues(error, workDir) };
    }
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
