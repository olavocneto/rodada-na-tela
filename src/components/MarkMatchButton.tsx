"use client";

export function MarkMatchButton({
  isMarked,
  isSaving,
  onClick,
  markedLabel = "✓ Marcada",
  unmarkedLabel = "+ Marcar partida",
  size = "sm",
}: {
  isMarked: boolean;
  isSaving: boolean;
  onClick: () => void;
  markedLabel?: string;
  unmarkedLabel?: string;
  size?: "sm" | "md";
}) {
  const paddingClass = size === "md" ? "px-5 py-3 text-sm" : "px-4 py-2 text-xs";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isSaving}
      aria-pressed={isMarked}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-bold transition ${paddingClass} ${
        isMarked
          ? "border border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
          : "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
      }`}
    >
      {isMarked ? markedLabel : unmarkedLabel}
    </button>
  );
}
