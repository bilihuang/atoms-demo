import type { StackId } from "@/lib/types";

/** Client-safe labels for the two supported frontend stacks. */
export const FRONTEND_STACK_IDS = ["react", "vue"] as const satisfies readonly StackId[];

export const FRONTEND_STACK_OPTIONS: ReadonlyArray<{
  id: StackId;
  label: string;
  projectLabel: string;
}> = [
  { id: "react", label: "React", projectLabel: "React 工程" },
  { id: "vue", label: "Vue", projectLabel: "Vue 工程" },
];

const DEFAULT_CODE_FILES: Record<StackId, string> = {
  react: "src/App.tsx",
  vue: "src/App.vue",
};

export function getStackLabel(stack: StackId): string {
  return FRONTEND_STACK_OPTIONS.find((option) => option.id === stack)?.label ?? stack;
}

export function getStackProjectLabel(stack: StackId): string {
  return (
    FRONTEND_STACK_OPTIONS.find((option) => option.id === stack)?.projectLabel ?? "源文件"
  );
}

export function getStackDefaultCodeFile(stack: StackId): string {
  return DEFAULT_CODE_FILES[stack];
}


const STACK_MENTION_PATTERN: Record<StackId, RegExp> = {
  react: /\breact(?:\.js|js)?\b/gi,
  vue: /\bvue(?:\.js|js|\s*3)?\b/gi,
};

// Negation applies to the adjacent mention: "不要用 Vue" is not a request
// for Vue. Keep the edge heuristic deliberately small and predictable.
const NEGATED_BEFORE =
  /(?:不(?:要|用|使用|考虑|建议|选择|选)|不需要|别(?:用|使用|选)?|而非|而不是|并非|避免|not\s+(?:use|using|choose)|without|avoid|don['’]t\s+use)(?:用|使用)?$/i;
const SWITCH_BEFORE =
  /(?:改成|换成|改用|转成|转为|转换为|迁移到|换到|切换成|切换为|switch\s+to|convert\s+to|move\s+to)(?:用|使用)?$/i;
const DIRECT_USE_BEFORE =
  /(?:用|使用|基于|采用|选择|指定|以|with|using|built\s+with|stack\s*[:：]?)$/i;

interface StackMention {
  stack: StackId;
  index: number;
  negated: boolean;
  switchedTo: boolean;
  directed: boolean;
}

function precedingContext(prompt: string, index: number): string {
  return prompt
    .slice(Math.max(0, index - 28), index)
    .toLowerCase()
    .replace(/[\s，,。.;；:：!?！？、]+$/, "");
}

function stackMentions(prompt: string): StackMention[] {
  const mentions: StackMention[] = [];
  for (const stack of FRONTEND_STACK_IDS) {
    const pattern = STACK_MENTION_PATTERN[stack];
    pattern.lastIndex = 0;
    for (const match of prompt.matchAll(pattern)) {
      const context = precedingContext(prompt, match.index ?? 0);
      mentions.push({
        stack,
        index: match.index ?? 0,
        negated: NEGATED_BEFORE.test(context),
        switchedTo: SWITCH_BEFORE.test(context),
        directed: DIRECT_USE_BEFORE.test(context),
      });
    }
  }
  return mentions.sort((left, right) => left.index - right.index);
}

/**
 * Pick a stack from a natural-language request at project creation time.
 * Unspecified or mixed requests default to React. Stack selection is not a
 * user-facing control; it is only used when the request explicitly names a
 * supported stack. Existing projects never switch stacks after creation.
 */
export function inferStackFromPrompt(prompt: string): StackId {
  const mentions = stackMentions(prompt).filter((mention) => !mention.negated);
  const stacks = new Set(mentions.map((mention) => mention.stack));
  if (stacks.size === 1) return mentions[0]?.stack ?? "react";
  if (stacks.size === 0) return "react";

  // "把 React 改成 Vue" is explicit even though both names occur.
  const switched = mentions.filter((mention) => mention.switchedTo);
  if (switched.length > 0) return switched[switched.length - 1]?.stack ?? "react";

  // "用 Vue 实现，React 风格仅作参考" should follow the directed stack.
  const directedStacks = new Set(
    mentions.filter((mention) => mention.directed).map((mention) => mention.stack),
  );
  if (directedStacks.size === 1) {
    return mentions.find((mention) => mention.directed)?.stack ?? "react";
  }

  // Ambiguous "React 或 Vue 都行" requests fall back to the default.
  return mentions[0]?.stack ?? "react";
}
