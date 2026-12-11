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
    Boolean(
      (window.navigator as Navigator & { standalone?: boolean }).standalone
    );
  return isIos && !isStandalone;
}

export function PushConsentBanner({
  markedCount,
  onDark = false,
}: {
  markedCount: number;
  onDark?: boolean;
}) {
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
        (
          data: { subscribed?: boolean; vapidPublicKey?: string | null } | null
        ) => {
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
      <div
        className={`rounded-md p-3.5 text-sm ${
          onDark
            ? "bg-white/10 text-on-pitch"
            : "border border-hairline bg-subtle text-ink"
        }`}
      >
        <p className="font-semibold">
          Receber lembrete 15 min antes no iPhone
        </p>
        <p className={`mt-1 ${onDark ? "text-on-pitch-muted" : "text-muted"}`}>
          Toque em <strong>Compartilhar</strong> no Safari e escolha{" "}
          <strong>Adicionar à Tela de Início</strong> para ativar os avisos.
        </p>
      </div>
    );
  }

  if (!supported || permission === "denied") return null;

  if (subscribed && permission === "granted") {
    return (
      <div
        className={`rounded-md px-3.5 py-2.5 text-sm font-medium ${
          onDark
            ? "bg-emerald-950/60 text-emerald-200"
            : "border border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
        }`}
      >
        Lembretes ativados. Avisaremos 15 minutos antes das suas partidas
        marcadas.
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
          "Permissão concedida. Configure NEXT_PUBLIC_VAPID_PUBLIC_KEY para ativar o envio."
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
    <div
      className={`flex flex-col justify-between gap-3 rounded-md p-3.5 ${
        onDark
          ? "bg-white/10 text-on-pitch"
          : "border border-hairline bg-surface sm:flex-row sm:items-center"
      }`}
    >
      <div className="space-y-0.5 text-sm">
        <p className="font-semibold">Avisar 15 min antes do início</p>
        <p className={onDark ? "text-on-pitch-muted" : "text-muted"}>
          Receba lembrete do pontapé inicial e mudanças de canal.
        </p>
        {feedback && (
          <p className={`pt-1 ${onDark ? "text-gold" : "text-gold-ink"}`}>
            {feedback}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={handleEnablePush}
        disabled={busy}
        className={`shrink-0 cursor-pointer rounded-md px-3.5 py-2 text-sm font-semibold transition-colors duration-150 disabled:opacity-50 ${
          onDark
            ? "bg-gold text-ink hover:bg-[#FACC15]"
            : "bg-pitch text-on-pitch hover:bg-pitch-hover"
        }`}
      >
        {busy ? "Ativando..." : "Ativar lembretes"}
      </button>
    </div>
  );
}
