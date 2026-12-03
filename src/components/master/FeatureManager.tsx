"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    message?: string;
  };
  if (!res.ok) throw new Error(data.error ?? `Gagal (${res.status})`);
  return data;
}

type Feature = {
  id: number;
  name: string;
  description: string | null;
  is_universal: boolean;
  project_ids: number[];
  project_names: string[];
  is_active: boolean;
  verified: boolean;
  creator_name: string | null;
  test_count: number;
};

function ScopeBadges({ feature }: { feature: Feature }) {
  if (feature.is_universal) {
    return <span className="badge badge-outline">Semua proyek</span>;
  }
  if (feature.project_names.length === 0) {
    return <span className="badge badge-bug">Belum dipilih</span>;
  }
  const shown = feature.project_names.slice(0, 2);
  const rest = feature.project_names.length - shown.length;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {shown.map((name) => (
        <span key={name} className="badge badge-neutral">{name}</span>
      ))}
      {rest > 0 && (
        <span className="badge badge-neutral" title={feature.project_names.join(", ")}>
          +{rest} proyek
        </span>
      )}
    </span>
  );
}

export default function FeatureManager({ isKetua, initialFeatures, initialProjects }: { isKetua: boolean; initialFeatures: Feature[]; initialProjects: { id: number; name: string }[] }) {
  const [features, setFeatures] = useState<Feature[]>(initialFeatures);
  const [projects] = useState<{ id: number; name: string }[]>(initialProjects);
  const [name, setName] = useState("");
  const [universal, setUniversal] = useState(true);
  const [projectIds, setProjectIds] = useState<number[]>([]);
  const [editing, setEditing] = useState<Feature | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [filterQ, setFilterQ] = useState("");
  const [filterProject, setFilterProject] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterVerified, setFilterVerified] = useState("");
  const filteredFeatures = features.filter((f) => {
    const needle = filterQ.trim().toLowerCase();
    if (
      filterProject &&
      !f.is_universal &&
      !f.project_names.includes(filterProject)
    )
      return false;
    if (filterStatus === "active" && !f.is_active) return false;
    if (filterStatus === "inactive" && f.is_active) return false;
    if (filterVerified === "yes" && !f.verified) return false;
    if (filterVerified === "no" && f.verified) return false;
    if (
      needle &&
      ![f.name, f.project_names.join(" "), f.creator_name ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    ) {
      return false;
    }
    return true;
  });

  const load = useCallback(async () => {
    const data = (await api("/api/v1/features")) as { features: Feature[] };
    setFeatures(data.features);
  }, []);

  function resetForm() {
    setName("");
    setUniversal(true);
    setProjectIds([]);
    setEditing(null);
  }

  function toggleProject(id: number) {
    setProjectIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!universal && projectIds.length === 0) {
      setError("Pilih minimal satu proyek untuk fitur khusus proyek.");
      return;
    }
    try {
      if (editing) {
        await api(`/api/v1/features/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify({
            name,
            is_universal: universal,
            project_ids: universal ? [] : projectIds,
            is_active: editing.is_active,
          }),
        });
        setInfo("Fitur berhasil diperbarui.");
      } else {
        const data = (await api("/api/v1/features", {
          method: "POST",
          body: JSON.stringify({
            name,
            is_universal: universal,
            project_ids: universal ? [] : projectIds,
            is_active: true,
          }),
        })) as { message?: string };
        setInfo(data.message ?? "Fitur berhasil ditambahkan.");
      }
      resetForm();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  async function toggle(f: Feature) {
    setError(null);
    try {
      await api(`/api/v1/features/${f.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !f.is_active }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  async function verify(f: Feature) {
    setError(null);
    try {
      await api(`/api/v1/features/${f.id}/verify`, { method: "PATCH" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  async function remove(f: Feature) {
    if (!confirm(`Hapus fitur ${f.name}?`)) return;
    setError(null);
    try {
      await api(`/api/v1/features/${f.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Master Fitur</h1>
        <p className="page-subtitle">Daftar fitur yang bisa diuji. Tester boleh mengusulkan fitur baru.</p>
      </div>
      {error && <div className="alert-err" role="alert">{error}</div>}
      {info && <div className="alert-ok" role="status">{info}</div>}
      <form onSubmit={submit} className="card flex flex-wrap items-end gap-3 p-4">
        <div>
          <label htmlFor="fitur-nama" className="label text-xs">Nama Fitur</label>
          <input id="fitur-nama" value={name} onChange={(e) => setName(e.target.value)} required maxLength={255} placeholder="cth: Login admin" className="input" />
        </div>
        <div>
          <label htmlFor="fitur-cakupan" className="label text-xs">Cakupan proyek</label>
          <select
            id="fitur-cakupan"
            value={universal ? "all" : "specific"}
            onChange={(e) => setUniversal(e.target.value === "all")}
            className="input"
          >
            <option value="all">Semua proyek</option>
            <option value="specific">Proyek tertentu</option>
          </select>
          {universal && <p className="hint mt-1">Fitur akan muncul di semua proyek.</p>}
        </div>
        {!universal && (
          <fieldset className="w-full">
            <legend className="label text-xs">Pilih proyek</legend>
            {projects.length === 0 ? (
              <p className="hint">Belum ada proyek aktif. Tambahkan proyek dulu di menu Proyek.</p>
            ) : (
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {projects.map((p) => (
                  <label key={p.id} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={projectIds.includes(p.id)}
                      onChange={() => toggleProject(p.id)}
                      className="h-4 w-4 accent-neutral-950"
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        )}
        <button className="btn-dark">
          {editing ? "Simpan" : "+ Tambah"}
        </button>
        {editing && (
          <button type="button" onClick={resetForm} className="action-link">
            Batal
          </button>
        )}
      </form>
      <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="fitur-cari" className="label text-xs">Cari</label>
          <input id="fitur-cari" value={filterQ} onChange={(e) => setFilterQ(e.target.value)} placeholder="Nama, proyek, pengusul" className="input" />
        </div>
        <div>
          <label htmlFor="fitur-filter-proyek" className="label text-xs">Proyek</label>
          <select id="fitur-filter-proyek" value={filterProject} onChange={(e) => setFilterProject(e.target.value)} className="input">
            <option value="">Semua</option>
            {projects.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="fitur-filter-status" className="label text-xs">Status</label>
          <select id="fitur-filter-status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="input">
            <option value="">Semua</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
        <div>
          <label htmlFor="fitur-filter-verifikasi" className="label text-xs">Verifikasi</label>
          <select id="fitur-filter-verifikasi" value={filterVerified} onChange={(e) => setFilterVerified(e.target.value)} className="input">
            <option value="">Semua</option>
            <option value="yes">Terverifikasi</option>
            <option value="no">Usulan baru</option>
          </select>
        </div>
        {filterProject && (
          <p className="hint sm:col-span-2 lg:col-span-4">
            Termasuk fitur dengan cakupan “Semua proyek”.
          </p>
        )}
      </div>
      <div className="card overflow-hidden">
        <div className="table-scroll">
          <table className="w-full text-sm table-cards table-sticky-actions">
            <caption className="sr-only">Daftar fitur</caption>
            <thead className="table-head">
              <tr>
                <th scope="col" className="table-th">Nama</th>
                <th scope="col" className="table-th">Cakupan proyek</th>
                <th scope="col" className="table-th">Status</th>
                <th scope="col" className="table-th">Verifikasi</th>
                <th scope="col" className="table-th">Uji</th>
                <th scope="col" className="table-th text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredFeatures.map((f) => (
                <tr key={f.id} className="transition hover:bg-soft/60">
                  <td data-label="Nama" className="px-4 py-3 font-medium text-neutral-800">{f.name}</td>
                  <td data-label="Cakupan proyek" className="px-4 py-3 text-neutral-600"><ScopeBadges feature={f} /></td>
                  <td data-label="Status" className="px-4 py-3">
                    {isKetua ? (
                      <button onClick={() => toggle(f)} aria-pressed={f.is_active} className={`badge relative transition after:absolute after:-inset-3 after:content-[''] hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 ${f.is_active ? "badge-pass" : "badge-neutral"}`}>
                        {f.is_active ? "Aktif" : "Nonaktif"}
                      </button>
                    ) : (
                      <span className={`badge ${f.is_active ? "badge-pass" : "badge-neutral"}`}>
                        {f.is_active ? "Aktif" : "Nonaktif"}
                      </span>
                    )}
                  </td>
                  <td data-label="Verifikasi" className="px-4 py-3">
                    {f.verified ? (
                      <span className="badge badge-outline">Terverifikasi</span>
                    ) : (
                      <span className="badge badge-outline" title={`Diusulkan oleh ${f.creator_name ?? "?"}`}>Usulan baru</span>
                    )}
                  </td>
                  <td data-label="Uji" className="px-4 py-3 text-neutral-600">{f.test_count}</td>
                  <td data-label="Aksi" className="action-cell px-4 py-3 text-right">
                    <span className="inline-flex flex-wrap justify-end gap-1">
                      <Link href={`/fitur/${f.id}`} className="action-link text-neutral-950">Detail</Link>
                      {isKetua && (
                        <>
                          {!f.verified && (
                            <button onClick={() => verify(f)} className="action-link text-neutral-950">Verifikasi</button>
                          )}
                          <button onClick={() => { setEditing(f); setName(f.name); setUniversal(f.is_universal); setProjectIds(f.project_ids ?? []); }} className="action-link text-neutral-950">Edit</button>
                          <button onClick={() => remove(f)} className="action-link text-neutral-950">Hapus</button>
                        </>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredFeatures.length === 0 && (
            <div className="empty-state border-t border-border">
              <span className="empty-icon" aria-hidden>✨</span>
              <p className="empty-title">{features.length === 0 ? "Belum ada fitur" : "Tidak ada fitur pada filter ini"}</p>
              <p className="empty-hint">{features.length === 0 ? "Tambahkan fitur pertama lewat form di atas." : "Ubah atau kosongkan filter untuk melihat fitur lain."}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
