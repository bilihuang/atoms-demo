import type { LlmMessage } from "./gateway";
import type { ProjectPlan } from "./schemas";
import {
  editableProjectFiles,
  formatProjectFiles,
  getFrontendStack,
} from "./project-files";
import type { ProjectFiles, QaIssue, StackId } from "@/lib/types";

export interface PlanPromptInput {
  userPrompt: string;
  stack: StackId;
  brief: ProjectPlan | null;
  currentVersion: { number: number; summary: string } | null;
}

export interface BuildPromptInput {
  userPrompt: string;
  stack: StackId;
  plan: ProjectPlan;
  currentVersion: { number: number; summary: string; files: ProjectFiles | null } | null;
  repair?: {
    candidateOutput: string;
    issues: QaIssue[];
    attempt: number;
    /** The previous candidate was cut off by the model's output-token limit. */
    truncated?: boolean;
  };
}

export interface ReviewPromptInput {
  userPrompt: string;
  stack: StackId;
  plan: ProjectPlan;
  files: ProjectFiles;
}

const FILE_FORMAT_EXAMPLES: Record<StackId, string> = {
  react: [
    "### FILE: src/App.tsx",
    "```tsx",
    "export default function App() { ... }",
    "```",
    "",
    "### FILE: src/styles.css",
    "```css",
    "/* styles */",
    "```",
  ].join("\n"),
  vue: [
    "### FILE: src/App.vue",
    "```vue",
    '<script setup lang="ts">',
    "// Vue 3 Composition API",
    "</script>",
    "",
    "<template>",
    "  <main>...</main>",
    "</template>",
    "```",
    "",
    "### FILE: src/styles.css",
    "```css",
    "/* styles */",
    "```",
  ].join("\n"),
};

const BUILD_STRUCTURES: Record<StackId, string> = {
  react: `- The platform provides these fixed files (DO NOT output them): package.json, index.html, vite.config.ts, tsconfig.json, src/main.tsx, src/vite-env.d.ts, src/atoms-runtime.d.ts, README.md, .gitignore.
- src/main.tsx imports App as a default export from "./App", imports "./styles.css", and renders <StrictMode><App /></StrictMode> into #root.
- You MUST generate src/App.tsx and src/styles.css. You may generate additional .tsx, .ts, or .css files under src/ (for example src/components/Header.tsx or src/hooks/useTodos.ts).
- Write components with default exports when appropriate. Use TypeScript types and React 19 function components and hooks.
- Use only imports from "react", "react-dom", "react-dom/client", React's "react/jsx-runtime" if needed, and relative project files. Do NOT import any other npm package (including lucide-react, framer-motion, clsx, etc.). Use inline SVG or CSS for icons and visual assets.`,
  vue: `- The platform provides these fixed files (DO NOT output them): package.json, index.html, vite.config.ts, tsconfig.json, src/main.ts, src/vite-env.d.ts, src/atoms-runtime.d.ts, README.md, .gitignore.
- src/main.ts imports App from "./App.vue", imports "./styles.css", and mounts it with createApp(App).mount("#app") into #app.
- You MUST generate src/App.vue and src/styles.css. You may generate additional .vue, .ts, or .css files under src/ (for example src/components/TodoRow.vue or src/composables/useTodos.ts).
- src/App.vue MUST be a Vue single-file component containing <template> and <script setup lang="ts">. Use Vue 3 Composition API (ref, computed, watch, onMounted, etc.) and TypeScript types. Import local SFCs with their explicit .vue extension (for example ./components/TodoRow.vue).
- Use only imports from "vue" and relative project files. Do NOT import React, Vue Router, Pinia, or any other npm package. Use inline SVG or CSS for icons and visual assets.
- Pass plain JSON data to window.atoms.storage (for example, snapshot todos.value with .map(...)), not a Vue ref object or reactive Proxy; storage values round-trip as JSON.`,
};

const REVIEW_PLATFORMS: Record<StackId, string> = {
  react: `- The app is compiled and runs in a sandboxed iframe with inline scripts/styles only. External network access, external assets, browser storage, cookie access, native dialogs, and dynamic code execution are not available. Only React and React DOM may be imported; no other packages are available.
- The platform provides package.json, index.html, vite.config.ts, tsconfig.json, src/main.tsx, and runtime type declarations. src/main.tsx imports App from "./App" and imports "./styles.css". Do not ask for extra configuration files.`,
  vue: `- The app is compiled and runs in a sandboxed iframe with inline scripts/styles only. External network access, external assets, browser storage, cookie access, native dialogs, and dynamic code execution are not available. Only Vue may be imported; no Vue Router, Pinia, React, or other packages are available.
- The platform provides package.json, index.html, vite.config.ts, tsconfig.json, src/main.ts, and runtime type declarations. src/main.ts imports App from "./App.vue" and imports "./styles.css". Do not ask for extra configuration files.`,
};

