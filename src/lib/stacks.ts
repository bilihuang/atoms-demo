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
