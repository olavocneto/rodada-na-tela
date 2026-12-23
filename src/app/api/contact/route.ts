import { NextResponse } from "next/server";

const ALLOWED_SUBJECTS = new Set([
  "duvidas",
  "correcoes",
  "sugestoes",
  "privacidade",
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RECENT_SUBMISSIONS = new Map<string, number>();
const RATE_LIMIT_WINDOW_MS = 60_000;

function getClientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Não foi possível processar os dados enviados." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Dados de contato inválidos." },
      { status: 400 }
    );
  }

  const record = body as Record<string, unknown>;
  const honeypot =
    typeof record.website === "string" ? record.website.trim() : "";
  if (honeypot.length > 0) {
    // Resposta silenciosa para bots que preenchem o campo oculto
    return NextResponse.json({ ok: true });
  }

  const clientKey = getClientKey(request);
  const now = Date.now();
  const lastSubmission = RECENT_SUBMISSIONS.get(clientKey);
  if (lastSubmission && now - lastSubmission < RATE_LIMIT_WINDOW_MS) {
    return NextResponse.json(
      { error: "Aguarde um minuto antes de enviar outra mensagem." },
      { status: 429 }
    );
  }

  const name = typeof record.name === "string" ? record.name.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim() : "";
  const subject =
    typeof record.subject === "string" ? record.subject.trim() : "";
  const message =
    typeof record.message === "string" ? record.message.trim() : "";

  if (name.length < 2 || name.length > 100) {
    return NextResponse.json(
      { error: "Informe seu nome (entre 2 e 100 caracteres)." },
      { status: 400 }
    );
  }

  if (!EMAIL_REGEX.test(email) || email.length > 160) {
    return NextResponse.json(
      { error: "Informe um endereço de e-mail válido." },
      { status: 400 }
    );
  }

  if (!ALLOWED_SUBJECTS.has(subject)) {
    return NextResponse.json(
      { error: "Selecione um assunto válido." },
      { status: 400 }
    );
  }

  if (message.length < 10 || message.length > 2000) {
    return NextResponse.json(
      { error: "A mensagem deve ter entre 10 e 2000 caracteres." },
      { status: 400 }
    );
  }

  RECENT_SUBMISSIONS.set(clientKey, now);

  // Registra em log estruturado sem expor detalhes internos ao cliente
  console.info("[contact] Mensagem recebida", {
    subject,
    messageLength: message.length,
    receivedAt: new Date(now).toISOString(),
  });

  return NextResponse.json({ ok: true });
}
