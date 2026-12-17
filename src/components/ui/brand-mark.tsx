import { cn } from "@/lib/cn";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      fill="none"
      className={cn("h-7 w-7", className)}
    >
      <circle cx="16" cy="16" r="3.6" fill="currentColor" />
      <ellipse
        cx="16"
        cy="16"
        rx="13"
        ry="5.4"
        transform="rotate(32 16 16)"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <ellipse
        cx="16"
        cy="16"
        rx="13"
        ry="5.4"
        transform="rotate(-32 16 16)"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle cx="26.4" cy="10.8" r="1.5" fill="currentColor" />
    </svg>
  );
}
