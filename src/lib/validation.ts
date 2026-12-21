import { z } from "zod";

export function createPromptSchema(maxChars: number) {
  return z.object({
    prompt: z
      .string({
        error: "请输入你想构建的应用描述",
      })
      .trim()
      .min(1, "请输入你想构建的应用描述")
      .max(maxChars, `描述不能超过 ${maxChars} 个字符`),
  });
}

export const retryBodySchema = z.object({}).strict().optional();

export const kvSetBodySchema = z.object({
  key: z.unknown(),
  value: z.unknown(),
});

export function isSlug(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{12,64}$/.test(value);
}
