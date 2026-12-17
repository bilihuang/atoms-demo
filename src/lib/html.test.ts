import { describe, expect, it } from "vitest";
import { extractHtmlDocument, validateHtmlCandidate } from "./html";

const validHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>Demo</title></head>
<body>
  <main><h1>你好</h1></main>
  <script>
    async function load() { const data = await window.atoms.storage.get("todos"); console.log(data); }
    load();
  </script>
</body>
</html>`;

describe("extractHtmlDocument", () => {
  it("extracts a plain HTML document", () => {
    expect(extractHtmlDocument(validHtml)).toBe(validHtml);
  });

  it("extracts an html block from an explanation with a markdown fence", () => {
    const raw = `Here is your app:\n\n\`\`\`html\n${validHtml}\n\`\`\`\n\nEnjoy!`;
    expect(extractHtmlDocument(raw)).toBe(validHtml);
  });

  it("handles an unlabeled fenced block", () => {
    const raw = `\`\`\`\n${validHtml}\n\`\`\``;
    expect(extractHtmlDocument(raw)).toBe(validHtml);
  });

  it("returns null when no HTML document exists", () => {
    expect(extractHtmlDocument("I could not generate an app.")).toBeNull();
    expect(extractHtmlDocument("")).toBeNull();
  });

  it("cuts trailing prose after the closing html tag", () => {
    expect(extractHtmlDocument(`${validHtml}\n\nThat should do it.`)).toBe(validHtml);
  });
});

describe("validateHtmlCandidate", () => {
  const options = { maxChars: 100_000 };

  it("accepts a valid self-contained candidate", () => {
    expect(validateHtmlCandidate(validHtml, { ...options, dataKeys: ["todos"] })).toEqual([]);
  });

  it("reports missing html closing tag and body", () => {
    const issues = validateHtmlCandidate("<html><head></head><script>1</script>", options);
    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["missing-closing-html", "missing-body"]),
    );
    expect(issues.every((issue) => issue.severity === "blocking")).toBe(true);
  });

  it("reports external scripts and stylesheets", () => {
    const issues = validateHtmlCandidate(
      `<html><head><link rel="stylesheet" href="https://example.com/a.css"></head><body><script src="https://cdn.example.com/x.js"></script></body></html>`,
      options,
    );
    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["external-script", "external-stylesheet"]),
    );
  });

  it("reports network APIs, browser storage and cookie access in inline scripts", () => {
    const issues = validateHtmlCandidate(
      `<html><head></head><body><script>
        fetch("https://api.example.com");
        localStorage.setItem("x", "1");
        document.cookie = "x=1";
      </script></body></html>`,
      options,
    );
    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["network-api", "browser-storage", "cookie-access"]),
    );
  });

  it("treats cross-origin images and iframes as blocking", () => {
    const issues = validateHtmlCandidate(
      `<html><head></head><body><img src="https://example.com/a.png"><iframe src="https://example.com"></iframe></body></html>`,
      options,
    );
    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["external-image", "embedded-frame"]),
    );
  });

  it("requires the storage API when the plan declares data keys", () => {
    const withoutStorage = `<html><head></head><body><script>var x = 1;</script></body></html>`;
    const issues = validateHtmlCandidate(withoutStorage, { ...options, dataKeys: ["todos"] });
    expect(issues.some((issue) => issue.code === "missing-storage")).toBe(true);
  });

  it("does not require storage for a pure landing page", () => {
    const landing = `<html><head></head><body><h1>Hello</h1></body></html>`;
    expect(validateHtmlCandidate(landing, options)).toEqual([]);
  });

  it("reports native dialogs only as nits", () => {
    const issues = validateHtmlCandidate(
      `<html><head></head><body><script>alert("done");</script></body></html>`,
      options,
    );
    const dialog = issues.find((issue) => issue.code === "native-dialog");
    expect(dialog?.severity).toBe("nit");
  });

  it("enforces the maximum document size", () => {
    const issues = validateHtmlCandidate(validHtml, { maxChars: 50 });
    expect(issues.some((issue) => issue.code === "too-large")).toBe(true);
  });
});
