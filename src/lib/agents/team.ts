export const AGENT_IDS = ["bili", "william", "neve"] as const;
export type AgentId = (typeof AGENT_IDS)[number];

export interface AgentProfile {
  id: AgentId;
  name: string;
  role: string;
  description: string;
  emoji: string;
  avatarClassName: string;
}

/**
 * 固定三角色团队。角色差异由 system prompt、输入输出契约和上下文决定，
 * 默认共用同一个 DeepSeek 模型；代码作者始终是 william。
 */
export const TEAM: Record<AgentId, AgentProfile> = {
  bili: {
    id: "bili",
    name: "bili",
    role: "Team Lead · 策划",
    description: "拆解需求，定义验收点，组织交付",
    emoji: "🧭",
    avatarClassName: "avatar-bili",
  },
  william: {
    id: "william",
    name: "william",
    role: "Engineer",
    description: "编写与修复应用代码",
    emoji: "🛠️",
    avatarClassName: "avatar-william",
  },
  neve: {
    id: "neve",
    name: "neve",
    role: "QA",
    description: "验收、复核并驱动修复闭环",
    emoji: "🔍",
    avatarClassName: "avatar-neve",
  },
};

export const TEAM_LIST: readonly AgentProfile[] = AGENT_IDS.map((id) => TEAM[id]);

export function isAgentId(value: unknown): value is AgentId {
  return typeof value === "string" && (AGENT_IDS as readonly string[]).includes(value);
}
