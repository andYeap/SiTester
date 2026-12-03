"use client";

import { useCallback, useState } from "react";

import { useConfirm } from "@/components/ui/ConfirmDialog";
import { fetchJson } from "@/lib/client-api";

type Cycle = {
  id: number;
  name: string;
  description: string | null;
  brief: string | null;
  project_name: string | null;
  is_active: boolean;
  test_count: number;
  scope_count: number;
  feature_ids: number[];
};

type FeatureOpt = { id: number; name: string; is_universal: boolean; projects: string[] };

export default function CycleManager({ initialCycles, initialFeatures, projects }: { initialCycles: Cycle[]; initialFeatures: FeatureOpt[]; projects: string[] }) {
  const { confirm, confirmDialog } = useConfirm();
  const [cycles, setCycles] = useState<Cycle[]>(initialCycles);
  const [features] = useState<FeatureOpt[]>(initialFeatures);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [brief, setBrief] = useState("");
  const [projectName, setProjectName] = useState("");
  const [scopeIds, setScopeIds] = useState<number[]>([]);
  const [scopeSearch, setScopeSearch] = useState("");
  const [editing, setEditing] = useState<Cycle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [filterQ, setFilterQ] = useState("");
  const [filterProject, setFilterProject] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const filteredCycles = cycles.filter((c) => {
    const q = filterQ.trim().toLowerCase();
    if (filterProject && c.project_name !== filterProject) return false;
    if (filterStatus === "active" && !c.is_active) return false;
    if (filterStatus === "inactive" && c.is_active) return false;
    if (
      q &&
      ![c.name, c.description ?? "", c.brief ?? "", c.project_name ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q)
    ) {
      return false;
    }
    return true;
  });

  const load = useCallback(async () => {
    const data = await fetchJson<{ cycles: Cycle[] }>("/api/v1/test-cycles");
    setCycles(data.cycles);
  }, []);


  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      const payload = {
        name,
        description: description || null,
        brief: brief || null,
        project_name: projectName || null,
        is_active: editing ? editing.is_active : true,
        feature_ids: scopeIds,
      };
      if (editing) {
        await fetchJson(`/api/v1/test-cycles/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        setInfo("Siklus berhasil diperbarui.");
      } else {
        await fetchJson("/api/v1/test-cycles", { method: "POST", body: JSON.stringify(payload) });
        setInfo("Siklus berhasil ditambahkan.");
      }
      resetForm();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  function resetForm() {
    setName("");
    setDescription("");
    setBrief("");
    setProjectName("");
    setScopeIds([]);
    setScopeSearch("");
    setEditing(null);
  }

  function startEdit(c: Cycle) {
    setEditing(c);
    setName(c.name);
    setDescription(c.description ?? "");
    setBrief(c.brief ?? "");
    setProjectName(c.project_name ?? "");
    setScopeIds(c.feature_ids ?? []);
    setScopeSearch("");
  }

  function toggleScope(id: number) {
    setScopeIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const filteredFeatures = features.filter((f) => {
    if (projectName && !f.is_universal && !f.projects.includes(projectName)) return false;
    const q = scopeSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) ||
      f.projects.some((p) => p.toLowerCase().includes(q))
    );
  });

  async function toggle(c: Cycle) {
    setError(null);
    try {
      await fetchJson(`/api/v1/test-cycles/${c.id}`, {
        method: "PUT",
        body: JSON.stringify({ name: c.name, description: c.description, brief: c.brief ?? null, project_name: c.project_name, is_active: !c.is_active, feature_ids: c.feature_ids }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  async function remove(c: Cycle) {
    const ok = await confirm({
      title: `Hapus siklus "${c.name}"?`,
      message: "Siklus akan dihapus permanen jika belum dipakai di riwayat pengujian.",
      confirmLabel: "Hapus siklus",
      tone: "danger",
    });
    if (!ok) return;
    setError(null);
    try {
      await fetchJson(`/api/v1/test-cycles/${c.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  return (
    <div className="space-y-6">
      {confirmDialog}
      <div>
        <h1 className="page-title">Siklus Pengujian</h1>
        <p className="page-subtitle">Kelompokkan pengujian per ronde (cth: R1, R2). Tes pertama di siklus baru selalu boleh.</p>
      </div>
      {error && <div className="alert-err" role="alert">{error}</div>}
      {info && <div className="alert-ok" role="status">{info}</div>}
      <form onSubmit={submit} className="card-pad space-y-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <label htmlFor="siklus-nama" className="label">Nama siklus</label>
              <input id="siklus-nama" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="Mis. Rilis 1.0 atau Sprint 4" className="input" />
            </div>
            <div>
              <label htmlFor="siklus-deskripsi" className="label">Deskripsi <span className="font-normal text-muted">(opsional)</span></label>
              <textarea id="siklus-deskripsi" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Ringkasan tujuan atau catatan rilis pada siklus ini…" className="input" />
            </div>
            <div>
              <label htmlFor="siklus-brief" className="label">Instruksi untuk tester <span className="font-normal text-muted">(opsional)</span></label>
              <textarea id="siklus-brief" value={brief} onChange={(e) => setBrief(e.target.value)} rows={3} maxLength={2000}
                placeholder="Mis. Fokus uji ulang checkout setelah perbaikan #12. Abaikan notifikasi karena belum dirilis."
                className="input" />
              <p className="hint">Akan tampil sebagai catatan khusus saat tester memilih siklus ini.</p>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <label htmlFor="siklus-proyek" className="label">Proyek siklus <span className="font-normal text-muted">(opsional)</span></label>
              <select id="siklus-proyek" value={projectName} onChange={(e) => {
                const p = e.target.value;
                setProjectName(p);
                if (p) {
                  setScopeIds((prev) =>
                    prev.filter((id) => {
                      const f = features.find((x) => x.id === id);
                      return !f || f.is_universal || f.projects.includes(p);
                    }),
                  );
                }
              }} className="input">
                <option value="">Tidak terikat proyek</option>
                {projects.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <p className="hint">Jika dipilih, pilihan fitur di bawah hanya menampilkan fitur universal dan fitur khusus proyek ini.</p>
            </div>
            <div>
              <span id="siklus-scope-label" className="label">Lingkup fitur <span className="font-normal text-muted">(opsional — kosong = semua fitur)</span></span>
              <div className="mt-2 rounded-xl border border-border p-3">
                <input
                  type="search"
                  value={scopeSearch}
                  onChange={(e) => setScopeSearch(e.target.value)}
                  placeholder="Cari fitur…"
                  aria-label="Cari fitur untuk lingkup"
                  className="input"
                />
                <div className="mt-2 max-h-56 space-y-1 overflow-auto pr-1" role="group" aria-labelledby="siklus-scope-label">
                  {filteredFeatures.length === 0 && (
                    <p className="py-2 text-center text-sm text-muted">Tidak ada fitur yang cocok.</p>
                  )}
                  {filteredFeatures.map((f) => (
                    <label key={f.id} className="flex min-h-11 cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-soft/60">
                      <input
                        type="checkbox"
                        checked={scopeIds.includes(f.id)}
                        onChange={() => toggleScope(f.id)}
                        className="mt-1 h-4 w-4 accent-primary"
                      />
                      <span className="text-sm">
                        <span className="block font-medium text-ink">{f.name}</span>
                        <span className="block text-xs text-muted">
                          {f.is_universal ? "Semua proyek" : f.projects.join(", ")}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
                <p className="hint mt-2">{scopeIds.length === 0 ? "Kosong = semua fitur aktif boleh diuji di siklus ini." : `${scopeIds.length} fitur dipilih.`}</p>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <button className="btn-primary">{editing ? "Simpan perubahan" : "+ Tambah siklus"}</button>
          {editing && <button type="button" onClick={resetForm} className="action-link">Batal</button>}
        </div>
      </form>

      <div className="card grid gap-3 p-4 sm:grid-cols-3">
        <div>
          <label htmlFor="siklus-cari" className="label text-xs">Cari siklus</label>
          <input id="siklus-cari" value={filterQ} onChange={(e) => setFilterQ(e.target.value)} placeholder="Nama siklus, deskripsi, atau instruksi…" className="input" />
        </div>
        <div>
          <label htmlFor="siklus-filter-proyek" className="label text-xs">Proyek</label>
          <select id="siklus-filter-proyek" value={filterProject} onChange={(e) => setFilterProject(e.target.value)} className="input">
            <option value="">Semua</option>
            {projects.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="siklus-filter-status" className="label text-xs">Status</label>
          <select id="siklus-filter-status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="input">
            <option value="">Semua</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
      </div>

      <div className="card min-w-0 overflow-hidden">
        <div className="table-scroll">
          <table className="table-cards table-sticky-actions w-full text-sm">
            <caption className="sr-only">Daftar siklus pengujian</caption>
            <thead className="table-head">
              <tr>
                <th scope="col" className="table-th">Nama</th>
                <th scope="col" className="table-th">Proyek siklus</th>
                <th scope="col" className="table-th">Status</th>
                <th scope="col" className="table-th">Jumlah Uji</th>
                <th scope="col" className="table-th text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredCycles.map((c) => (
                <tr key={c.id} className="transition hover:bg-soft/60">
                  <td data-label="Nama" className="px-4 py-3">
                    <div className="font-medium text-ink">{c.name}</div>
                    <div className="mt-0.5 line-clamp-2 text-xs text-muted">
                      {c.description ?? "Tanpa deskripsi"} · {c.scope_count > 0 ? `${c.scope_count} fitur` : "Semua fitur"}
                    </div>
                  </td>
                  <td data-label="Proyek siklus" className="px-4 py-3 text-muted">{c.project_name ?? "Tidak terikat proyek"}</td>
                  <td data-label="Status" className="px-4 py-3">
                    <button
                      onClick={() => toggle(c)}
                      aria-pressed={c.is_active}
                      className={`badge relative transition after:absolute after:-inset-3 after:content-[''] hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${c.is_active ? "badge-pass" : "badge-neutral"}`}
                    >
                      {c.is_active ? "Aktif" : "Nonaktif"}
                    </button>
                  </td>
                  <td data-label="Jumlah Uji" className="px-4 py-3 text-muted">{c.test_count}</td>
                  <td data-label="Aksi" className="action-cell px-4 py-3 text-right">
                    <span className="inline-flex flex-wrap justify-end gap-1">
                      <button onClick={() => startEdit(c)} className="action-link text-ink">Edit</button>
                      <button onClick={() => remove(c)} className="action-link text-ink">Hapus</button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredCycles.length === 0 && (
            <div className="empty-state border-t border-border">
              <span className="empty-icon" aria-hidden>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
              </span>
              <p className="empty-title">{cycles.length === 0 ? "Belum ada siklus" : "Tidak ada siklus pada filter ini"}</p>
              <p className="empty-hint">{cycles.length === 0 ? "Tambahkan siklus pertama lewat form di atas." : "Ubah atau kosongkan filter untuk melihat siklus lain."}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
