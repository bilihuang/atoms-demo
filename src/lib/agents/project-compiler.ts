import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Plugin as VitePlugin } from "vite";
import { build } from "esbuild";
import type { ProjectFiles, StackId } from "@/lib/types";
import { getFrontendStack, normalizeProjectPath, type ProjectIssue } from "./project-files";

const REACT_ALLOWED_BARE_IMPORTS = new Set([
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
  stack?: StackId;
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

function locationText(
  workDir: string,
  file: string,
  line?: number,
  column?: number,
): string {
  if (!file) return "";
  const cleanFile = file.split("?")[0] ?? file;
  const relative = path.relative(workDir, cleanFile) || cleanFile;
  return `${relative}${line !== undefined ? `:${line}${column !== undefined ? `:${column}` : ""}` : ""}`;
}

function formatBuildError(error: unknown, workDir: string): string {
  if (typeof error !== "object" || error === null) return String(error);
  const maybeText = "text" in error ? error.text : "message" in error ? error.message : undefined;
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
      location = locationText(workDir, file, line, column);
    }
  } else if ("id" in error && typeof error.id === "string") {
    const file = error.id;
    let line: number | undefined;
    let column: number | undefined;
    if ("loc" in error && typeof error.loc === "object" && error.loc !== null) {
      const loc = error.loc;
      if ("line" in loc && typeof loc.line === "number") line = loc.line;
      if ("column" in loc && typeof loc.column === "number") column = loc.column;
    }
    location = locationText(workDir, file, line, column);
  }
  return location ? `${location}: ${text}` : text;
}

function buildIssues(error: unknown, workDir: string, stack: StackId): ProjectIssue[] {
  let messages: string[] = [];
  if (typeof error === "object" && error !== null && "errors" in error) {
    const candidateErrors = error.errors;
    if (Array.isArray(candidateErrors)) {
      messages = candidateErrors.map((item) => formatBuildError(item, workDir));
    }
  }
  if (messages.length === 0) {
    messages = [formatBuildError(error, workDir)];
  }
  const detail = messages.slice(0, 4).join("；").slice(0, 1_400);
  return [
    {
      code: "compile-error",
      severity: "blocking",
      title: `${getFrontendStack(stack).label} 工程编译失败`,
      detail: detail || "预览编译无法完成。",
    },
  ];
}

