"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { trackClientEvent } from "@/lib/analytics/client";

function updateMarkedIdsList(
  prev: string[],
  fixtureId: string,
  marked: boolean
): string[] {
  return marked
    ? Array.from(new Set([...prev, fixtureId]))
    : prev.filter((id) => id !== fixtureId);
}

export function useMarkings() {
  const [markedIds, setMarkedIds] = useState<string[]>([]);
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/markings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { markedFixtureIds?: string[] } | null) => {
        if (!cancelled && data?.markedFixtureIds) {
          setMarkedIds(data.markedFixtureIds);
        }
      })
      .catch(() => {
        // Keep initial empty state silently if offline
      })
      .finally(() => {
        if (!cancelled) setIsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const markedSet = useMemo(() => new Set(markedIds), [markedIds]);

  const setMarking = useCallback(
    async (fixtureId: string, nextMarked: boolean) => {
      const previouslyMarked = markedSet.has(fixtureId);
      setError(null);

      setMarkedIds((prev) => updateMarkedIdsList(prev, fixtureId, nextMarked));
      setPendingIds((prev) => ({ ...prev, [fixtureId]: true }));

      try {
        const res = await fetch("/api/markings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fixtureId, marked: nextMarked }),
        });

        if (!res.ok) {
          throw new Error("Falha ao salvar marcação");
        }

        const data = (await res.json()) as { markedFixtureIds: string[] };
        setMarkedIds(data.markedFixtureIds);
        if (nextMarked) {
          trackClientEvent("match_marked", { fixtureId });
        }
      } catch {
        setMarkedIds((prev) =>
          updateMarkedIdsList(prev, fixtureId, previouslyMarked)
        );
        setError("Não foi possível salvar sua marcação. Tente novamente.");
      } finally {
        setPendingIds((prev) => {
          const next = { ...prev };
          delete next[fixtureId];
          return next;
        });
      }
    },
    [markedSet]
  );

  const toggleMarking = useCallback(
    (fixtureId: string) => {
      return setMarking(fixtureId, !markedSet.has(fixtureId));
    },
    [markedSet, setMarking]
  );

  return {
    markedIds,
    markedSet,
    pendingIds,
    isLoaded,
    error,
    setMarking,
    toggleMarking,
  };
}
