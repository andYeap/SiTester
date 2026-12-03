"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useState } from "react";

import { useConfirm } from "@/components/ui/ConfirmDialog";
import { severityLabel, statusLabel } from "@/lib/labels";

type Defect = {
  id: number;
  feature_id: number;
  feature_name: string;
  project_name: string | null;
  test_cycle: string | null;
  title: string;
  severity: string | null;
  status: string;
  assignee: string | null;
  fix_reference: string | null;
  note: string | null;
  created_by: string;
  creator_name: string | null;
  verifier_name: string | null;
  verified_at: string | null;
  created_at: string;
};

type FeatureOption = {
  id: number;
  name: string;
  is_universal: boolean;
  project_names: string[];
};
type CycleOption = { name: string; project_name: string | null };

const STATUSES = ["open", "reopened", "fixed", "verified", "closed"];

const TRANSITIONS: Record<string, string[]> = {
  open: ["fixed"],
  reopened: ["fixed"],
  fixed: ["verified", "reopened"],
  verified: ["closed", "reopened"],
  closed: ["reopened"],
};

const allowedNext = (s: string) => TRANSITIONS[s] ?? [];

// Judul otomatis menyimpan nama fitur; kolom Fitur sudah menampilkannya.
function defectTitle(d: Defect) {
  const raw = d.title.replace(/^Temuan:\s*/, "");
  if (raw === d.feature_name) return "Dijumpai saat pengujian";
  if (raw.startsWith(`${d.feature_name} — `)) return raw.slice(d.feature_name.length + 3);
  return raw || "—";
}