async function writeProjectFiles(workDir: string, files: ProjectFiles): Promise<Set<string>> {
  const written = new Set<string>();
  for (const [rawPath, content] of Object.entries(files)) {
    // Bundlers only need src files; metadata/scaffold files are still stored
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

function compileHtml(js: string, css: string, title: string, mountId: string): string {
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
<div id="${mountId}"></div>
<script>${safeInlineScript(js)}</script>
</body>
</html>
`;
}

async function compileReactProject(
  workDir: string,
  sourceFiles: Set<string>,
): Promise<{ js: string; css: string }> {
  const entry = path.join(workDir, "src/main.tsx");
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
              !REACT_ALLOWED_BARE_IMPORTS.has(args.path)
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
  return {
    js: outputFiles
      .filter((file) => file.path.endsWith(".js"))
      .map((file) => Buffer.from(file.contents).toString("utf8"))
      .join("\n"),
    css: outputFiles
      .filter((file) => file.path.endsWith(".css"))
      .map((file) => Buffer.from(file.contents).toString("utf8"))
      .join("\n"),
  };
}

function isTrustedViteVirtualModule(source: string): boolean {
  // Rollup serializes the NUL prefix of virtual ids as "^@" in some paths.
  const normalized = source.startsWith("^@") ? source.slice(2) : source;
  if (!normalized.startsWith("\0") && !source.startsWith("^@")) return false;
  const id = normalized.startsWith("\0") ? normalized.slice(1) : normalized;
  return id.startsWith("plugin-vue:") || id.startsWith("vite/");
}

function vueImportGuard(sourceFiles: Set<string>): VitePlugin {
  return {
    name: "atoms-project-imports",
    enforce: "pre",
    resolveId(source, importer) {
      if (!importer) return null;
      const cleanImporter = importer.split("?")[0] ?? "";
      if (!sourceFiles.has(cleanImporter)) return null;
      if (isTrustedViteVirtualModule(source)) return null;
      // plugin-vue injects absolute query imports for script/template/style
      // blocks of a generated SFC. They point at an already-validated file.
      if (sourceFiles.has(source.split("?")[0] ?? "")) return null;
      if (source.startsWith(".")) return null;
      if (source === "vue") return null;
      this.error(`仅允许导入 vue 或相对模块；不支持 ${source}`);
    },
  };
}

type ViteOutputItem =
  | { type: "chunk"; code: string }
  | { type: "asset"; fileName: string; source: string | Uint8Array };

function viteOutputItems(result: unknown): ViteOutputItem[] {
  const bundles = Array.isArray(result) ? result : [result];
  const items: ViteOutputItem[] = [];
  for (const bundle of bundles) {
    if (typeof bundle !== "object" || bundle === null || !("output" in bundle)) continue;
    const outputs = bundle.output;
    if (!Array.isArray(outputs)) continue;
    for (const item of outputs) {
      if (typeof item !== "object" || item === null || !("type" in item)) continue;
      if (item.type === "chunk" && "code" in item && typeof item.code === "string") {
        items.push({ type: "chunk", code: item.code });
      } else if (
        item.type === "asset" &&
        "fileName" in item &&
        typeof item.fileName === "string" &&
        "source" in item &&
        (typeof item.source === "string" || item.source instanceof Uint8Array)
      ) {
        items.push({ type: "asset", fileName: item.fileName, source: item.source });
      }
    }
  }
  return items;
}

async function compileVueProject(
  workDir: string,
  sourceFiles: Set<string>,
): Promise<{ js: string; css: string }> {
  // Generated code lives outside the repository. Symlink the host dependency
  // directory so Vite resolves Vue from the same pinned runtime as the server.
  await symlink(path.join(process.cwd(), "node_modules"), path.join(workDir, "node_modules"), "dir");
  const [{ build: viteBuild }, vueModule] = await Promise.all([
    import("vite"),
    import("@vitejs/plugin-vue"),
  ]);
  const vue = vueModule.default;

  const result = await viteBuild({
    configFile: false,
    root: workDir,
    mode: "production",
    logLevel: "silent",
    plugins: [vueImportGuard(sourceFiles), vue()],
    build: {
      write: false,
      target: "es2020",
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      rollupOptions: {
        input: path.join(workDir, "src/main.ts"),
        output: {
          format: "iife",
          entryFileNames: "app.js",
          assetFileNames: "app.[ext]",
        },
      },
    },
  });

  let js = "";
  let css = "";
  for (const item of viteOutputItems(result)) {
    if (item.type === "chunk") {
      js += `${item.code}\n`;
    } else if (item.fileName.endsWith(".css")) {
      css += Buffer.from(item.source).toString("utf8");
    }
  }
  return { js, css };
}

/**
 * Compile a generated Vite project into a self-contained preview HTML.
 * The generated source and static scaffold remain separate from the preview
 * output, so the workbench can show the real project files in a file tree.
 */
export async function compileProject({
  files,
  title,
  stack = "react",
}: CompileProjectInput): Promise<CompileProjectResult> {
  // Some systems expose /tmp or /var through a symlink. Bundle tools use the
  // canonical path, so normalize once before building the source file set.
  const workDir = await realpath(await mkdtemp(path.join(tmpdir(), "atoms-project-")));
  try {
    const sourceFiles = await writeProjectFiles(workDir, files);
    try {
      const { js, css } =
        stack === "vue"
          ? await compileVueProject(workDir, sourceFiles)
          : await compileReactProject(workDir, sourceFiles);

      if (!js.trim()) {
        return {
          ok: false,
          issues: [
            {
              code: "missing-preview-script",
              severity: "blocking",
              title: "预览脚本为空",
              detail: `${getFrontendStack(stack).label} 入口没有生成可执行的预览脚本。`,
            },
          ],
        };
      }

      const html = compileHtml(js, css, title, getFrontendStack(stack).mountId);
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
      return { ok: false, issues: buildIssues(error, workDir, stack) };
    }
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
