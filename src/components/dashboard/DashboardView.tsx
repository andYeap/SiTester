"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";

import { statusLabel } from "@/lib/labels";
import type { Stats } from "@/lib/stats";

const DashboardCharts = dynamic(() => import("./DashboardCharts"), {
  ssr: false,
  loading: () => (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3" aria-hidden>
      <div className="card space-y-3 p-5 lg:col-span-2">
        <div className="skeleton h-5 w-48" />
        <div className="skeleton h-64" />
      </div>
      <div className="card space-y-3 p-5">
        <div className="skeleton h-5 w-40" />
        <div className="skeleton mx-auto h-48 w-48 !rounded-full" />
        <div className="skeleton h-4 w-32" />
      </div>
    </div>
  ),
});

export default function DashboardView({
  isKetua,
  initialCycles,
  initialProjects,
  initialStats,
}: {
  isKetua: boolean;
  initialCycles: string[];
  initialProjects: string[];
  initialStats: Stats;
}) {
  const [stats, setStats] = useState<Stats>(initialStats);
  const [range, setRange] = useState<7 | 30>(initialStats.range);
  const [cycle, setCycle] = useState(initialStats.cycle ?? "");
  const [project, setProject] = useState(initialStats.project ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function reload(nextRange: 7 | 30, nextCycle: string, nextProject: string) {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ range: String(nextRange) });
      if (nextCycle) sp.set("cycle", nextCycle);
      if (nextProject) sp.set("project", nextProject);
      const res = await fetch(`/api/v1/dashboard/stats?${sp}`);
      if (!res.ok) {
        setError("Gagal memuat statistik.");
        return;
      }
      setStats((await res.json()) as Stats);
    } catch {
      setError("Gagal memuat statistik.");
    } finally {
      setLoading(false);
    }
  }

  function changeRange(next: 7 | 30) {
    setRange(next);
    reload(next, cycle, project).catch(() => setError("Gagal memuat statistik."));
  }

  function changeCycle(next: string) {
    setCycle(next);
    reload(range, next, project).catch(() => setError("Gagal memuat statistik."));
  }

  function changeProject(next: string) {
    setProject(next);
    setCycle("");
    reload(range, "", next).catch(() => setError("Gagal memuat statistik."));
  }

  const dailyData = (stats?.daily.labels ?? []).map((label, i) => ({
    label,
    total: stats?.daily.values[i] ?? 0,
  }));
  const pieData = stats
    ? [
        { name: "Berhasil", value: stats.distribution.pass, color: "#3f6f4f" },
        { name: "Gagal", value: stats.distribution.fail, color: "#b04a4a" },
      ]
    : [];

  const cards = [
    { label: "Pengujian Bulan Ini", value: stats?.summary.total_bulan_ini ?? "—", top: "bg-sage", text: "text-ink", note: null },
    { label: "Berhasil Bulan Ini", value: stats?.summary.pass_bulan_ini ?? "—", top: "bg-success", text: "text-ink", note: null },
    { label: "Gagal Bulan Ini", value: stats?.summary.fail_bulan_ini ?? "—", top: "bg-danger", text: "text-ink", note: null },
    {
      label: "Fitur Belum Diuji" + (isKetua ? "" : " (tim)"),
      value: stats?.summary.fitur_belum_diuji ?? "—",
      top: "bg-pending",
      text: "text-ink",
      note: isKetua ? "Cakupan seluruh tim" : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="page-title">Dashboard</h1>
            {stats?.cycle && <span className="badge badge-neutral">Siklus {stats.cycle}</span>}
            {stats?.project && <span className="badge badge-neutral">Proyek {stats.project}</span>}
          </div>
          <p className="page-subtitle">Ringkasan hasil pengujian {isKetua ? "tim" : "Anda"}.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="dash-proyek" className="text-sm font-medium text-muted">Proyek</label>
          <select
            id="dash-proyek"
            value={project}
            onChange={(e) => changeProject(e.target.value)}
            disabled={loading}
            className="input mt-0 w-auto rounded-xl border-input-border text-sm shadow-sm focus:border-primary focus:ring-primary"
          >
            <option value="">Semua proyek</option>
            {initialProjects.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <label htmlFor="dash-siklus" className="text-sm font-medium text-muted">Siklus</label>
          <select
            id="dash-siklus"
            value={cycle}
            onChange={(e) => changeCycle(e.target.value)}
            disabled={loading}
            className="input mt-0 w-auto rounded-xl border-input-border text-sm shadow-sm focus:border-primary focus:ring-primary"
          >
            <option value="">Semua siklus</option>
            {initialCycles.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <span aria-live="polite" className="text-sm text-muted">{loading ? "Memuat…" : ""}</span>
        </div>
      </div>
      {error && <div className="alert-err" role="alert">{error}</div>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="card relative overflow-hidden p-5">
            <div className={`absolute inset-x-0 top-0 h-1 ${c.top}`} aria-hidden />
            <div className="text-sm font-medium text-muted">{c.label}</div>
            <div className={`mt-1 text-3xl font-extrabold tracking-tight tabular-nums ${c.text}`}>{c.value}</div>
            {c.note && <div className="mt-1 text-xs text-muted">{c.note}</div>}
          </div>
        ))}
      </div>

      {isKetua && (stats?.summary.permohonan_pending ?? 0) > 0 && (
        <div className="alert-warn flex items-center justify-between">
          <span>{stats?.summary.permohonan_pending} permohonan pengujian ulang dari tim menunggu persetujuan Anda.</span>
          <Link href="/permohonan" className="text-sm font-semibold underline underline-offset-2">Lihat permohonan</Link>
        </div>
      )}

      {stats?.myTasks && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="card p-5">
            <h2 className="mb-3 font-semibold text-ink">Belum saya uji</h2>
            {stats.myTasks.untestedFeatures.length === 0 ? (
              <p className="text-sm text-muted">Semua fitur dalam lingkup ini sudah Anda uji.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {stats.myTasks.untestedFeatures.map((f) => (
                  <li key={f.id}>
                    <Link href={`/pengujian-baru?feature=${f.id}${stats.cycle ? `&cycle=${encodeURIComponent(stats.cycle)}` : ""}`}
                      className="action-link min-h-9 px-1"
                    >
                      {f.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card p-5">
            <h2 className="mb-3 font-semibold text-ink">
              {isKetua ? "Permohonan uji ulang saya" : "Permintaan uji ulang"}
            </h2>
            {stats.myTasks.readyApprovals > 0 && (
              <p className="mb-2 inline-flex rounded-full border border-primary bg-primary px-3 py-1 text-xs font-semibold text-surface">
                {stats.myTasks.readyApprovals} siap diuji ulang
              </p>
            )}
            {stats.myTasks.myPendingRequests.length === 0 ? (
              <p className="text-sm text-muted">
                {isKetua
                  ? "Tidak ada permohonan pribadi yang menunggu."
                  : "Tidak ada permintaan uji ulang."}
              </p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {stats.myTasks.myPendingRequests.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-ink">{r.feature_name}</span>
                    {r.expired ? (
                      <span className="badge badge-outline shrink-0 text-[10px]">Kedaluwarsa</span>
                    ) : (
                      <span className="shrink-0 text-xs text-muted">
                        s.d. {new Date(r.expires_at).toLocaleDateString("id-ID")}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card p-5">
            <h2 className="mb-3 font-semibold text-ink">Temuan terbuka</h2>
            {stats.myTasks.openDefects.length === 0 ? (
              <p className="text-sm text-muted">Tidak ada temuan yang perlu ditindak.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {stats.myTasks.openDefects.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2">
                    <Link href={`/defect?feature_id=${d.feature_id}`} className="truncate text-ink underline-offset-2 hover:underline">
                      {d.feature_name}
                    </Link>
                    <span className="badge badge-outline shrink-0 text-[10px]">{statusLabel(d.status)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {stats?.cycle && (
        <div className="card space-y-3 p-5" role="region" aria-label={`Ringkasan lingkup ${stats.cycle}`}>
          {stats.brief ? (
            <div className="alert-info">
              <p className="font-semibold">Instruksi {stats.cycle}</p>
              <p className="whitespace-pre-wrap">{stats.brief}</p>
            </div>
          ) : null}
          {stats.scope && stats.scope.total > 0 ? (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold text-ink">Cakupan siklus: {stats.scope.tested} dari {stats.scope.total} fitur teruji</h2>
                <span className="text-sm tabular-nums text-muted">
                  {stats.scope.total === 0 ? 0 : Math.round((stats.scope.tested / stats.scope.total) * 100)}%
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={stats.scope.tested} aria-valuemin={0} aria-valuemax={stats.scope.total} aria-label={`Kemajuan ${stats.cycle}`}>
                <div className="h-full bg-primary transition-all" style={{ width: `${stats.scope.total === 0 ? 0 : (stats.scope.tested / stats.scope.total) * 100}%` }} />
              </div>
              {stats.scope.untested.length > 0 ? (
                <div className="mt-3">
                  <p className="text-sm font-medium text-ink">Belum diuji di siklus ini:</p>
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {stats.scope.untested.map((n) => (
                      <li key={n} className="badge badge-neutral">{n}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted">Semua fitur dalam lingkup sudah diuji.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">
              Siklus ini mencakup semua fitur aktif — tidak ada daftar khusus.
            </p>
          )}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3" aria-hidden>
          <div className="card space-y-3 p-5 lg:col-span-2">
            <div className="skeleton h-5 w-48" />
            <div className="skeleton h-64" />
          </div>
          <div className="card space-y-3 p-5">
            <div className="skeleton h-5 w-40" />
            <div className="skeleton mx-auto h-48 w-48 !rounded-full" />
            <div className="skeleton h-4 w-32" />
          </div>
        </div>
      ) : (
        <DashboardCharts
          dailyData={dailyData}
          pieData={pieData}
          range={range}
          cycle={cycle || null}
          loading={loading}
          onChangeRange={changeRange}
        />
      )}

      <div className="card p-5">
        <h2 className="mb-4 font-semibold text-ink">Fitur Paling Sering Diuji</h2>
        {loading ? (
          <div className="space-y-3" aria-hidden>
            <div className="skeleton h-8" />
            <div className="skeleton h-8" />
            <div className="skeleton h-8" />
          </div>
        ) : (stats?.perFeature.length ?? 0) === 0 ? (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="M9 12h6M9 16h6" /></svg></span>
            <p className="empty-title">Belum ada data pengujian</p>
            <p className="empty-hint">Catat hasil pengujian pertama agar grafik dan daftar ini terisi.</p>
            <Link href="/pengujian-baru" className="btn-primary mt-2">Catat Pengujian</Link>
          </div>
        ) : (
        <div className="space-y-1.5">
          {(stats?.perFeature ?? []).map((f) => (
            <Link
              key={f.id}
              href={`/fitur/${f.id}`}
              className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-sm transition hover:bg-soft/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="font-medium text-ink underline-offset-2 hover:underline">{f.name}</span>
                {f.last_result ? (
                  <span className={`badge ${f.last_result === "pass" ? "badge-pass" : "badge-fail"}`}>
                    {f.last_result === "pass" ? "BERHASIL" : "GAGAL"}
                  </span>
                ) : (
                  <span className="badge badge-neutral">Belum diuji</span>
                )}
              </div>
              <span className="shrink-0 tabular-nums text-muted">{f.count}x</span>
            </Link>
          ))}
        </div>
        )}
      </div>
    </div>
  );
}
