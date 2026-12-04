"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(data?.error ?? "Falha ao autenticar.");
        return;
      }

      router.refresh();
    } catch {
      setError("Erro de conexão ao autenticar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-md space-y-4 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-6"
    >
      <div>
        <h2 className="font-display text-2xl font-bold text-[#111827]">
          Acesso Administrativo
        </h2>
        <p className="mt-1 text-xs text-[#4B5563]">
          Entre com sua conta de administrador autorizada para gerenciar
          correções e transmissões.
        </p>
      </div>

      <label className="block space-y-1 text-xs font-medium text-[#374151]">
        <span>E-mail</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#0F3D2E] focus:outline-none"
        />
      </label>

      <label className="block space-y-1 text-xs font-medium text-[#374151]">
        <span>Senha</span>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#0F3D2E] focus:outline-none"
        />
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full cursor-pointer rounded-md bg-[#0F3D2E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14533E] disabled:opacity-50"
      >
        {loading ? "Entrando..." : "Entrar no painel"}
      </button>
    </form>
  );
}
