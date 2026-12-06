"use client";

import { useEffect, useState } from "react";
import {
  BRASILIA_TIMEZONE,
  formatBrasiliaDateLabel,
  formatBrasiliaShortDate,
  formatBrasiliaTime,
  formatLocalDateLabel,
  formatLocalShortDate,
  formatLocalTime,
} from "@/lib/domain/schedule";

function useIsMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

export function LocalTime({ isoDate }: { isoDate: string }) {
  const mounted = useIsMounted();
  return <>{mounted ? formatLocalTime(isoDate) : formatBrasiliaTime(isoDate)}</>;
}

export function LocalShortDate({ isoDate }: { isoDate: string }) {
  const mounted = useIsMounted();
  return (
    <>
      {mounted ? formatLocalShortDate(isoDate) : formatBrasiliaShortDate(isoDate)}
    </>
  );
}

export function LocalDateLabel({ isoDate }: { isoDate: string }) {
  const mounted = useIsMounted();
  const date = new Date(isoDate);
  return (
    <>
      {mounted ? formatLocalDateLabel(date) : formatBrasiliaDateLabel(date)}
    </>
  );
}

export function LocalTimezoneLabel() {
  const mounted = useIsMounted();
  if (!mounted) return <>horário de Brasília</>;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return <>{tz === BRASILIA_TIMEZONE ? "horário de Brasília" : "seu horário local"}</>;
}
