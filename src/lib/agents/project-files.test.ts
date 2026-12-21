import { describe, expect, it } from "vitest";
import type { StackId } from "@/lib/types";
import {
  editableProjectFiles,
  formatProjectFiles,
  mergeProjectFiles,
  normalizeProjectPath,
  parseGeneratedFiles,
  prepareGeneratedFiles,
} from "./project-files";

const appSource = `import { useEffect, useState } from "react";

export default function App() {
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => {
    void window.atoms.storage.get("todos").then((value) => {
      if (Array.isArray(value)) setItems(value.map(String));
    });
  }, []);
  return <main>{items.length}</main>;
}
`;

const generated = {
  "src/App.tsx": appSource,
  "src/components/Row.tsx": `export default function Row({ label }: { label: string }) {\n  return <span>{label}</span>;\n}\n`,
  "src/styles.css": "main { padding: 24px; }\n",
};

const options = { maxChars: 200_000, dataKeys: ["todos"] as const };

function codesOf(
  rawFiles: Record<string, string>,
  opts = options,
  stack: StackId = "react",
): string[] {
  return prepareGeneratedFiles(rawFiles, opts, stack).issues.map((issue) => issue.code);
}

describe("project file format", () => {
  it("round-trips file blocks and preserves multiple source files", () => {
    const output = formatProjectFiles(generated);
    const parsed = parseGeneratedFiles(output);

    expect(parsed.issues).toEqual([]);
    expect(parsed.truncated).toBe(false);
    expect(parsed.files).toEqual(generated);
    expect(parsed.files["src/components/Row.tsx"]).toContain("export default function Row");
  });

  it("tolerates headings without FILE and an outer markdown fence", () => {
    const manual = [
      "### src/App.tsx",
      "```tsx",
      "export default function App() { return <main>Hi</main>; }",
      "```",
      "### src/styles.css",
      "```css",
      "main { color: red; }",
      "```",
    ].join("\n");
    const wrapped = "```markdown\n" + manual + "\n```";
    const parsed = parseGeneratedFiles(wrapped);

    expect(Object.keys(parsed.files)).toEqual(["src/App.tsx", "src/styles.css"]);
    expect(parsed.issues).toEqual([]);
  });

  it("reports a missing closing fence as a truncated candidate", () => {
    const output = formatProjectFiles(generated);
    const parsed = parseGeneratedFiles(output.replace(/\n```\s*$/, "\n"));
    expect(parsed.truncated).toBe(true);
    expect(parsed.issues.some((issue) => issue.code === "unclosed-file-fence")).toBe(true);
  });

  it("reports duplicate paths and missing file blocks", () => {
    const duplicate = "### FILE: src/App.tsx\n```tsx\nconst a = 1;\n```\n### FILE: src/App.tsx\n```tsx\nconst a = 2;\n```";
    const duplicateParsed = parseGeneratedFiles(duplicate);
    expect(duplicateParsed.issues.some((issue) => issue.code === "duplicate-file")).toBe(true);

    const empty = parseGeneratedFiles("I could not generate an app.");
    expect(empty.files).toEqual({});
    expect(empty.issues.some((issue) => issue.code === "no-file-blocks")).toBe(true);
  });

  it("normalizes safe paths and rejects traversal", () => {
    expect(normalizeProjectPath("./src/App.tsx")).toBe("src/App.tsx");
    expect(normalizeProjectPath("src\\components\\Row.tsx")).toBe("src/components/Row.tsx");
    expect(normalizeProjectPath("../evil.tsx")).toBeNull();
    expect(normalizeProjectPath("/absolute.tsx")).toBeNull();
  });
});

describe("project file contract", () => {
  it("accepts a valid React project and supplies fixed scaffolding", () => {
    const prepared = prepareGeneratedFiles(generated, options);
    expect(prepared.issues).toEqual([]);
    const merged = mergeProjectFiles(prepared.files);
    expect(merged["src/main.tsx"]).toContain('import App from "./App"');
    expect(merged["package.json"]).toContain('"react"');
    expect(Object.keys(editableProjectFiles(merged))).toContain("src/App.tsx");
  });

  it("requires App.tsx, styles.css, and a default export", () => {
    expect(codesOf({ "src/styles.css": "main {}" })).toContain("missing-app");
    expect(codesOf({ "src/App.tsx": appSource })).toContain("missing-styles");
    expect(
      codesOf({
        "src/App.tsx": "export function App() { return null; }",
        "src/styles.css": "main {}",
      }),
    ).toContain("missing-default-export");
  });

  it("ignores generated scaffold files", () => {
    const prepared = prepareGeneratedFiles(
      { ...generated, "package.json": '{"name":"bad"}', "src/main.tsx": "broken" },
      options,
    );
    expect(prepared.files["package.json"]).toBeUndefined();
    expect(prepared.files["src/main.tsx"]).toBeUndefined();
    expect(prepared.issues.find((issue) => issue.code === "scaffold-file-ignored")?.severity).toBe("nit");
  });

  it("rejects traversal, unsupported files, and oversized projects", () => {
    expect(codesOf({ ...generated, "../evil.tsx": "boom" })).toContain("invalid-path");
    expect(codesOf({ ...generated, "src/App.html": "<div />" })).toContain("unsupported-file");
    expect(codesOf(generated, { ...options, maxChars: 10 })).toContain("project-too-large");
  });

  it("accepts optional-chaining and destructured window.atoms.storage access", () => {
    const optional = {
      ...generated,
      "src/App.tsx": appSource.replace("window.atoms.storage", "window.atoms?.storage"),
    };
    expect(codesOf(optional)).not.toContain("missing-storage");

    const destructured = {
      ...generated,
      "src/App.tsx": `import { useEffect } from "react";\nconst { storage } = window.atoms;\nexport default function App() {\n  useEffect(() => { void storage.get("todos"); }, []);\n  return <main />;\n}\n`,
    };
    expect(codesOf(destructured)).not.toContain("missing-storage");
  });

  it("flags square 4-column boards whose cells rely on implicit grid rows", () => {
    const badCss = ".board { display: grid; grid-template-columns: repeat(4, 1fr); aspect-ratio: 1 / 1; } .cell { padding: 8px; }";
    expect(codesOf({ ...generated, "src/styles.css": badCss })).toContain("board-row-geometry");

    const fixedRows = ".board { display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(4, 1fr); aspect-ratio: 1 / 1; } .cell { padding: 8px; }";
    expect(codesOf({ ...generated, "src/styles.css": fixedRows })).not.toContain(
      "board-row-geometry",
    );

    const squareCells = ".board { display: grid; grid-template-columns: repeat(4, 1fr); aspect-ratio: 1 / 1; } .cell { aspect-ratio: 1 / 1; padding: 8px; }";
    expect(codesOf({ ...generated, "src/styles.css": squareCells })).not.toContain(
      "board-row-geometry",
    );
  });

  it("enforces offline, sandbox, and storage constraints", () => {
    const withStorage = { ...generated };
    expect(codesOf(withStorage)).not.toContain("missing-storage");

    const network = {
      ...generated,
      "src/App.tsx": appSource + "\nfetch('/api');\n",
    };
    expect(codesOf(network)).toContain("network-api");

    const cookie = {
      ...generated,
      "src/App.tsx": appSource + "\ndocument.cookie;\n",
    };
    expect(codesOf(cookie)).toContain("cookie-access");

    const external = {
      ...generated,
      "src/styles.css": "main { background: url(https://example.com/a.png); }\n",
    };
    expect(codesOf(external)).toContain("external-url");

    const noStorage = {
      ...generated,
      "src/App.tsx": "export default function App() { return <main>Hi</main>; }",
    };
    expect(codesOf(noStorage)).toContain("missing-storage");
  });
});

const vueApp = `<script setup lang="ts">
import { ref } from "vue";

const todos = ref<string[]>([]);
void window.atoms.storage.get("todos").then((value) => {
  if (Array.isArray(value)) todos.value = value.map(String);
});
</script>

<template>
  <main>{{ todos.length }}</main>
</template>
`;

const vueGenerated = {
  "src/App.vue": vueApp,
  "src/components/Row.vue": `<template><span>Row</span></template>\n`,
  "src/styles.css": "main { padding: 24px; }\n",
};

describe("Vue project contract", () => {
  it("accepts a Vue SFC project and supplies fixed Vue scaffolding", () => {
    const prepared = prepareGeneratedFiles(vueGenerated, options, "vue");
    expect(prepared.issues).toEqual([]);
    const merged = mergeProjectFiles(prepared.files, "vue");
    expect(merged["package.json"]).toContain('"vue"');
    expect(merged["package.json"]).toContain('"@vitejs/plugin-vue"');
    expect(merged["index.html"]).toContain('<div id="app"></div>');
    expect(merged["src/main.ts"]).toContain('createApp(App).mount("#app")');
    expect(merged["src/vite.config.ts"]).toBeUndefined();
    expect(merged["vite.config.ts"]).toContain("@vitejs/plugin-vue");
    expect(Object.keys(editableProjectFiles(merged, "vue")).sort()).toEqual([
      "src/App.vue",
      "src/components/Row.vue",
      "src/styles.css",
    ]);
  });

  it("requires Vue App.vue, script setup TypeScript, and styles", () => {
    expect(codesOf({ "src/styles.css": "main {}" }, options, "vue")).toContain("missing-app");
    expect(codesOf({ "src/App.vue": vueApp }, options, "vue")).toContain("missing-styles");
    expect(
      codesOf(
        {
          "src/App.vue": "<template><main /></template>",
          "src/styles.css": "main {}",
        },
        options,
        "vue",
      ),
    ).toContain("invalid-vue-sfc");
    expect(
      codesOf(
        {
          "src/App.vue": '<script setup lang="ts">const x = 1;</script><template><main /></template>',
          "src/styles.css": "main {}",
        },
        options,
        "vue",
      ),
    ).not.toContain("invalid-vue-sfc");
  });

  it("rejects React files and unsafe imports for Vue validation", () => {
    expect(codesOf({ ...vueGenerated, "src/App.tsx": appSource }, options, "vue")).toContain(
      "unsupported-file",
    );
    expect(
      codesOf(
        {
          ...vueGenerated,
          "src/App.vue": vueApp.replace('import { ref } from "vue";', 'import React from "react";'),
        },
        options,
        "vue",
      ),
    ).toContain("unsupported-import");
  });

  it("ignores generated Vue scaffold files", () => {
    const prepared = prepareGeneratedFiles(
      { ...vueGenerated, "package.json": "{}", "src/main.ts": "broken" },
      options,
      "vue",
    );
    expect(prepared.files["package.json"]).toBeUndefined();
    expect(prepared.files["src/main.ts"]).toBeUndefined();
    expect(
      prepared.issues.find((issue) => issue.code === "scaffold-file-ignored")?.severity,
    ).toBe("nit");
  });

  it("scans Vue templates and scripts for network and storage violations", () => {
    const badVue = {
      ...vueGenerated,
      "src/App.vue": `<script setup lang="ts">const x = fetch("https://evil.test");</script>
<template><main /></template>`,
    };
    const codes = codesOf(badVue, options, "vue");
    expect(codes).toContain("network-api");
    expect(codes).toContain("external-url");
    expect(codes).toContain("missing-storage");

    const local = {
      ...vueGenerated,
      "src/App.vue": vueApp.replace("window.atoms.storage", "localStorage"),
    };
    expect(codesOf(local, options, "vue")).toContain("browser-storage");
  });

  it("checks board geometry inside Vue scoped styles", () => {
    const vueWithBadBoard = {
      ...vueGenerated,
      "src/App.vue": `${vueApp}<style scoped>.board { display: grid; grid-template-columns: repeat(4, 1fr); aspect-ratio: 1 / 1; } .cell { padding: 8px; }</style>`,
    };
    expect(codesOf(vueWithBadBoard, options, "vue")).toContain("board-row-geometry");
  });
});
