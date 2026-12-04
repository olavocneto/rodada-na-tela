"use client";

import { useEffect, useState } from "react";
import { trackClientEvent } from "@/lib/analytics/client";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectIosNonStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return isIos && !isStandalone;
}

export function PushConsentBanner({ markedCount }: { markedCount: number }) {
  const [supported, setSupported] = useState(false);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [permission, setPermission] =
    useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    fetch("/api/push/subscribe", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (data: { subscribed?: boolean; vapidPublicKey?: string | null } | null) => {
          if (cancelled) return;
          const hasPush =
            typeof window !== "undefined" &&
            "serviceWorker" in navigator &&
            "PushManager" in window &&
            "Notification" in window;
          setSupported(hasPush);
          setIsIosSafari(detectIosNonStandalone());
          if (typeof window !== "undefined" && "Notification" in window) {
            setPermission(Notification.permission);
          }
          if (data) {
            setSubscribed(Boolean(data.subscribed));
            setVapidPublicKey(data.vapidPublicKey ?? null);
          }
        }
      )
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (markedCount === 0) return null;

  if (isIosSafari) {
    return (
      <div className="rounded-2xl border border-sky-500/30 bg-sky-950/30 p-4 text-xs text-sky-100">
        <p className="font-bold">
          Quer receber lembrete 15 min antes no iPhone?
        </p>
        <p className="mt-1 text-sky-200/90">
          Toque em <strong>Compartilhar</strong> no Safari e escolha{" "}
          <strong>Adicionar à Tela de Início</strong>. Depois abra o app pela
          Tela de Início para ativar as notificações.
        </p>
      </div>
    );
  }

  if (!supported || permission === "denied") return null;

  if (subscribed && permission === "granted") {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200">
        ✓ Lembretes ativados! Você receberá lembretes 15 minutos antes das suas
        partidas marcadas e se houver alteração de horário ou transmissão.
      </div>
    );
  }

  async function handleEnablePush() {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        setFeedback("Permissão de notificação não concedida.");
        return;
      }
      trackClientEvent("notification_permission_granted");

      if (!vapidPublicKey) {
        setFeedback(
          "Permissão concedida! Configure NEXT_PUBLIC_VAPID_PUBLIC_KEY para concluir o registro Web Push."
        );
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const json = subscription.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });

      if (res.ok) {
        setSubscribed(true);
      } else {
        setFeedback("Não foi possível salvar a assinatura de notificação.");
      }
    } catch {
      setFeedback("Não foi possível ativar as notificações neste navegador.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-zinc-900/80 p-4">
      <div className="space-y-0.5 text-xs">
        <p className="font-bold text-white">
          Ativar lembrete 15 min antes do início?
        </p>
        <p className="text-zinc-400">
          Avisamos antes da partida começar e se houver mudança de horário,
          adiamento ou transmissão.
        </p>
        {feedback && <p className="text-amber-300 pt-1">{feedback}</p>}
      </div>

      <button
        type="button"
        onClick={handleEnablePush}
        disabled={busy}
        className="cursor-pointer rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
      >
        {busy ? "Ativando..." : "Ativar lembretes"}
      </button>
    </div>
  );
}