const REVIEW_STACK_CHECKS: Record<StackId, string> = {
  react: "",
  vue: `
Vue component checks:
- src/App.vue MUST contain <template> and <script setup lang="ts">; verify the template handles the same states as the script and does not use React APIs.
- Check Vue reactivity carefully: .value is required for refs in script, templates auto-unwrap refs, computed/derived values are not duplicated as stale state, and watch/event cleanup is correct.
- Verify component imports resolve, props/emits are declared correctly, v-for entries have stable keys, and form controls have labels and working event handlers.
- Imports MUST be only "vue" or relative project files; flag Vue Router, Pinia, React, other npm packages, or missing required files as blocking.`,
};

const COMMON_BUILD_RUNTIME = `Runtime and data constraints:
- The preview runs offline inside a sandboxed iframe with a strict CSP. Do NOT use fetch, XMLHttpRequest, WebSocket, EventSource, localStorage, sessionStorage, indexedDB, document.cookie, eval, new Function, alert, confirm, prompt, iframes, external URLs, remote images, web fonts, @import URLs, or any network resource.
- Persistent state: use window.atoms.storage. It exposes asynchronous get(key), set(key, value), remove(key), and keys(). Values round-trip as JSON. get returns null when a key is missing. Example:
    const saved = await window.atoms.storage.get("todos");
    await window.atoms.storage.set("todos", nextItems);
  Load persisted state on startup, seed sensible defaults when it is null, and persist on every user-visible change. Handle storage failures with an inline error state instead of crashing.
- No Node.js APIs; this is browser-only code.`;

const COMMON_QUALITY = `Quality bar:
- The app must be polished and usable: clear hierarchy, intentional visual style, responsive layout (usable at 390px and desktop widths), readable contrast, keyboard-operable controls, visible focus states, labels for inputs, and sensible empty/loading/error states.
- Use realistic seed content, not lorem ipsum. Do not use browser-native dialogs. Respect prefers-reduced-motion for animations.
- Keep the code compact and within the model output budget. Prefer a few focused components over dozens of tiny files. Never omit required files, closing code fences, or important behavior.
- Use the same language as the user's request for visible UI copy (Chinese by default).
- You may make small sensible product decisions inside the plan, but do not add unrelated features.`;

const COMMON_BOARD_RULES = `Board and puzzle games (including 2048):
- Compute a pure move result first. Compare scalar tile positions/values (or stable tile IDs) to detect whether anything actually moved. If no tile changed, return the previous board/state without spawning a tile, changing the score, or changing the status. Never treat two empty cells as a change.
- Spawn exactly one new tile only after a move that changes the board; apply that rule to initial state, restart, valid moves, and win/over overlays.
- Build the board as an explicit equal grid. For a 4x4 board, set both grid-template-columns and grid-template-rows to four equal tracks (for example repeat(4, 1fr)), and/or give cells aspect-ratio: 1 / 1. Every tile box must have identical width and height regardless of its value; never rely on implicit CSS grid rows for a square board.
- Size numerals from the tile/cell size (for example container-query units with digit-count tiers) so text fits without changing tile geometry. Avoid per-value width/height/padding, and avoid viewport units such as vw for tile numerals.
- Keep keyboard handling, touch/swipe controls, restart, scoring, win/over states, and overlays consistent with the game rules. Winning/over overlays must not silently block restart or continue actions.`;

const COMMON_REVIEW_BOARD_CHECKS = `Board and puzzle game checks (for example 2048):
- Trace the move code with a fixed board: if no tile changes position or value, a new tile MUST NOT spawn, the score MUST NOT change, and the status MUST NOT change. Empty-to-empty cells must not count as movement.
- Verify all cells/tile boxes are the same size: explicit equal row and column tracks, or square cells with aspect-ratio. Flag missing grid-template-rows/aspect-ratio when a square 4-column board relies on implicit rows, and flag undefined CSS variables or per-value geometry.
- Check numeral sizing stays inside the tile (container-relative or consistent digit tiers), tile boxes stay square, and overlays do not block required restart/continue controls.
- Verify initial spawn, one spawn per valid move, merge-once rule, score, restart, win/lose, and storage behavior.`;

const COMMON_REVIEW_RULES = `Rules:
- Return ONLY a JSON object. No markdown fences and no commentary.
- "verdict" is "fix" only when at least one issue has severity "blocking"; otherwise use "pass".
- Include at most 5 issues. Each issue has severity ("blocking" or "nit"), a short title, a concrete detail, and optionally the acceptance criterion it violates.
- If the app is acceptable, return verdict "pass" with no blocking issues.

JSON shape:
{
  "verdict": "pass" | "fix",
  "issues": [{"severity": "blocking" | "nit", "title": "…", "detail": "…", "requirement": "optional acceptance criterion"}],
  "summary": "one short sentence"
}`;

