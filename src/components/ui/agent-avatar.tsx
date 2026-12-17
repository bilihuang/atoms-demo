import type { AgentId } from "@/lib/agents/team";
import { TEAM } from "@/lib/agents/team";
import { cn } from "@/lib/cn";

const SIZE_CLASSES = {
  xs: "h-6 w-6 text-[11px]",
  sm: "h-8 w-8 text-sm",
  md: "h-9 w-9 text-base",
  lg: "h-12 w-12 text-xl",
  xl: "h-16 w-16 text-2xl",
} as const;

export function AgentAvatar({
  agent,
  size = "md",
  className,
}: {
  agent: AgentId;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) {
  const profile = TEAM[agent];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)]",
        profile.avatarClassName,
        SIZE_CLASSES[size],
        className,
      )}
    >
      {profile.emoji}
    </span>
  );
}