export default function DefectView({
  isKetua,
  userId,
  initialFeatureId = "",
}: {
  isKetua: boolean;
  userId: string;
  initialFeatureId?: string;
}) {
  const { confirm, confirmDialog } = useConfirm();
  const [defects, setDefects] = useState<Defect[]>([]);
  const [status, setStatus] = useState("");
  const [featureId, setFeatureId] = useState(initialFeatureId);
  const [project, setProject] = useState("");
  const [cycle, setCycle] = useState("");
  const [severity, setSeverity] = useState("");
  const [q, setQ] = useState("");
  const [appliedQ, setAppliedQ] = useState("");
  const [features, setFeatures] = useState<FeatureOption[]>([]);
  const [cycles, setCycles] = useState<CycleOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<{
    id: number;
    assignee: string;
    fix_reference: string;
    note: string;
  } | null>(null);
  const [detailBusy, setDetailBusy] = useState(false);
  const canManage = (d: Defect) => isKetua || d.created_by === userId;

  const load = useCallback(async () => {
    try {
      const sp = new URLSearchParams();
      if (status) sp.set("status", status);
      if (featureId) sp.set("feature_id", featureId);
      if (project) sp.set("project", project);
      if (cycle) sp.set("cycle", cycle);
      if (severity) sp.set("severity", severity);
      if (appliedQ) sp.set("q", appliedQ);
      const res = await fetch(`/api/v1/defects?${sp}`);
      const data = (await res.json()) as { defects?: Defect[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal memuat temuan.");
      setDefects(data.defects ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat temuan.");
    } finally {
      setLoading(false);
    }
  }, [status, featureId, project, cycle, severity, appliedQ]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    fetch("/api/v1/features")
      .then((r) => r.json())
      .then((d: { features?: FeatureOption[] }) => setFeatures(d.features ?? []))
      .catch(() => undefined);
    fetch("/api/v1/test-cycles")
      .then((r) => r.json())
      .then((d: { cycles?: CycleOption[] }) => setCycles(d.cycles ?? []))
      .catch(() => undefined);
  }, []);

  async function update(d: Defect, next: string) {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/defects/${d.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal memperbarui temuan.");
      setInfo(`Temuan "${d.title}" → ${statusLabel(next)}.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperbarui temuan.");
    }
  }

  function openDetail(d: Defect) {
    setError(null);
    setInfo(null);
    setDetail({
      id: d.id,
      assignee: d.assignee ?? "",
      fix_reference: d.fix_reference ?? "",
      note: d.note ?? "",
    });
  }

  async function saveDetail() {
    if (!detail) return;
    setError(null);
    setInfo(null);
    setDetailBusy(true);
    try {
      const res = await fetch(`/api/v1/defects/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignee: detail.assignee,
          fix_reference: detail.fix_reference,
          note: detail.note,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal memperbarui detail temuan.");
      setInfo("Detail temuan diperbarui.");
      setDetail(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperbarui detail temuan.");
    } finally {
      setDetailBusy(false);
    }
  }

  async function remove(d: Defect) {
    const firstOk = await confirm({
      title: `Hapus temuan "${d.title}"?`,
      message: "Hanya temuan ini yang dihapus. Riwayat pengujian tidak ikut terhapus.",
      confirmLabel: "Hapus temuan",
      tone: "danger",
    });
    if (!firstOk) return;
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      let res = await fetch(`/api/v1/defects/${d.id}`, { method: "DELETE" });
      let data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.status === 409) {
        const forceOk = await confirm({
          title: "Tetap hapus temuan?",
          message: `${data?.error ?? "Temuan ini sebaiknya tidak dihapus langsung."}\n\nTetap hapus temuan ini?`,
          confirmLabel: "Tetap hapus",
          tone: "danger",
        });
        if (!forceOk) return;
        res = await fetch(`/api/v1/defects/${d.id}?force=1`, { method: "DELETE" });
        data = (await res.json().catch(() => null)) as { error?: string } | null;
      }
      if (!res.ok) throw new Error(data?.error ?? "Gagal menghapus temuan.");
      setInfo(`Temuan "${d.title}" dihapus.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus temuan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {confirmDialog}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="page-title">Temuan</h1>
          <p className="page-subtitle">
            Setiap hasil Gagal otomatis tercatat sebagai temuan. Alur status: Terbuka → Diperbaiki → Terverifikasi → Selesai.
            {isKetua ? " Hanya ketua tim yang dapat memverifikasi." : ""}
          </p>
        </div>
        <button onClick={() => { setLoading(true); void load(); }} className="btn-soft shrink-0">
          Muat ulang
        </button>
      </div>

      {error && <div className="alert-err" role="alert">{error}</div>}
      {info && <div className="alert-ok" role="status">{info}</div>}

      <div className="card space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="defect-project" className="label text-xs">Proyek</label>
            <select id="defect-project" value={project} onChange={(e) => { setProject(e.target.value); setCycle(""); setFeatureId(""); }} className="input">
              <option value="">Semua</option>
              {[...new Set(cycles.map((c) => c.project_name).filter((p): p is string => Boolean(p)))].sort().map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="defect-cycle" className="label text-xs">Siklus</label>
            <select id="defect-cycle" value={cycle} onChange={(e) => setCycle(e.target.value)} className="input">
              <option value="">Semua</option>
              {cycles
                .filter((c) => !project || c.project_name === project)
                .map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="defect-status" className="label text-xs">Status</label>
            <select id="defect-status" value={status} onChange={(e) => setStatus(e.target.value)} className="input">
              <option value="">Semua</option>
              {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="defect-severity" className="label text-xs">Urgensi</label>
            <select id="defect-severity" value={severity} onChange={(e) => setSeverity(e.target.value)} className="input">
              <option value="">Semua</option>
              {["high", "medium", "low"].map((s) => <option key={s} value={s}>{severityLabel(s)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="defect-feature" className="label text-xs">Fitur</label>
            <select id="defect-feature" value={featureId} onChange={(e) => setFeatureId(e.target.value)} className="input">
              <option value="">Semua</option>
              {features.filter((f) => !project || f.is_universal || f.project_names.includes(project)).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <form
            className="sm:col-span-2 lg:col-span-3"
            onSubmit={(e) => { e.preventDefault(); setAppliedQ(q.trim()); }}
          >
            <label htmlFor="defect-q" className="label text-xs">Cari temuan</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                id="defect-q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Ketik judul temuan, nama fitur, atau PIC…"
                maxLength={100}
                className="input mt-0"
              />
              <button type="submit" className="btn-primary shrink-0">Cari</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="table-scroll">
          <table className="w-full text-sm table-cards table-sticky-actions">
            <caption className="sr-only">Daftar temuan</caption>
            <thead className="table-head">
              <tr>
                <th scope="col" className="table-th">Fitur</th>
                <th scope="col" className="table-th">Temuan</th>
                <th scope="col" className="table-th">Urgensi</th>
                <th scope="col" className="table-th">Ubah status</th>
                <th scope="col" className="table-th">Pelapor</th>
                <th scope="col" className="table-th text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-3"><div className="skeleton h-6" /></td></tr>
              ) : defects.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">Tidak ada temuan pada filter ini.</td></tr>
              ) : (
                defects.map((d) => (
                  <Fragment key={d.id}>
                    <tr className="align-top transition hover:bg-soft/60">
                      <td data-label="Fitur" className="px-4 py-3">
                        <Link href={`/fitur/${d.feature_id}`} className="font-medium text-ink underline-offset-2 hover:underline">
                          {d.feature_name}
                        </Link>
                        <div className="text-xs text-muted">
                          {d.project_name ?? "Tanpa proyek"}
                          {d.test_cycle ? ` · ${d.test_cycle}` : ""}
                        </div>
                        <div className="text-xs text-muted">{new Date(d.created_at).toLocaleDateString("id-ID")}</div>
                      </td>
                      <td data-label="Temuan" className="px-4 py-3 text-ink">
                        {defectTitle(d)}
                        {d.fix_reference && <div className="text-xs text-muted">Perbaikan: {d.fix_reference}</div>}
                      </td>
                      <td data-label="Urgensi" className="px-4 py-3">
                        {d.severity ? <span className="badge badge-outline">{severityLabel(d.severity)}</span> : "—"}
                      </td>
                      <td data-label="Ubah status" className="px-4 py-3">
                        <select
                          aria-label={`Ubah status temuan ${d.title}`}
                          value={d.status}
                          disabled={!canManage(d)}
                          title={!canManage(d) ? "Hanya pelapor atau ketua tim yang dapat mengubah status." : undefined}
                          onChange={(e) => {
                            const next = e.target.value;
                            if (next !== d.status) void update(d, next);
                          }}
                          className="input mt-0 w-44 max-w-full text-xs"
                        >
                          {STATUSES.filter((s) => s === d.status || allowedNext(d.status).includes(s)).map((s) => {
                            const ketuaOnly = s === "verified" && !isKetua;
                            return (
                              <option
                                key={s}
                                value={s}
                                disabled={ketuaOnly}
                              >
                                {statusLabel(s)}
                                {ketuaOnly ? " (khusus ketua)" : ""}
                              </option>
                            );
                          })}
                        </select>
                        {d.verifier_name && (
                          <div className="mt-1 text-xs text-muted">oleh {d.verifier_name}</div>
                        )}
                      </td>
                      <td data-label="Pelapor" className="whitespace-nowrap px-4 py-3 text-muted">{d.creator_name ?? "—"}</td>
                      <td data-label="Aksi" className="action-cell whitespace-nowrap px-4 py-3 text-right">
                        <span className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => (detail?.id === d.id ? setDetail(null) : openDetail(d))}
                            className="action-link min-h-9 px-2 text-xs text-ink"
                          >
                            {detail?.id === d.id ? "Tutup" : "Detail"}
                          </button>
                          {isKetua && (
                            <button
                              type="button"
                              onClick={() => void remove(d)}
                              className="action-link min-h-9 px-2 text-xs text-muted"
                            >
                              Hapus
                            </button>
                          )}
                        </span>
                      </td>
                    </tr>
                    {detail?.id === d.id && (
                      <tr className="bg-paper">
                        <td colSpan={6} className="px-4 py-4">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label htmlFor={`defect-assignee-${d.id}`} className="label text-xs">Penanggung jawab (PIC)</label>
                              <input
                                id={`defect-assignee-${d.id}`}
                                value={detail.assignee}
                                onChange={(e) => setDetail((prev) => (prev ? { ...prev, assignee: e.target.value } : prev))}
                                placeholder="Mis. Tim Frontend atau nama developer"
                                maxLength={255}
                                disabled={!canManage(d)}
                                className="input"
                              />
                            </div>
                            <div>
                              <label htmlFor={`defect-fix-${d.id}`} className="label text-xs">Referensi perbaikan</label>
                              <input
                                id={`defect-fix-${d.id}`}
                                value={detail.fix_reference}
                                onChange={(e) => setDetail((prev) => (prev ? { ...prev, fix_reference: e.target.value } : prev))}
                                placeholder="Mis. Build 1.4.2, nomor PR, atau commit"
                                maxLength={1000}
                                disabled={!canManage(d)}
                                className="input"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label htmlFor={`defect-note-${d.id}`} className="label text-xs">Catatan tindak lanjut</label>
                              <textarea
                                id={`defect-note-${d.id}`}
                                value={detail.note}
                                onChange={(e) => setDetail((prev) => (prev ? { ...prev, note: e.target.value } : prev))}
                                placeholder="Tambahkan konteks perbaikan atau hasil pengecekan ulang…"
                                rows={2}
                                maxLength={2000}
                                disabled={!canManage(d)}
                                className="input"
                              />
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            {canManage(d) ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void saveDetail()}
                                  disabled={detailBusy}
                                  className="btn-primary disabled:opacity-50"
                                >
                                  {detailBusy ? "Menyimpan…" : "Simpan detail"}
                                </button>
                                <button type="button" onClick={() => setDetail(null)} className="action-link">
                                  Batal
                                </button>
                              </>
                            ) : (
                              <p className="text-xs text-muted">
                                Hanya pelapor temuan atau ketua tim yang dapat mengubah detail ini.
                              </p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
