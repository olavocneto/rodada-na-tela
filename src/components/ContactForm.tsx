"use client";

import { useState, type FormEvent } from "react";

const SUBJECT_OPTIONS = [
  { value: "correcoes", label: "Correção de horário ou canal" },
  { value: "duvidas", label: "Dúvidas sobre a programação" },
  { value: "sugestoes", label: "Sugestões de melhoria" },
  { value: "privacidade", label: "Privacidade e LGPD" },
] as const;

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("correcoes");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccess(false);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setErrorMessage("Informe seu nome com pelo menos 2 caracteres.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("Informe um endereço de e-mail válido.");
      return;
    }
    if (trimmedMessage.length < 10) {
      setErrorMessage("Escreva uma mensagem com pelo menos 10 caracteres.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          subject,
          message: trimmedMessage,
          website,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(
          data.error || "Não foi possível enviar sua mensagem. Tente novamente."
        );
        return;
      }

      setSuccess(true);
      setName("");
      setEmail("");
      setMessage("");
      setWebsite("");
    } catch {
      setErrorMessage(
        "Falha de conexão ao enviar sua mensagem. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4 rounded-lg border border-hairline bg-surface p-6 sm:p-8"
    >
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold text-ink">
          Envie uma mensagem
        </h2>
        <p className="text-sm text-muted">
          Preencha os campos abaixo para relatar uma correção, enviar uma
          sugestão ou tirar dúvidas.
        </p>
      </div>

      {/* Campo honeypot anti-spam oculto */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-website">Site</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="contact-name"
            className="block text-sm font-medium text-ink"
          >
            Nome
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Seu nome"
            className="w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-pitch focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="contact-email"
            className="block text-sm font-medium text-ink"
          >
            E-mail
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            maxLength={160}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
            className="w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-pitch focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="contact-subject"
          className="block text-sm font-medium text-ink"
        >
          Assunto
        </label>
        <select
          id="contact-subject"
          name="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-ink focus:border-pitch focus:outline-none"
        >
          {SUBJECT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="contact-message"
          className="block text-sm font-medium text-ink"
        >
          Mensagem
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={5}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Informe a partida, competição, canal ou dúvida com o máximo de detalhes possível."
          className="w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-pitch focus:outline-none"
        />
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          {errorMessage}
        </p>
      )}

      {success && (
        <p
          role="status"
          className="rounded-md border border-pitch/30 bg-subtle px-3.5 py-2.5 text-sm font-medium text-pitch"
        >
          Mensagem recebida com sucesso. Obrigado pelo contato!
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex cursor-pointer items-center rounded-md bg-pitch px-5 py-2.5 text-sm font-semibold text-on-pitch transition-colors duration-150 hover:bg-pitch-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Enviando..." : "Enviar mensagem"}
      </button>
    </form>
  );
}
