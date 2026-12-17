import { describe, expect, it } from "vitest";
import { PREVIEW_CSP, PREVIEW_SANDBOX, composePreviewDocument } from "./preview";

const runtime = "/* runtime */ window.__test = true;";
const app = `<html><head><title>App</title></head><body><script id="app">render()</script></body></html>`;

describe("composePreviewDocument", () => {
  it("injects the CSP and runtime before application scripts", () => {
    const doc = composePreviewDocument(app, runtime);
    const cspIndex = doc.indexOf("Content-Security-Policy");
    const runtimeIndex = doc.indexOf(runtime);
    const appScriptIndex = doc.indexOf('id="app"');
    expect(cspIndex).toBeGreaterThan(-1);
    expect(runtimeIndex).toBeGreaterThan(cspIndex);
    expect(appScriptIndex).toBeGreaterThan(runtimeIndex);
    expect(doc).toContain(PREVIEW_CSP);
  });

  it("adds a head element when the document has none", () => {
    const doc = composePreviewDocument(`<html><body><p>hi</p></body></html>`, runtime);
    expect(doc).toContain(`<head><meta http-equiv="Content-Security-Policy"`);
    expect(doc.indexOf(runtime)).toBeLessThan(doc.indexOf("<body>"));
  });

  it("escapes a closing script tag in the injected runtime", () => {
    const doc = composePreviewDocument(app, "var x = '</script>';");
    expect(doc).not.toContain("var x = '</script>';");
    expect(doc).toContain("<\\/script>");
  });

  it("blocks network access and same-origin privileges", () => {
    expect(PREVIEW_CSP).toContain("connect-src 'none'");
    expect(PREVIEW_CSP).toContain("script-src 'unsafe-inline'");
    expect(PREVIEW_SANDBOX).not.toContain("allow-same-origin");
    expect(PREVIEW_SANDBOX).not.toContain("allow-top-navigation");
  });
});
