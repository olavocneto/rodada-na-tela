"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatBrasiliaTime, getBrasiliaDateKey } from "@/lib/domain/schedule";

export interface AdminReviewItem {
  id: string;
  homeTeamName: string;
  awayTeamName: string;
  syncedKickoffAt: string;
  syncedStatus: string;
  effectiveKickoffAt: string;
  effectiveStatus: string;
  broadcastSummary?: string | null;
}

export function AdminReviewQueue({
  items,
}: {
  items: AdminReviewItem[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleReviewAction(
    fixtureId: string,
    action: "accept_api" | "keep_override"
  ) {
    setBusyId(fixtureId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixtureId, action }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data?.error ?? "Não foi possível registrar a revisão.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: "Revisão registrada e fila atualizada.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Erro de conexão ao registrar revisão.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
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

      {items.length === 0 ? (
        <div className="rounded-lg border border-[#E4E7EC] bg-white p-6 text-sm text-[#4B5563]">
          Nenhuma partida com divergência pendente de revisão.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isBusy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-lg border border-[#F59E0B] bg-[#FFFBEB] p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1 text-xs">
                  <p className="text-sm font-bold text-[#111827]">
                    {item.homeTeamName} x {item.awayTeamName}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <p className="text-[#374151]">
                      <strong>Publicado:</strong>{" "}
                      {getBrasiliaDateKey(new Date(item.effectiveKickoffAt))}{" "}
                      {formatBrasiliaTime(item.effectiveKickoffAt)} (
                      {item.effectiveStatus})
                    </p>
                    <p className="text-[#374151]">
                      <strong>API-Football:</strong>{" "}
                      {getBrasiliaDateKey(new Date(item.syncedKickoffAt))}{" "}
                      {formatBrasiliaTime(item.syncedKickoffAt)} (
                      {item.syncedStatus})
                    </p>
                  </div>
                  {item.broadcastSummary && (
                    <p className="text-[#374151]">
                      <strong>Transmissão (IA):</strong> {item.broadcastSummary}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link
                    href={`/admin/partidas?fixtureId=${item.id}`}
                    className="rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] hover:border-[#9CA3AF]"
                  >
                    Editar
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleReviewAction(item.id, "accept_api")}
                    disabled={isBusy}
                    className="cursor-pointer rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:border-[#9CA3AF] disabled:opacity-50"
                  >
                    Aceitar API
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewAction(item.id, "keep_override")}
                    disabled={isBusy}
                    className="cursor-pointer rounded-md bg-[#0F3D2E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14533E] disabled:opacity-50"
                  >
                    Manter correção
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
