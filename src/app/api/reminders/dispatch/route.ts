import { NextResponse } from "next/server";
import { sendNotification, setVapidDetails } from "web-push";
import { dispatchRemindersJob } from "@/lib/push/reminders";
import { createSupabaseReminderStore } from "@/lib/push/supabase-store";

export async function POST(request: Request) {
  const cronSecret = process.env.SYNC_CRON_SECRET || process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject =
    process.env.VAPID_SUBJECT || "mailto:contato@rodadanatela.com.br";

  if (!vapidPublic || !vapidPrivate) {
    return NextResponse.json(
      { error: "Chaves VAPID não configuradas no servidor." },
      { status: 500 }
    );
  }

  setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  const store = createSupabaseReminderStore();
  const result = await dispatchRemindersJob({
    store,
    sendPush: async (target, payload) => {
      await sendNotification(
        {
          endpoint: target.endpoint,
          keys: {
            p256dh: target.p256dh,
            auth: target.auth,
          },
        },
        JSON.stringify(payload)
      );
    },
  });

  return NextResponse.json(result);
}
