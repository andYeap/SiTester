"use client";

import { useCallback, useState } from "react";

import { useConfirm } from "@/components/ui/ConfirmDialog";
import { fetchJson } from "@/lib/client-api";

type Project = {
  id: number;
  name: string;
  is_active: boolean;
  test_count: number;
  feature_count: number;
};

export default function ProjectManager({ initialProjects }: { initialProjects: Project[] }) {
  const { confirm, confirmDialog } = useConfirm();
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Project | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await fetchJson<{ projects: Project[] }>("/api/v1/projects");
    setProjects(data.projects);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      if (editing) {
        await fetchJson(`/api/v1/projects/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify({ name, is_active: editing.is_active }),
        });
        setInfo("Proyek berhasil diperbarui. Fitur terkait ikut berganti nama proyek.");
      } else {
        await fetchJson("/api/v1/projects", {
          method: "POST",
          body: JSON.stringify({ name, is_active: true }),
        });
        setInfo("Proyek berhasil ditambahkan.");
      }
      setName("");
      setEditing(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  function startEdit(p: Project) {
    setEditing(p);
    setName(p.name);
    setError(null);
    setInfo(null);
  }

  function cancelEdit() {
    setEditing(null);
    setName("");
    setError(null);
  }

  async function toggle(p: Project) {
    setError(null);
    setInfo(null);
    try {
      await fetchJson(`/api/v1/projects/${p.id}`, {
        method: "PUT",
        body: JSON.stringify({ name: p.name, is_active: !p.is_active }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  async function remove(p: Project) {
    const ok = await confirm({
      title: `Hapus proyek "${p.name}"?`,
      message: "Proyek akan dihapus permanen jika tidak sedang digunakan.",
      confirmLabel: "Hapus proyek",
      tone: "danger",
    });
    if (!ok) return;
    setError(null);
    setInfo(null);
    try {
      await fetchJson(`/api/v1/projects/${p.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  return (
    <div className="space-y-6">
      {confirmDialog}
      <div>
        <h1 className="page-title">Proyek</h1>
        <p className="page-subtitle">Daftar proyek/aplikasi yang diuji. Dipakai sebagai filter di form pengujian.</p>
      </div>
      {error && <div className="alert-err" role="alert">{error}</div>}
      {info && <div className="alert-ok" role="status">{info}</div>}
      <form onSubmit={submit} className="card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-64 flex-1 max-w-md">
          <label htmlFor="proyek-nama" className="label text-xs">Nama proyek</label>
          <input id="proyek-nama" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="Mis. Portal Layanan, Aplikasi HR" className="input" />
        </div>
        <button className="btn-primary">{editing ? "Simpan" : "+ Tambah"}</button>
        {editing && (
          <button type="button" onClick={cancelEdit} className="action-link">
            Batal
          </button>
        )}
      </form>
      {editing && (
        <p className="text-sm text-muted">
          Mengubah nama akan ikut mengubah kolom Proyek pada semua fitur terkait.
        </p>
      )}
      <div className="card overflow-hidden">
        <div className="table-scroll">
        <table className="w-full text-sm table-cards table-sticky-actions">
          <caption className="sr-only">Daftar proyek</caption>
          <thead className="table-head">
            <tr><th scope="col" className="table-th">Nama</th><th scope="col" className="table-th">Status</th><th scope="col" className="table-th">Fitur</th><th scope="col" className="table-th">Uji</th><th scope="col" className="table-th text-right">Aksi</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {projects.map((p) => (
              <tr key={p.id} className="transition hover:bg-soft/60">
                <td data-label="Nama" className="px-4 py-3 font-medium text-ink">{p.name}</td>
                <td data-label="Status" className="px-4 py-3">
                  <button onClick={() => toggle(p)} aria-pressed={p.is_active} className={`badge relative transition after:absolute after:-inset-3 after:content-[''] hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${p.is_active ? "badge-pass" : "badge-neutral"}`}>
                    {p.is_active ? "Aktif" : "Nonaktif"}
                  </button>
                </td>
                <td data-label="Fitur" className="px-4 py-3 text-muted">{p.feature_count}</td>
                <td data-label="Uji" className="px-4 py-3 text-muted">{p.test_count}</td>
                <td data-label="Aksi" className="action-cell px-4 py-3 text-right">
                  <button onClick={() => startEdit(p)} className="action-link text-ink">Edit</button>{" "}
                  <button onClick={() => remove(p)} className="action-link text-ink">Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {projects.length === 0 && (
          <div className="empty-state border-t border-border">
            <span className="empty-icon" aria-hidden>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" /></svg>
            </span>
            <p className="empty-title">Belum ada proyek</p>
            <p className="empty-hint">Tambahkan proyek pertama lewat form di atas.</p>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
