export function AdSlotPlaceholder({ slotName }: { slotName: string }) {
  return (
    <aside
      aria-label={`Espaço reservado para publicidade (${slotName})`}
      className="flex min-h-[72px] items-center justify-center rounded-lg border border-dashed border-[#D0D5DD] bg-[#F9FAFB] px-4 py-4 text-center text-xs text-[#6B7280]"
    >
      Espaço reservado para publicidade (ativado após validação de retenção)
    </aside>
  );
}
