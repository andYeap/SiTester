"use client";

/* eslint-disable react-hooks/set-state-in-effect */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { useConfirm } from "@/components/ui/ConfirmDialog";
import { aiStatusLabel } from "@/lib/labels";

type Run = {
  id: number;
  target_url: string;
  goal: string;
  category: string;
  success_criteria: string | null;
  status: string;
  result: string | null;
  severity: string | null;
  notes: string | null;
  evidence_path: string | null;
  error: string | null;
  created_at: string;
  finished_at: string | null;
  confirmed_session_id: number | null;
  feature_name: string;
  user_name: string;
  has_log: boolean;
};

type RunLog = {
  id: number;
  goal: string;
  status: string;
  notes: string | null;
  error: string | null;
  evidence_path: string | null;
  evidence_gallery: { path: string; label: string }[] | null;
  runner_log: string | null;
};

type Feature = { id: number; name: string };
type Role = { name: string; label: string };
type Cycle = { name: string };

export default function AiRunsView({
  mode = "form",
  isKetua = false,
}: {
  mode?: "form" | "queue" | "results";
  isKetua?: boolean;
}) {
  const { confirm, confirmDialog } = useConfirm();
  const [runs, setRuns] = useState<Run[]>([]);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [targetUrl, setTargetUrl] = useState("");
  const [goal, setGoal] = useState("");
  const [criteria, setCriteria] = useState("");
  const [featureId, setFeatureId] = useState("");
  const [role, setRole] = useState("tester");
  const [cycle, setCycle] = useState("");
  const [category, setCategory] = useState("fungsional");
  const [useLogin, setUseLogin] = useState(false);
  const [loginUrl, setLoginUrl] = useState("");
  const [loginGoal, setLoginGoal] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginEmailLabel, setLoginEmailLabel] = useState("Email");
  const [loginPasswordLabel, setLoginPasswordLabel] = useState("Kata sandi");
  const [loginSubmitLabel, setLoginSubmitLabel] = useState("Masuk");
  const [logRun, setLogRun] = useState<RunLog | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const [logBusy, setLogBusy] = useState(false);
  const [actingId, setActingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadRuns = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/ai-runs");
      const data = (await res.json()) as { runs?: Run[] };
      if (res.ok) setRuns(data.runs ?? []);
    } catch {
      /* polling opsional */
    }
  }, []);

  useEffect(() => {
    if (mode === "form") {
      Promise.all([
        fetch("/api/v1/features?active=1").then((r) => r.json()),
        fetch("/api/v1/testing-roles").then((r) => r.json()),
        fetch("/api/v1/test-cycles").then((r) => r.json()),
      ])
        .then(([f, r, c]) => {
          setFeatures((f as { features?: Feature[] }).features ?? []);
          setRoles((r as { roles?: Role[] }).roles ?? []);
          setCycles((c as { cycles?: Cycle[] }).cycles ?? []);
        })
        .catch(() => undefined);
      return;
    }
    void loadRuns();
  }, [mode, loadRuns]);

  useEffect(() => {
    if (mode === "form") return;
    const hasActive = runs.some((r) => r.status === "queued" || r.status === "running");
    if (!hasActive) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void loadRuns();
    }, 4000);
    return () => clearInterval(timer);
  }, [mode, runs, loadRuns]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/ai-runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_url: targetUrl,
          goal,
          success_criteria: criteria || null,
          feature_id: Number(featureId),
          tested_as_role: role,
          test_cycle: cycle || null,
          category,
          use_login: useLogin,
          ...(useLogin
            ? {
                login_url: loginUrl || null,
                login_goal: loginGoal || null,
                login_email: loginEmail || null,
                login_password: loginPassword || null,
                login_email_label: loginEmailLabel || null,
                login_password_label: loginPasswordLabel || null,
                login_submit_label: loginSubmitLabel || null,
              }
            : {}),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal membuat AI test.");
      setInfo("AI Test masuk antrean. Pantau progresnya di halaman Antrean AI.");
      setGoal("");
      setCriteria("");
      setLoginEmail("");
      setLoginPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membuat AI test.");
    } finally {
      setBusy(false);
    }
  }

  function evidenceHref(path: string): string {
    return path.startsWith("http") ? path : `/api/uploads/${path}`;
  }

  useEffect(() => {
    if (logRun) logRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [logRun]);

  async function openLog(id: number) {
    setLogBusy(true);
    try {
      const res = await fetch(`/api/v1/ai-runs/${id}`);
      const data = (await res.json()) as { run?: RunLog; error?: string };
      if (!res.ok || !data.run) {
        throw new Error(data.error ?? "Gagal memuat log.");
      }
      setLogRun(data.run);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat log.");
    } finally {
      setLogBusy(false);
    }
  }

  async function cancelRun(id: number) {
    setError(null);
    setInfo(null);
    setActingId(id);
    try {
      const res = await fetch(`/api/v1/ai-runs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error ?? "Gagal membatalkan run.");
      setInfo("Run dibatalkan sebelum diambil runner.");
      await loadRuns();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membatalkan run.");
    } finally {
      setActingId(null);
    }
  }

  async function rejectRun(id: number) {
    const ok = await confirm({
      title: "Tolak hasil AI ini?",
      message: "Hasil ini akan ditandai ditolak dan tidak disimpan sebagai riwayat pengujian.",
      confirmLabel: "Tolak hasil",
      tone: "danger",
    });
    if (!ok) return;
    setError(null);
    setInfo(null);
    setActingId(id);
    try {
      const res = await fetch(`/api/v1/ai-runs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "rejected" }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error ?? "Gagal menolak hasil.");
      setInfo("Hasil AI ditolak dan tidak disimpan sebagai riwayat.");
      await loadRuns();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menolak hasil.");
    } finally {
      setActingId(null);
    }
  }

  async function removeRun(id: number, confirmed: boolean) {
    const akibat = confirmed
      ? "Riwayat yang sudah dikonfirmasi tidak ikut terhapus."
      : "Antrean dan hasil lain tidak terpengaruh.";
    const firstOk = await confirm({
      title: `Hapus AI Test #${id}?`,
      message: `Hanya data pengujian AI #${id} yang akan dihapus. ${akibat}`,
      confirmLabel: "Hapus",
      tone: "danger",
    });
    if (!firstOk) return;

    setError(null);
    setInfo(null);
    setActingId(id);
    try {
      let res = await fetch(`/api/v1/ai-runs/${id}`, { method: "DELETE" });
      let data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.status === 409) {
        const forceOk = await confirm({
          title: "Tetap hapus AI Test?",
          message: `${data?.error ?? "Pengujian ini sebaiknya tidak dihapus langsung."}\n\nTetap hapus data ini?`,
          confirmLabel: "Tetap hapus",
          tone: "danger",
        });
        if (!forceOk) return;
        res = await fetch(`/api/v1/ai-runs/${id}?force=1`, { method: "DELETE" });
        data = (await res.json().catch(() => null)) as { error?: string } | null;
      }
      if (!res.ok) throw new Error(data?.error ?? "Gagal menghapus pengujian AI.");
      setInfo("Data AI Test dihapus.");
      await loadRuns();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus pengujian AI.");
    } finally {
      setActingId(null);
    }
  }

  const visibleRuns = runs.filter((r) =>
    mode === "queue"
      ? r.status === "queued" || r.status === "running"
      : !(r.status === "queued" || r.status === "running"),
  );

  return (
    <div className="space-y-6">
      {confirmDialog}
      <div>
        <h1 className="page-title">
          {mode === "form" ? "AI Test" : mode === "queue" ? "Antrean AI" : "Hasil AI"}
        </h1>
        <p className="page-subtitle">
          {mode === "form"
            ? "Ajukan pengujian otomatis dengan agen AI. Hasilnya masuk ke halaman Hasil AI untuk dikonfirmasi."
            : mode === "queue"
              ? "Pengujian yang menunggu atau sedang dijalankan runner. Hasil akhirnya akan tampil di halaman Hasil AI."
              : "Hasil pengujian AI yang siap dikonfirmasi, ditolak, atau dihapus. Antrean aktif ada di halaman Antrean AI."}
        </p>
      </div>

      {error && <div className="alert-err" role="alert">{error}</div>}
      {info && <div className="alert-ok" role="status">{info}</div>}

      {mode === "form" && (
        <form onSubmit={submit} className="card-pad space-y-6">
          <section className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Target dan tujuan</h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="lg:col-span-2">
                <label htmlFor="ai-target" className="label">URL target <span className="text-muted" aria-hidden>*</span></label>
                <input
                  id="ai-target"
                  type="url"
                  required
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://staging.aplikasi.id"
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="ai-category" className="label">Kategori pengujian</label>
                <select
                  id="ai-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="input"
                >
                  <option value="fungsional">Fungsional (agen e2e)</option>
                  <option value="ketahanan">Ketahanan (endurance)</option>
                  <option value="stress">Stress testing</option>
                  <option value="keamanan">Keamanan dasar</option>
                </select>
                <p className="hint">
                  Selain fungsional, runner melakukan pemeriksaan HTTP deterministik ke URL target.
                </p>
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="ai-goal" className="label">Skenario &amp; tujuan pengujian <span className="text-muted" aria-hidden>*</span></label>
                <textarea
                  id="ai-goal"
                  required
                  minLength={5}
                  maxLength={2000}
                  rows={3}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="Mis. Buka halaman login, masuk sebagai admin, lalu buka menu Pengguna"
                  className="input"
                />
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="ai-criteria" className="label">Kriteria berhasil <span className="font-normal text-muted">(opsional)</span></label>
                <textarea
                  id="ai-criteria"
                  rows={2}
                  maxLength={2000}
                  value={criteria}
                  onChange={(e) => setCriteria(e.target.value)}
                  placeholder="Mis. Tabel pengguna tampil dan menampilkan minimal satu akun"
                  className="input"
                />
                <p className="hint">Digunakan agen untuk memutuskan hasil Berhasil atau Gagal.</p>
              </div>
            </div>
          </section>

          <section className="space-y-4 border-t border-border pt-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Login ke target</h2>
            <div className="rounded-lg border border-border p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={useLogin}
                  onChange={(e) => setUseLogin(e.target.checked)}
                  className="mt-1"
                />
                <span>
                  <span className="font-medium text-ink">Perlu login ke target</span>
                  <span className="mt-1 block text-xs text-muted">
                    Agen login dulu sebelum menjalankan tujuan pengujian. Kredensial
                    opsional; jika kosong, runner memakai akun cadangannya (hanya untuk alamat yang didaftarkan administrator).
                    Kredensial disimpan terenkripsi dan dihapus setelah run selesai.
                  </span>
                </span>
              </label>

              {useLogin && (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="ai-login-url" className="label">URL login (opsional)</label>
                    <input
                      id="ai-login-url"
                      type="url"
                      value={loginUrl}
                      onChange={(e) => setLoginUrl(e.target.value)}
                      placeholder="https://target.test/login"
                      className="input"
                    />
                    <p className="hint">Kosongkan jika login dilakukan di URL target.</p>
                  </div>
                  <div>
                    <label htmlFor="ai-login-email" className="label">Email atau username target</label>
                    <input
                      id="ai-login-email"
                      type="text"
                      autoComplete="off"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="akun-tester@aplikasi.id"
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="ai-login-password" className="label">Kata sandi target</label>
                    <input
                      id="ai-login-password"
                      type="password"
                      autoComplete="new-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan kata sandi akun uji"
                      className="input"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="ai-login-goal" className="label">Instruksi login <span className="font-normal text-muted">(opsional)</span></label>
                    <input
                      id="ai-login-goal"
                      type="text"
                      maxLength={1000}
                      value={loginGoal}
                      onChange={(e) => setLoginGoal(e.target.value)}
                      placeholder="Mis. Isi email {email} dan kata sandi {password}, lalu klik Masuk"
                      className="input"
                    />
                    <p className="hint">Dipakai bila ketiga label kolom di bawah tidak lengkap.</p>
                  </div>
                  <div>
                    <label htmlFor="ai-login-email-label" className="label">Label kolom email</label>
                    <input
                      id="ai-login-email-label"
                      type="text"
                      maxLength={200}
                      value={loginEmailLabel}
                      onChange={(e) => setLoginEmailLabel(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="ai-login-password-label" className="label">Label kolom kata sandi</label>
                    <input
                      id="ai-login-password-label"
                      type="text"
                      maxLength={200}
                      value={loginPasswordLabel}
                      onChange={(e) => setLoginPasswordLabel(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="ai-login-submit-label" className="label">Label tombol masuk</label>
                    <input
                      id="ai-login-submit-label"
                      type="text"
                      maxLength={200}
                      value={loginSubmitLabel}
                      onChange={(e) => setLoginSubmitLabel(e.target.value)}
                      className="input"
                    />
                  </div>
                  <p className="hint sm:col-span-2">
                    Isi ketiga label untuk login deterministik (lebih cepat dan stabil).
                    Kosongkan semuanya jika ingin agent AI mencari field login sendiri.
                  </p>
                  {(!loginEmailLabel.trim() || !loginPasswordLabel.trim() || !loginSubmitLabel.trim()) && (
                    <p className="hint sm:col-span-2" role="note">
                      Label tidak lengkap: kata sandi akan dikirim ke provider model AI saat agen login.
                      Isi ketiga label agar kredensial tidak masuk ke model.
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>

          <section className="space-y-4 border-t border-border pt-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Pencatatan</h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div>
                <label htmlFor="ai-feature" className="label">Fitur di SITester <span className="text-muted" aria-hidden>*</span></label>
                <select id="ai-feature" required value={featureId} onChange={(e) => setFeatureId(e.target.value)} className="input">
                  <option value="">— Pilih fitur —</option>
                  {features.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="ai-role" className="label">Peran uji</label>
                <select id="ai-role" value={role} onChange={(e) => setRole(e.target.value)} className="input">
                  {roles.map((r) => <option key={r.name} value={r.name}>{r.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="ai-cycle" className="label">Siklus (opsional)</label>
                <select id="ai-cycle" value={cycle} onChange={(e) => setCycle(e.target.value)} className="input">
                  <option value="">— Tanpa siklus —</option>
                  {cycles.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>
            </div>
          </section>

          <div className="flex justify-end border-t border-border pt-5">
            <button disabled={busy} className="btn-primary">
              {busy ? "Mengantrekan…" : "Antrekan AI Test"}
            </button>
          </div>
        </form>
      )}

      {mode !== "form" && logRun && (
        <div ref={logRef} className="card-pad space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold text-ink">
                Log runner — run #{logRun.id}
              </h2>
              <p className="mt-1 text-xs text-muted">{logRun.goal}</p>
            </div>
            <button
              type="button"
              onClick={() => setLogRun(null)}
              className="text-sm text-muted underline underline-offset-2"
            >
              Tutup
            </button>
          </div>
          {logRun.error && (
            <div className="alert-err text-sm" role="alert">
              Error: {logRun.error}
            </div>
          )}
          {logRun.evidence_gallery && logRun.evidence_gallery.length > 0 ? (
            <div className="space-y-4">
              {logRun.evidence_gallery.map((shot, i) => (
                <figure key={`${shot.path}-${i}`} className="space-y-2">
                  <figcaption className="text-xs font-medium text-muted">
                    {shot.label}
                  </figcaption>
                  <a
                    href={evidenceHref(shot.path)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- bukti disajikan lewat route ber-login, bukan aset statis */}
                    <img
                      src={evidenceHref(shot.path)}
                      alt={`${shot.label} — AI Test run #${logRun.id}`}
                      className="w-full max-w-3xl rounded-lg border border-border"
                    />
                  </a>
                </figure>
              ))}
            </div>
          ) : (
            <figure className="space-y-2">
              <figcaption className="text-xs font-medium text-muted">
                Screenshot hasil run
              </figcaption>
              {logRun.evidence_path ? (
                <a
                  href={evidenceHref(logRun.evidence_path)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- bukti disajikan lewat route ber-login, bukan aset statis */}
                  <img
                    src={evidenceHref(logRun.evidence_path)}
                    alt={`Screenshot hasil AI Test run #${logRun.id}`}
                    className="w-full max-w-3xl rounded-lg border border-border"
                  />
                </a>
              ) : (
                <p className="text-xs text-muted">
                  Screenshot tidak tersedia untuk run ini. Jalankan ulang AI Test
                  untuk menghasilkan bukti baru.
                </p>
              )}
            </figure>
          )}
          <pre className="max-h-96 overflow-auto rounded-lg bg-sidebar p-4 text-xs leading-relaxed text-[#e3ebe3]">
            {logRun.runner_log || "Log tidak tersedia untuk run ini."}
          </pre>
        </div>
      )}

      {mode !== "form" && (
      <div className="card overflow-hidden">
        <div className="border-b border-border p-5">
          <h2 className="font-semibold text-ink">
            {mode === "queue" ? "Antrean" : "Hasil & Riwayat"}
          </h2>
        </div>
        <div className="table-scroll">
          <table className="w-full text-sm table-cards table-sticky-actions">
            <caption className="sr-only">Daftar AI test run</caption>
            <thead className="table-head">
              <tr>
                <th scope="col" className="table-th">Waktu</th>
                <th scope="col" className="table-th">Fitur</th>
                <th scope="col" className="table-th">Target</th>
                <th scope="col" className="table-th">Tujuan</th>
                <th scope="col" className="table-th">Status</th>
                <th scope="col" className="table-th">Hasil</th>
                <th scope="col" className="table-th text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleRuns.map((r) => (
                  <tr key={r.id} className="align-top transition hover:bg-soft/60">
                    <td data-label="Waktu" className="whitespace-nowrap px-3 py-3 text-xs tabular-nums text-muted">
                      {new Date(r.created_at).toLocaleString("id-ID")}
                    </td>
                    <td data-label="Fitur" className="px-3 py-3">
                      <div className="font-medium text-ink">{r.feature_name}</div>
                      <div className="mt-0.5 text-xs text-muted">{r.category}</div>
                    </td>
                    <td data-label="Target" className="px-3 py-3 text-xs text-muted sm:max-w-44 sm:truncate" title={r.target_url}>
                      <a href={r.target_url} target="_blank" rel="noreferrer" className="break-all underline underline-offset-2 sm:break-normal">
                        {r.target_url}
                      </a>
                    </td>
                    <td data-label="Tujuan" className="max-w-64 px-3 py-3 text-ink">
                      <div className="line-clamp-3">{r.goal}</div>
                      {r.success_criteria && <div className="mt-1 line-clamp-2 text-xs text-muted">Kriteria: {r.success_criteria}</div>}
                      {r.error && <div className="mt-1 text-xs text-ink">Error: {r.error}</div>}
                    </td>
                    <td data-label="Status" className="px-3 py-3">
                      <span className={`badge ${r.status === "completed" ? "badge-pass" : r.status === "failed" || r.status === "error" ? "badge-fail" : "badge-neutral"}`}>
                        {aiStatusLabel(r.status)}
                      </span>
                    </td>
                    <td data-label="Hasil" className="px-3 py-3">
                      {r.result ? (
                        <span className={`badge ${r.result === "pass" ? "badge-pass" : "badge-fail"}`}>
                          {r.result === "pass" ? "BERHASIL" : "GAGAL"}
                        </span>
                      ) : "—"}
                      {r.evidence_path && (
                        <a href={evidenceHref(r.evidence_path)} target="_blank" rel="noreferrer" className="ml-2 text-xs underline underline-offset-2">
                          Bukti
                        </a>
                      )}
                    </td>
                    <td data-label="Aksi" className="action-cell whitespace-nowrap px-3 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1">
                        {r.status === "queued" && (
                          <button
                            type="button"
                            disabled={actingId === r.id}
                            onClick={() => void cancelRun(r.id)}
                            className="action-link min-h-9 px-1.5 text-xs text-ink disabled:opacity-50"
                          >
                            Batalkan
                          </button>
                        )}
                        {r.has_log ? (
                          <button
                            type="button"
                            disabled={logBusy}
                            onClick={() => void openLog(r.id)}
                            className="action-link min-h-9 px-1.5 text-xs text-ink"
                          >
                            Log
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled
                            title="Log tidak tersedia untuk run lama"
                            className="action-link min-h-9 cursor-not-allowed px-1.5 text-xs text-muted"
                          >
                            Log
                          </button>
                        )}
                        {r.status === "completed" && !r.confirmed_session_id ? (
                          <>
                            <Link href={`/pengujian-baru?ai_run=${r.id}`} className="action-link min-h-9 px-1.5 text-xs text-ink">
                              Konfirmasi
                            </Link>
                            <button
                              type="button"
                              disabled={actingId === r.id}
                              onClick={() => void rejectRun(r.id)}
                              className="action-link min-h-9 px-1.5 text-xs text-ink disabled:opacity-50"
                            >
                              Tolak
                            </button>
                          </>
                        ) : r.confirmed_session_id ? (
                          <span className="px-1.5 text-xs text-muted">Tersimpan</span>
                        ) : null}
                        {r.status !== "running" && (
                          <button
                            type="button"
                            disabled={actingId === r.id}
                            onClick={() => void removeRun(r.id, r.confirmed_session_id !== null)}
                            className="action-link min-h-9 px-1.5 text-xs text-muted disabled:opacity-50"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
              ))}
            </tbody>
          </table>
          {visibleRuns.length === 0 && (
            <div className="empty-state border-t border-border">
              <span className="empty-icon" aria-hidden>
                {mode === "queue" ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
                )}
              </span>
              <p className="empty-title">{mode === "queue" ? "Antrean kosong" : "Belum ada hasil AI"}</p>
              <p className="empty-hint">
                {mode === "queue"
                  ? "Ajukan pengujian di halaman AI Test agar muncul di antrean ini."
                  : "Hasil pengujian otomatis akan muncul di sini setelah selesai dijalankan."}
              </p>
            </div>
          )}
        </div>
      </div>
      )}

      {isKetua && (
        <div className="alert-info text-sm">
          Catatan operasional (Ketua Tim): runner AI berjalan terpisah dari Vercel. Jalankan{" "}
          <code className="font-mono">npm run ai-runner</code> di server/VPS atau gunakan
          GitHub Actions terjadwal untuk memproses antrean.
        </div>
      )}
    </div>
  );
}
