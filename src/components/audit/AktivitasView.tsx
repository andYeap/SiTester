"use client";

import { useState } from "react";

import type { SessionUser } from "@/lib/auth";
import { AUDIT_ACTIONS, auditActionLabel } from "@/lib/labels";

type LogRow = {
  id: number;
  actor_name: string | null;
  actor_role: string | null;
  action: string;
  target: string | null;
  changes: Record<string, unknown> | null;
  ip: string | null;
  created_at: string;
};

function formatChangeValue(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? "Ya" : "Tidak";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export default function AktivitasView({
  user,
  initialLogs,
}: {
  user: SessionUser;
  initialLogs: LogRow[];
}) {
  void user;
  const [logs, setLogs] = useState<LogRow[]>(initialLogs);
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function apply() {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (q) sp.set("q", q);
      if (action) sp.set("action", action);
      const res = await fetch(`/api/v1/audit-logs?${sp}`);
      if (!res.ok) {
        setError("Gagal memuat log aktivitas.");
        return;
      }
      const data = (await res.json()) as { logs: LogRow[] };
      setLogs(data.logs);
    } catch {
      setError("Tidak dapat menghubungi server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Log Aktivitas</h1>
        <p className="page-subtitle">
          Riwayat perubahan data master, koreksi pengujian, temuan, impor, dan AI Test.
        </p>
      </div>

      {error && <div className="alert-err" role="alert">{error}</div>}

      <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_260px_auto] lg:items-end">
        <div>
          <label htmlFor="audit-q" className="label text-xs">Cari aktivitas</label>
          <input
            id="audit-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void apply(); }}
            placeholder="Ketik pelaku, target, atau kata kunci…"
            className="input mt-1"
          />
        </div>
        <div>
          <label htmlFor="audit-action" className="label text-xs">Jenis aksi</label>
          <select id="audit-action" value={action} onChange={(e) => setAction(e.target.value)} className="input mt-1">
            <option value="">Semua aksi</option>
            {AUDIT_ACTIONS.map((a) => (
              <option key={a} value={a}>{auditActionLabel(a)}</option>
            ))}
          </select>
        </div>
        <button onClick={() => void apply()} disabled={loading} className="btn-primary disabled:opacity-50">
          {loading ? "Memuat…" : "Filter"}
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="table-scroll">
          <table className="min-w-full text-sm table-cards">
            <caption className="sr-only">Daftar log aktivitas</caption>
            <thead className="table-head">
              <tr>
                <th scope="col" className="table-th">Waktu</th>
                <th scope="col" className="table-th">Pelaku</th>
                <th scope="col" className="table-th">Aksi</th>
                <th scope="col" className="table-th">Target</th>
                <th scope="col" className="table-th">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((l) => {
                const detailText = l.changes
                  ? Object.entries(l.changes)
                      .map(([k, v]) => `${k}: ${formatChangeValue(v)}`)
                      .join(" · ")
                  : "—";
                return (
                  <tr key={l.id} className="transition hover:bg-soft/60">
                    <td data-label="Waktu" className="whitespace-nowrap px-4 py-3 text-muted">
                      {new Date(l.created_at).toLocaleString("id-ID")}
                    </td>
                    <td data-label="Pelaku" className="px-4 py-3 text-ink">
                      {l.actor_name ?? "—"}
                      {l.actor_role && (
                        <span className="ml-2 badge badge-neutral">
                          {l.actor_role === "ketua_tim" ? "Ketua" : "Tester"}
                        </span>
                      )}
                    </td>
                    <td data-label="Aksi" className="px-4 py-3 text-ink">
                      <span className="font-medium">{auditActionLabel(l.action)}</span>
                      <span className="block font-mono text-[11px] text-muted">{l.action}</span>
                    </td>
                    <td data-label="Target" className="px-4 py-3 text-ink">{l.target ?? "—"}</td>
                    <td data-label="Detail" className="max-w-xs truncate px-4 py-3 text-xs text-muted" title={detailText}>
                      {detailText}
                    </td>
                  </tr>
                );
              })}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-0">
                    <div className="empty-state">
                      <span className="empty-icon" aria-hidden>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>
                      </span>
                      <p className="empty-title">Belum ada aktivitas tercatat</p>
                      <p className="empty-hint">Perubahan data master, koreksi riwayat, temuan, dan AI Test akan tercatat di sini.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
