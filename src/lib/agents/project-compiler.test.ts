import { describe, expect, it } from "vitest";
import { compileProject } from "./project-compiler";
import { mergeProjectFiles } from "./project-files";

const files = {
  "src/App.tsx": `import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);
  return <main><h1>Scale test</h1><button onClick={() => setCount(count + 1)}>{count}</button></main>;
}
`,
  "src/styles.css": "main { padding: 24px; color: #123; } h1 { font-size: 28px; }\n",
};

describe("compileProject", () => {
  it("bundles React, CSS, and the generated source into self-contained HTML", async () => {
    const result = await compileProject({
      files: mergeProjectFiles(files),
      title: "测试应用 <demo>",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.preview.html).toContain('<div id="root"></div>');
    expect(result.preview.html).toContain("<title>测试应用 &lt;demo&gt;</title>");
    expect(result.preview.html).toContain("<style>");
    expect(result.preview.html).toContain("Scale test");
    expect(result.preview.jsBytes).toBeGreaterThan(10_000);
    expect(result.preview.cssBytes).toBeGreaterThan(0);
    expect(result.preview.html).not.toContain("<script src=");
    expect(result.preview.html).not.toContain("<link");
  });

  it("rejects imports beyond the supported React packages", async () => {
    const result = await compileProject({
      files: mergeProjectFiles({
        ...files,
        "src/App.tsx": `import x from "left-pad";\nexport default function App() { return <main>{String(x)}</main>; }`,
      }),
      title: "Bad imports",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0]?.title).toContain("编译失败");
    expect(result.issues[0]?.detail).toContain("left-pad");
  });

  it("reports JSX/TypeScript syntax errors", async () => {
    const result = await compileProject({
      files: mergeProjectFiles({
        ...files,
        "src/App.tsx": "export default function App() { return <main><div></main>; }",
      }),
      title: "Syntax error",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0]?.severity).toBe("blocking");
  });
});

const vueFiles = {
  "src/App.vue": `<script setup lang="ts">
import { ref } from "vue";

const count = ref(0);
</script>

<template>
  <main class="vue-counter">
    <h1>Vue preview</h1>
    <button type="button" @click="count++">Count {{ count }}</button>
  </main>
</template>

<style scoped>
.vue-counter { padding: 24px; color: #123; }
</style>
`,
  "src/styles.css": "body { margin: 0; }\n",
};

describe("compileProject for Vue", () => {
  it("bundles a Vue SFC and scoped CSS into self-contained HTML", async () => {
    const result = await compileProject({
      files: mergeProjectFiles(vueFiles, "vue"),
      title: "Vue 测试 <demo>",
      stack: "vue",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.preview.html).toContain('<div id="app"></div>');
    expect(result.preview.html).toContain("<title>Vue 测试 &lt;demo&gt;</title>");
    expect(result.preview.html).toContain("Vue preview");
    expect(result.preview.html).toContain("vue-counter");
    expect(result.preview.html).toContain("<style>");
    expect(result.preview.cssBytes).toBeGreaterThan(0);
    expect(result.preview.html).not.toContain('<script src=');
    expect(result.preview.html).not.toContain("<link");
  });

  it("rejects imports beyond Vue", async () => {
    const result = await compileProject({
      files: mergeProjectFiles(
        {
          ...vueFiles,
          "src/App.vue": `<script setup lang="ts">
import x from "left-pad";
</script>
<template><main>{{ String(x) }}</main></template>`,
        },
        "vue",
      ),
      title: "Bad Vue imports",
      stack: "vue",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0]?.title).toContain("Vue");
    expect(result.issues[0]?.detail).toContain("left-pad");
  });

  it("reports Vue template syntax errors", async () => {
    const result = await compileProject({
      files: mergeProjectFiles(
        {
          ...vueFiles,
          "src/App.vue": '<template><main><div></main></template>',
        },
        "vue",
      ),
      title: "Bad Vue template",
      stack: "vue",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0]?.severity).toBe("blocking");
    expect(result.issues[0]?.title).toContain("Vue");
  });
});
