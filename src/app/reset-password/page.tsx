"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { fetchJson } from "@/lib/client-api";

function ResetForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (password !== confirm) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }
    setLoading(true);
    try {
      await fetchJson("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan kata sandi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-border bg-surface p-8 shadow-[0_1px_2px_rgba(27,37,46,0.06),0_24px_64px_-32px_rgba(27,37,46,0.35)]">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-2xl font-black text-surface" aria-hidden>
            S
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            Atur Ulang Kata Sandi
          </h1>
          <p className="mt-1 text-sm text-muted">
            Buat kata sandi baru minimal 8 karakter. Semua sesi lama akan otomatis keluar.
          </p>
        </div>

        {!token && (
          <div className="alert-err" role="alert">
            Tautan tidak lengkap. Minta tautan baru dari Ketua Tim atau halaman lupa kata sandi.
          </div>
        )}
        {error && <div className="alert-err" role="alert">{error}</div>}

        {done ? (
          <div className="space-y-4">
            <div className="alert-ok" role="status">
              Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru.
            </div>
            <Link href="/login" className="btn-primary w-full py-2.5">
              Ke halaman masuk
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="reset-password" className="label">Kata sandi baru</label>
              <input
                id="reset-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="input"
                autoComplete="new-password"
              />
            </div>
            <div>
              <label htmlFor="reset-confirm" className="label">Ulangi kata sandi baru</label>
              <input
                id="reset-confirm"
                type="password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Ketik ulang kata sandi baru"
                className="input"
                autoComplete="new-password"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !token}
              className="btn-primary w-full py-2.5"
            >
              {loading ? "Menyimpan…" : "Simpan kata sandi baru"}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-muted">
          <Link href="/login" className="underline underline-offset-2">
            Kembali ke halaman masuk
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
