"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { fetchJson } from "@/lib/client-api";
import { safeRedirectPath } from "@/lib/validation";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await fetchJson<{ user: unknown }>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, remember }),
      });
      router.push(safeRedirectPath(searchParams.get("next")));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <form
        onSubmit={submit}
        className="relative w-full max-w-sm space-y-5 rounded-2xl border border-border bg-surface p-8 shadow-[0_1px_2px_rgba(27,37,46,0.06),0_24px_64px_-32px_rgba(27,37,46,0.35)]"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-2xl font-black text-surface" aria-hidden>
            S
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">SITester</h1>
          <p className="mt-1 text-sm text-muted">Masuk untuk mencatat pengujian.</p>
        </div>
        {error && (
          <div className="alert-err" role="alert">
            {error}
          </div>
        )}
        <div>
          <label className="label" htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@contoh.id"
            className="input"
            autoComplete="email"
          />
        </div>
        <div>
          <label className="label" htmlFor="login-password">Kata sandi</label>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan kata sandi"
            className="input"
            autoComplete="current-password"
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
          <input
            id="login-remember"
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-input-border accent-primary"
          />
          <span>
            Ingat saya di perangkat ini
            <span className="block text-xs font-normal text-muted">Tetap masuk 30 hari. Jangan aktifkan di komputer bersama.</span>
          </span>
        </label>
        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full py-2.5"
        >
          {loading ? "Memeriksa…" : "Masuk"}
        </button>
        <p className="text-center text-sm text-muted">
          <Link href="/lupa-password" className="underline underline-offset-2">
            Lupa kata sandi?
          </Link>
        </p>
        <p className="text-center text-xs text-muted">
          Satu akun hanya aktif di satu perangkat. Masuk di sini akan mencabut sesi di perangkat lain.
        </p>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
