"use client";

import { useMarkings } from "@/hooks/useMarkings";
import { MarkMatchButton } from "./MarkMatchButton";

export function SingleMatchMarkControl({ fixtureId }: { fixtureId: string }) {
  const { markedSet, pendingIds, toggleMarking } = useMarkings();

  return (
    <MarkMatchButton
      isMarked={markedSet.has(fixtureId)}
      isSaving={Boolean(pendingIds[fixtureId])}
      onClick={() => toggleMarking(fixtureId)}
      markedLabel="✓ Partida marcada"
      unmarkedLabel="+ Marcar partida"
      size="md"
    />
  );
}
