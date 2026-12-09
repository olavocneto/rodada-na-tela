"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

export interface AdminCompetitionRow {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  country: string;
  isActive: boolean;
}

type StatusFilter = "all" | "active" | "inactive";

export function AdminCompetitionsList({
  competitions,
}: {
  competitions: AdminCompetitionRow[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const activeCount = useMemo(
    () => competitions.filter((c) => c.isActive).length,
    [competitions]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return competitions.filter((c) => {
      if (statusFilter === "active" && !c.isActive) return false;
      if (statusFilter === "inactive" && c.isActive) return false;
      if (q) {
        const haystack = `${c.name} ${c.shortName} ${c.slug} ${c.country}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [competitions, search, statusFilter]);

  async function toggleCompetition(comp: AdminCompetitionRow) {
    setBusyId(comp.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/competitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competitionId: comp.id,
          isActive: !comp.isActive,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data?.error ?? "Erro ao atualizar competição.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `${comp.name} marcada como ${!comp.isActive ? "ativa" : "inativa"}.`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Erro de conexão ao atualizar competição.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border border-[#E4E7EC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome, país ou slug..."
          aria-label="Buscar competições"
          className="w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#0F3D2E] focus:outline-none sm:max-w-xs"
        />

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { value: "all", label: `Todas (${competitions.length})` },
              { value: "active", label: `Ativas (${activeCount})` },
              {
                value: "inactive",
                label: `Inativas (${competitions.length - activeCount})`,
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition ${
                statusFilter === opt.value
                  ? "bg-[#0F3D2E] text-white"
                  : "border border-[#D0D5DD] bg-white text-[#374151] hover:border-[#9CA3AF]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          className={`rounded-md border px-4 py-2.5 text-xs font-medium ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
          }`}
        >
          {feedback.message}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-[#E4E7EC] bg-white p-6 text-xs text-[#4B5563]">
          Nenhuma competição encontrada.
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {filtered.map((comp) => {
            const isBusy = busyId === comp.id;
            return (
              <div
                key={comp.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#E4E7EC] bg-white px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#111827]">
                    {comp.name}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                    {comp.country} ·{" "}
                    <span className="font-mono">{comp.slug}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleCompetition(comp)}
                  disabled={isBusy}
                  className={`shrink-0 cursor-pointer rounded px-3 py-1.5 font-semibold transition disabled:opacity-50 ${
                    comp.isActive
                      ? "bg-[#ECFDF5] text-[#065F46] hover:bg-[#D1FAE5]"
                      : "bg-[#F2F4F7] text-[#4B5563] hover:bg-[#E5E7EB]"
                  }`}
                >
                  {comp.isActive ? "Ativa" : "Inativa"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
