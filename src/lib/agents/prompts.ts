import type { LlmMessage } from "./gateway";
import type { ProjectPlan } from "./schemas";
import type { QaIssue } from "@/lib/types";

export interface PlanPromptInput {
  userPrompt: string;
  brief: ProjectPlan | null;
  currentVersion: { number: number; summary: string } | null;
}

export interface BuildPromptInput {
  userPrompt: string;
  plan: ProjectPlan;
  currentVersion: { number: number; summary: string; html: string } | null;
  repair?: {
    candidateHtml: string;
    issues: QaIssue[];
    attempt: number;
    /** The previous candidate was cut off by the model's output-token limit. */
    truncated?: boolean;
  };
}

export interface ReviewPromptInput {
  userPrompt: string;
  plan: ProjectPlan;
  html: string;
}

const PLAN_SYSTEM = `You are bili, Team Lead and product planner for Atoms Demo.
Your job is to turn a user's app request into a concrete, minimal plan for ONE self-contained web application that can be generated as a single HTML file and delivered in one pass.

Important constraints:
- The app will run as a single self-contained HTML document with inline CSS and JavaScript. It cannot load frameworks, npm packages, external scripts, external fonts, external images, or a real backend.
- Persistent data must be stored through window.atoms.storage, an asynchronous key/value API available inside the preview. Data keys are simple identifiers such as "todos" or "settings".
- Plan only work that fits in one session and one HTML file. Avoid over-scoping.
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

const BUILD_SYSTEM = `You are william, the engineer on Atoms Demo. You write complete, working, polished applications as a single self-contained HTML document.

Output contract:
- Return ONLY one complete HTML document. Start with <!DOCTYPE html> and end with </html>. No markdown fences, no explanations, no extra text.
- Use semantic HTML, inline CSS in <style>, and inline JavaScript in <script>.
- The document must work offline and fully self-contained: NO external URLs or remote resources anywhere. Do not use <script src>, external stylesheets, web fonts, remote images, @import, or URL-based CSS resources. Use CSS gradients, inline SVG and emoji for visuals.
- Runtime sandbox rules: do NOT use fetch, XMLHttpRequest, WebSocket, EventSource, localStorage, sessionStorage, indexedDB, document.cookie, eval, new Function, alert, confirm, prompt, or iframes. Do not attempt to access the parent window, cookies, or other origins.
- Persistent state: use window.atoms.storage. It exposes asynchronous methods get(key), set(key, value), remove(key), and keys(). Values round-trip as JSON. get returns null when a key is missing. Example:
    const saved = await window.atoms.storage.get("todos");
    await window.atoms.storage.set("todos", nextItems);
  Load persisted state on startup, seed sensible defaults when it is null, and persist on every user-visible change. Handle storage failures with an inline error state instead of crashing.
- The application must be polished and usable: clear hierarchy, intentional visual style, responsive layout (usable at 390px and desktop widths), readable contrast, keyboard-operable controls, visible focus states, labels for inputs, and sensible empty/loading/error states.
- Use realistic seed content, not lorem ipsum. Do not use browser-native dialogs. Respect prefers-reduced-motion for animations.
- The whole document must fit within one model response. When the feature set is large, favor compact code and fewer decorative extras; never omit required features, closing tags, or the closing </html>. The design should feel like a thoughtful product, not a generic template.
- Use the same language as the user's request for visible UI copy (Chinese by default).
- You may make small sensible product decisions inside the plan, but do not add unrelated features.`;

const REVIEW_SYSTEM = `You are neve, the independent QA engineer on Atoms Demo. You review a generated single-file web application before it is delivered.

Your job:
- Compare the application against the original user request and every acceptance criterion from bili's plan.
- Look for concrete functional defects: missing or broken features, wrong interactions, state that will not persist, runtime errors, incomplete flows, and content that contradicts the request.
- The app runs in a sandboxed iframe with inline scripts/styles only. External network access, external assets, browser storage, cookie access, native dialogs, and dynamic code execution are not available. Rules already check some of these; focus on what a user would actually experience.
- Do not report subjective aesthetic preferences, speculative concerns, or minor copy choices as blocking. Use severity "nit" for optional polish.
- A blocking issue must be something the user would reasonably call a bug or a missed requirement.

Rules:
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
    { role: "system", content: PLAN_SYSTEM },
    { role: "user", content: context.join("\n\n") },
  ];
}

export function buildBuildMessages(input: BuildPromptInput): LlmMessage[] {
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
        "The previous candidate was cut off because it exceeded the output-token limit; it is incomplete. Your next response must be a COMPLETE, more compact version of the whole application. Preserve the requested features and existing behavior, but reduce non-essential markup, comments, and repeated CSS so the document properly ends with </html>.",
      );
    }
    parts.push(
      `Previous candidate HTML:\n<html_document>\n${input.repair.candidateHtml}\n</html_document>`,
    );
    parts.push(
      "Return the FULL corrected HTML document only. Preserve all working features and persistent data keys unless a fix requires changing one.",
    );
  } else if (input.currentVersion) {
    parts.push(
      `This is an iteration of v${input.currentVersion.number} (${input.currentVersion.summary}). Preserve all features that the request does not ask to change, and keep existing persistent data compatible.\n\nCurrent HTML:\n<html_document>\n${input.currentVersion.html}\n</html_document>`,
    );
    parts.push("Return the FULL updated HTML document only.");
  } else {
    parts.push("Build the application from scratch and return the FULL HTML document only.");
  }

  return [
    { role: "system", content: BUILD_SYSTEM },
    { role: "user", content: parts.join("\n\n") },
  ];
}

export function buildReviewMessages(input: ReviewPromptInput): LlmMessage[] {
  return [
    { role: "system", content: REVIEW_SYSTEM },
    {
      role: "user",
      content: [
        `Original user request:\n${input.userPrompt}`,
        `bili's plan:\n${formatPlan(input.plan)}`,
        `Candidate HTML:\n<html_document>\n${input.html}\n</html_document>`,
        "Return only the JSON review described in the system instructions.",
      ].join("\n\n"),
    },
  ];
}
