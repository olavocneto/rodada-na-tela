"use client";

export function MarkMatchButton({
  isMarked,
  isSaving,
  onClick,
  markedLabel = "Marcada",
  unmarkedLabel = "Marcar partida",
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
    size === "md" ? "px-4 py-2.5 text-sm" : "px-3.5 py-1.5 text-xs";

  let colorClass: string;
  if (variant === "inverse") {
    colorClass = isMarked
      ? "bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]"
      : "bg-white text-[#0F3D2E] hover:bg-[#F2F4F7]";
  } else if (isMarked) {
    colorClass =
      "border border-[#D97706] bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]";
  } else {
    colorClass = "bg-[#0F3D2E] text-white hover:bg-[#14533E]";
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isSaving}
      aria-pressed={isMarked}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F3D2E] disabled:opacity-60 ${paddingClass} ${colorClass}`}
    >
      {isMarked ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="h-3.5 w-3.5 fill-current"
        >
          <path d="M6.5 11.2 3.3 8l1.1-1.1 2.1 2.1 5.1-5.1 1.1 1.1-6.2 6.2z" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="h-3.5 w-3.5 fill-current"
        >
          <path d="M8.75 3.5h-1.5v3.75H3.5v1.5h3.75v3.75h1.5V8.75h3.75v-1.5H8.75V3.5z" />
        </svg>
      )}
      {isMarked ? markedLabel : unmarkedLabel}
    </button>
  );
}
