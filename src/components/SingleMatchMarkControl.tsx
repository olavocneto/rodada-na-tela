"use client";

import { useEffect, useState } from "react";
import { MarkMatchButton } from "./MarkMatchButton";

export function SingleMatchMarkControl({ fixtureId }: { fixtureId: string }) {
  const [isMarked, setIsMarked] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/markings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { markedFixtureIds?: string[] } | null) => {
        if (!cancelled && data?.markedFixtureIds) {
          setIsMarked(data.markedFixtureIds.includes(fixtureId));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [fixtureId]);

  async function handleToggle() {
    const nextMarked = !isMarked;
    setIsMarked(nextMarked);
    setIsSaving(true);
    try {
      const res = await fetch("/api/markings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixtureId, marked: nextMarked }),
      });
      if (res.ok) {
        const data = (await res.json()) as { markedFixtureIds: string[] };
        setIsMarked(data.markedFixtureIds.includes(fixtureId));
      } else {
        setIsMarked(!nextMarked);
      }
    } catch {
      setIsMarked(!nextMarked);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <MarkMatchButton
      isMarked={isMarked}
      isSaving={isSaving}
      onClick={handleToggle}
      markedLabel="✓ Partida marcada"
      unmarkedLabel="+ Marcar partida"
      size="md"
    />
  );
}