function planSystemPrompt(stack: StackId): string {
  const stackTitle = stack === "vue" ? "Vue 3" : "React";
  const platform =
    stack === "vue"
      ? "The generated project is a Vite + Vue 3 + TypeScript app. The platform provides package.json, index.html, vite.config.ts, tsconfig.json, src/main.ts, and runtime type declarations. Only Vue is available; no Vue Router, Pinia, other npm dependencies, Tailwind, icon libraries, or real backend."
      : "The generated project is a Vite + React + TypeScript app. The platform provides package.json, index.html, vite.config.ts, tsconfig.json, src/main.tsx, and runtime type declarations. Only React and React DOM are available; there are no other npm dependencies, no Tailwind, no icon libraries, and no real backend.";
  return `You are bili, Team Lead and product planner for Atoms Demo.
Your job is to turn a user's app request into a concrete, minimal plan for ONE small ${stackTitle} + TypeScript web application that will be built as a Vite project and previewed inside a sandbox.

Important constraints:
- ${platform}
- The preview runs offline in a sandboxed iframe. Generated code cannot use external scripts, stylesheets, fonts, images, network requests, browser localStorage/sessionStorage, cookies, or dynamic code execution.
- Persistent data must be stored through window.atoms.storage, an asynchronous key/value API available inside the preview. Data keys are simple identifiers such as "todos" or "settings".
- Plan only work that fits in a compact single-page app with a handful of source files. Avoid multi-page routing, authentication, or backend features.
- For board or puzzle games (for example 2048), include explicit acceptance criteria for: a move that leaves the board unchanged spawns no new tile and does not change the score; every cell/tile has the same square geometry; and restart/win/lose states work.
- For a new project, return a short, descriptive title. For an iteration, keep the same project and plan only the requested change.
- On an iteration, preserve all existing features unless the user explicitly asks to remove them. The summary must describe the app after the change, and acceptance/dataKeys must be the complete updated set, not only the delta.
- Write visible product copy in the same language as the user's request (Chinese by default).
- Return ONLY a JSON object, no markdown fences and no commentary.

JSON shape:
{
  "title": "short project title (required for a new project, optional for an iteration)",
  "summary": "one paragraph describing the app after this change",
  "planSteps": [{"title": "short step", "detail": "what will be implemented"}],
  "acceptance": ["testable acceptance criterion", "..."],
  "dataKeys": ["simple_data_key"]
}
Keep title within 80 characters, summary within 600 characters, 2-6 planSteps, 2-6 acceptance criteria, and 0-10 dataKeys. Acceptance criteria must be concrete and testable from the UI.`;
}

function buildSystemPrompt(stack: StackId): string {
  const stackDef = getFrontendStack(stack);
  const stackTitle = stack === "vue" ? "Vue 3" : "React";
  return `You are william, the engineer on Atoms Demo. You write complete, working, polished applications as a Vite + ${stackTitle} + TypeScript project.

Project structure:
${BUILD_STRUCTURES[stack]}

${COMMON_BUILD_RUNTIME}

${COMMON_QUALITY}

${COMMON_BOARD_RULES}

Output format (STRICT):
For EVERY editable file, output exactly one file block:
### FILE: <relative path>
<fence open with optional language>
<complete file content>
<fence close>
Use triple backticks. Example:

${FILE_FORMAT_EXAMPLES[stack]}

Rules for output:
- Output ONLY file blocks. Do not write explanations, preamble, trailing commentary, or a single outer code fence around the whole response.
- Do not output the fixed scaffold files listed above. Output all editable source files you want to keep; do not use "..." or omit files.
- Every code fence must be closed. On an iteration or repair, return the FULL updated set of editable source files, preserving unchanged features.
- When a request or repair issue calls for a change, update all affected files; do not leave stale imports or dead files.
- Start with ${stackDef.defaultFile} and always include src/styles.css.`;
}

function reviewSystemPrompt(stack: StackId): string {
  const stackTitle = stack === "vue" ? "Vue 3" : "React";
  return `You are neve, the independent QA engineer on Atoms Demo. You review a generated Vite + ${stackTitle} + TypeScript web application before it is delivered.

Your job:
- Compare the application source against the original user request and every acceptance criterion from bili's plan.
- Look for concrete functional defects: missing or broken features, wrong interactions, state that will not persist, runtime errors, incomplete flows, and content that contradicts the request.
${REVIEW_PLATFORMS[stack]}
- Do not report subjective aesthetic preferences, speculative concerns, or minor copy choices as blocking. Use severity "nit" for optional polish.
- A blocking issue must be something the user would reasonably call a bug or a missed requirement.
${REVIEW_STACK_CHECKS[stack]}

${COMMON_REVIEW_BOARD_CHECKS}

${COMMON_REVIEW_RULES}`;
}

