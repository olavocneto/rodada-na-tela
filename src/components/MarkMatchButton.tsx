"use client";

export function MarkMatchButton({
  isMarked,
  isSaving,
  onClick,
  markedLabel = "Na maratona",
  unmarkedLabel = "Marcar",
  size = "sm",
  variant = "default",
}: {
  isMarked: boolean;
  isSaving: boolean;
  onClick: () => void;
  markedLabel?: string;
  unmarkedLabel?: string;
  size?: "sm" | "md";
  variant?: "default" | "inverse";
}) {
  const paddingClass =
    size === "md" ? "px-4 py-2.5 text-sm" : "px-3.5 py-2 text-sm";

  let colorClass: string;
  if (variant === "inverse") {
    colorClass = isMarked
      ? "bg-gold text-ink hover:bg-[#FACC15]"
      : "bg-white text-pitch hover:bg-subtle";
  } else if (isMarked) {
    colorClass =
      "border border-gold-border bg-gold-bg text-gold-ink hover:bg-[#FEF08A]";
  } else {
    colorClass = "bg-pitch text-on-pitch hover:bg-pitch-hover";
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isSaving}
      aria-pressed={isMarked}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md font-semibold transition-[color,background-color,border-color,transform] duration-100 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch disabled:opacity-60 ${paddingClass} ${colorClass}`}
    >
      {isMarked ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="h-4 w-4 shrink-0 fill-current"
        >
          <path d="M6.5 11.2 3.3 8l1.1-1.1 2.1 2.1 5.1-5.1 1.1 1.1-6.2 6.2z" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="h-4 w-4 shrink-0 fill-current"
        >
          <path d="M8.75 3.5h-1.5v3.75H3.5v1.5h3.75v3.75h1.5V8.75h3.75v-1.5H8.75V3.5z" />
        </svg>
      )}
      <span>{isMarked ? markedLabel : unmarkedLabel}</span>
    </button>
  );
}
