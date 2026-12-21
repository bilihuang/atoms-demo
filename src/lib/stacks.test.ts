import { describe, expect, it } from "vitest";
import { inferStackFromPrompt } from "./stacks";

describe("inferStackFromPrompt", () => {
  it.each([
    ["做一个待办应用", "react"],
    ["用 Vue 3 做一个待办应用", "vue"],
    ["请用 Vue.js 实现一个花园计划本", "vue"],
    ["做一个 Vue3 待办应用", "vue"],
    ["使用 React 19 做一个看板", "react"],
    ["不要用 Vue，用 React 做", "react"],
    ["用 Vue 做，不要用 React", "vue"],
    ["React 版本改成 Vue 版本后继续开发", "vue"],
    ["用 React 实现，Vue 风格只做参考", "react"],
    ["React 或 Vue 都可以", "react"],
    ["不要使用 Vue", "react"],
  ] as const)("%s → %s", (prompt, expected) => {
    expect(inferStackFromPrompt(prompt)).toBe(expected);
  });
});
