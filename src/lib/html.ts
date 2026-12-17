export type HtmlIssueSeverity = "blocking" | "nit";

export interface HtmlValidationIssue {
  code: string;
  severity: HtmlIssueSeverity;
  title: string;
  detail: string;
}

const FENCE_RE = /```(?:html|htm)?\s*\n?([\s\S]*?)```/gi;
const HTML_START_RE = /<!doctype\s+html|<html[\s>]/i;
const HTML_CLOSE_RE = /<\/html>/gi;

function firstMatch(source: string, re: RegExp): string | null {
  const match = re.exec(source);
  re.lastIndex = 0;
  return match ? match[0] : null;
}

/**
 * 从模型输出里截取一个完整的 HTML 文档。
 * 容忍 markdown fence、前后解释文字和流式输出尾部的空行；不负责判定内容质量。
 */
export function extractHtmlDocument(raw: string): string | null {
  const source = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trim();
  if (!source) return null;

  const fencedHtml = [...source.matchAll(FENCE_RE)]
    .map((match) => match[1]?.trim() ?? "")
    .filter((block) => HTML_START_RE.test(block))
    .sort((a, b) => b.length - a.length);

  const candidate = fencedHtml[0] ?? source;
  const startMatch = HTML_START_RE.exec(candidate);
  if (!startMatch || startMatch.index === undefined) return null;

  let document = candidate.slice(startMatch.index);
  const closes = [...document.matchAll(HTML_CLOSE_RE)];
  if (closes.length > 0) {
    const last = closes[closes.length - 1];
    if (last.index !== undefined) {
      document = document.slice(0, last.index + last[0].length);
    }
  }
  return document.trim();
}

function inlineScriptBodies(html: string): string[] {
  const bodies: string[] = [];
  const re = /<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    bodies.push(match[1] ?? "");
  }
  return bodies;
}

/**
 * 对生成的单文件应用做宿主可以确定的事实性检查（不使用模型）。
 * 返回的 issue 会被 neve 合并进验收结果；运行环境约束由这里的规则守护。
 */
export function validateHtmlCandidate(
  html: string,
  options: { maxChars: number; dataKeys?: readonly string[] },
): HtmlValidationIssue[] {
  const issues: HtmlValidationIssue[] = [];
  const push = (
    code: string,
    severity: HtmlIssueSeverity,
    title: string,
    detail: string,
  ): void => {
    if (!issues.some((issue) => issue.code === code)) {
      issues.push({ code, severity, title, detail });
    }
  };

  if (!html.trim()) {
    push("empty-document", "blocking", "输出为空", "模型没有返回任何 HTML 内容。");
    return issues;
  }
  if (html.length > options.maxChars) {
    push(
      "too-large",
      "blocking",
      "应用体积超过限制",
      `当前 ${html.length} 字符，上限 ${options.maxChars} 字符。`,
    );
  }
  if (!/<html[\s>]/i.test(html)) {
    push("missing-html-element", "blocking", "缺少 html 根元素", "文档必须以 <html> 开始。");
  }
  if (!/<\/html>/i.test(html)) {
    push("missing-closing-html", "blocking", "缺少 html 结束标签", "输出可能被截断，缺少 </html>。");
  }
  if (!/<body[\s>]/i.test(html)) {
    push("missing-body", "blocking", "缺少 body 元素", "应用需要渲染到 <body> 中。");
  }

  const externalScript = firstMatch(html, /<script\b[^>]*\bsrc\s*=[^>]*>/i);
  if (externalScript) {
    push(
      "external-script",
      "blocking",
      "引用了外部脚本",
      `单文件应用不能加载外部脚本：${externalScript.slice(0, 140)}`,
    );
  }

  const linkTag = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((match) => match[0])
    .find(
      (tag) =>
        /rel\s*=\s*["']?stylesheet/i.test(tag) ||
        /href\s*=\s*["']?\s*(?:https?:)?\/\//i.test(tag),
    );
  if (linkTag) {
    push(
      "external-stylesheet",
      "blocking",
      "引用了外部样式",
      `单文件应用必须内联全部样式：${linkTag.slice(0, 140)}`,
    );
  }

  if (/<img\b[^>]*\bsrc\s*=\s*["']?\s*https?:/i.test(html) || /<img\b[^>]*\bsrcset\s*=/i.test(html)) {
    push(
      "external-image",
      "blocking",
      "引用了外部图片",
      "预览沙箱禁止外网资源，图片应改用内联 SVG、CSS 或 data URI。",
    );
  }

  if (/(?:@import\s+(?:url\()?["']?\s*https?:|url\(\s*["']?\s*https?:)/i.test(html)) {
    push(
      "external-css-resource",
      "blocking",
      "CSS 引用了外部资源",
      "字体、图片或样式表必须内联。",
    );
  }

  if (/<iframe\b/i.test(html)) {
    push(
      "embedded-frame",
      "blocking",
      "应用包含 iframe",
      "预览环境禁止嵌套 iframe（frame-src 'none'）。",
    );
  }

  const next = inlineScriptBodies(html);
  const scriptText = next.join("\n");
  if (/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\b/.test(scriptText)) {
    push(
      "network-api",
      "blocking",
      "脚本使用了网络 API",
      "CSP 会阻止网络请求；请移除 fetch/XMLHttpRequest/WebSocket/EventSource。",
    );
  }
  if (/\b(?:localStorage|sessionStorage|indexedDB)\b/.test(scriptText)) {
    push(
      "browser-storage",
      "blocking",
      "脚本使用了浏览器本地存储",
      "沙箱内没有可用的 same-origin，持久化必须使用 window.atoms.storage。",
    );
  }
  if (/\bdocument\.cookie\b/.test(scriptText)) {
    push(
      "cookie-access",
      "blocking",
      "脚本访问了 cookie",
      "生成应用不能读取工作区 cookie；请使用 window.atoms.storage。",
    );
  }
  if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(scriptText)) {
    push(
      "unsafe-eval",
      "blocking",
      "脚本使用了动态执行",
      "CSP 不允许 eval/new Function。",
    );
  }
  if (/\b(?:alert|confirm|prompt)\s*\(/.test(scriptText)) {
    push(
      "native-dialog",
      "nit",
      "脚本使用浏览器原生弹窗",
      "请用页面内联的对话框或 toast 替代 alert/confirm/prompt。",
    );
  }

  const keys = options.dataKeys ?? [];
  if (keys.length > 0 && !/atoms\s*(?:\.\s*storage|\[\s*["']storage["']\s*\])/.test(html)) {
    push(
      "missing-storage",
      "blocking",
      "没有使用持久化存储",
      `方案声明了数据键 ${keys.join("、")}，但代码没有使用 window.atoms.storage。`,
    );
  }

  return issues;
}
