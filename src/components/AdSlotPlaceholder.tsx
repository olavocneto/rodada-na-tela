export function AdSlotPlaceholder({ slotName }: { slotName: string }) {
  return (
    <aside
      aria-label={`Espaço reservado para publicidade (${slotName})`}
      className="min-h-[72px] flex items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 px-4 py-4 text-center text-xs text-zinc-500"
    >
      Espaço reservado para publicidade — ativado somente após validação da
      retenção
    </aside>
  );
}
