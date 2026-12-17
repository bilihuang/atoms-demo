/** 预览文档的 CSP：生成代码只能内联脚本/样式，不能访问外网或宿主。 */
export const PREVIEW_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  "media-src data: blob:",
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
  "frame-src 'none'",
].join("; ");

/** 沙箱明确不包含 allow-same-origin 与 allow-top-navigation。 */
export const PREVIEW_SANDBOX = "allow-scripts allow-forms";

function safeRuntimeSource(runtimeSource: string): string {
  // 防止运行时源码意外提前闭合 script 标签。
  return runtimeSource.replace(/<\/script/gi, "<\\/script");
}

/**
 * 把 runtime 与 CSP 注入生成文档的 head，且保证 runtime 先于应用脚本执行。
 * 原始版本 HTML 不被修改；注入只发生在渲染时。
 */
export function composePreviewDocument(html: string, runtimeSource: string): string {
  const injection = `<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}"><script>${safeRuntimeSource(runtimeSource)}</script>`;

  const headMatch = /<head\b[^>]*>/i.exec(html);
  if (headMatch && headMatch.index !== undefined) {
    const insertAt = headMatch.index + headMatch[0].length;
    return `${html.slice(0, insertAt)}${injection}${html.slice(insertAt)}`;
  }

  const htmlMatch = /<html\b[^>]*>/i.exec(html);
  if (htmlMatch && htmlMatch.index !== undefined) {
    const insertAt = htmlMatch.index + htmlMatch[0].length;
    return `${html.slice(0, insertAt)}<head>${injection}</head>${html.slice(insertAt)}`;
  }

  return `<head>${injection}</head>${html}`;
}