function formatPlan(plan: ProjectPlan): string {
  const lines = [
    `Summary: ${plan.summary}`,
    "Plan steps:",
    ...plan.planSteps.map((step, index) => `  ${index + 1}. ${step.title}${step.detail ? ` — ${step.detail}` : ""}`),
    "Acceptance criteria:",
    ...plan.acceptance.map((item, index) => `  ${index + 1}. ${item}`),
    `Persistent data keys: ${plan.dataKeys.length > 0 ? plan.dataKeys.join(", ") : "(none)"}`,
  ];
  return lines.join("\n");
}

function formatIssues(issues: QaIssue[]): string {
  return issues
    .map(
      (issue, index) =>
        `${index + 1}. [${issue.severity}] ${issue.title}\n   ${issue.detail}${
          issue.requirement ? `\n   Violates: ${issue.requirement}` : ""
        }`,
    )
    .join("\n");
}

export function buildPlanMessages(input: PlanPromptInput): LlmMessage[] {
  const context: string[] = [];
  if (input.brief) {
    context.push("This is an iteration of an existing project. Existing brief:", formatPlan(input.brief));
  } else {
    context.push("This is a new project.");
  }
  if (input.currentVersion) {
    context.push(
      `Current delivered version: v${input.currentVersion.number} — ${input.currentVersion.summary}`,
    );
  }
  context.push(`User request:\n${input.userPrompt}`);
  context.push("Return only the JSON plan described in the system instructions.");

  return [
    { role: "system", content: planSystemPrompt(input.stack) },
    { role: "user", content: context.join("\n\n") },
  ];
}

export function buildBuildMessages(input: BuildPromptInput): LlmMessage[] {
  const stackDef = getFrontendStack(input.stack);
  const parts: string[] = [];
  parts.push(input.repair ? "REPAIR REQUEST" : "BUILD REQUEST");
  parts.push(`Original user request:\n${input.userPrompt}`);
  parts.push(`bili's plan:\n${formatPlan(input.plan)}`);

  if (input.repair) {
    parts.push(
      `neve found blocking issues in the previous candidate (repair attempt ${input.repair.attempt}). Fix only these issues and any nits you can address without regressions:\n${formatIssues(input.repair.issues)}`,
    );
    if (input.repair.truncated) {
      parts.push(
        "The previous output was cut off because it exceeded the output-token limit; it is incomplete. Your next response must be a COMPLETE, more compact set of files. Preserve the requested features and existing behavior, reduce non-essential markup, comments, and repeated CSS, and close every code fence.",
      );
    }
    parts.push(
      `Previous candidate output:\n<project_output>\n${input.repair.candidateOutput}\n</project_output>`,
    );
    parts.push(
      "Return the FULL corrected editable source files in the required file-block format. Preserve all working features and persistent data keys unless a fix requires changing one.",
    );
  } else if (input.currentVersion) {
    const currentFiles = input.currentVersion.files
      ? editableProjectFiles(input.currentVersion.files, input.stack)
      : null;
    if (currentFiles && Object.keys(currentFiles).length > 0) {
      parts.push(
        `This is an iteration of v${input.currentVersion.number} (${input.currentVersion.summary}). Preserve all features that the request does not ask to change, and keep existing persistent data compatible.\n\nCurrent editable source files:\n<project_files>\n${formatProjectFiles(currentFiles)}\n</project_files>`,
      );
    } else {
      parts.push(
        `This is an iteration of v${input.currentVersion.number} (${input.currentVersion.summary}). The previous version is a legacy single-file HTML application and has no ${stackDef.label} source files to reuse. Rebuild the app as a ${stackDef.label} project from bili's plan and the user's request, preserving the features described in the plan and summary.`,
      );
    }
    parts.push("Return the FULL updated editable source files in the required file-block format.");
  } else {
    parts.push("Build the application from scratch and return the FULL editable source files in the required file-block format.");
  }

  return [
    { role: "system", content: buildSystemPrompt(input.stack) },
    { role: "user", content: parts.join("\n\n") },
  ];
}

export function buildReviewMessages(input: ReviewPromptInput): LlmMessage[] {
  const stackDef = getFrontendStack(input.stack);
  return [
    { role: "system", content: reviewSystemPrompt(input.stack) },
    {
      role: "user",
      content: [
        `Original user request:\n${input.userPrompt}`,
        `bili's plan:\n${formatPlan(input.plan)}`,
        `Candidate ${stackDef.label} source files:\n<project_files>\n${formatProjectFiles(editableProjectFiles(input.files, input.stack))}\n</project_files>`,
        "Return only the JSON review described in the system instructions.",
      ].join("\n\n"),
    },
  ];
}
