"use client";

import { useCallback, useState } from "react";

import { useConfirm } from "@/components/ui/ConfirmDialog";
import { fetchJson } from "@/lib/client-api";

type Role = { name: string; label: string; is_active: boolean };

export default function RoleManager({ initialRoles }: { initialRoles: Role[] }) {
  const { confirm, confirmDialog } = useConfirm();
  const [roles, setRoles] = useState<Role[]>(initialRoles);
  const [name, setName] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await fetchJson<{ roles: Role[] }>("/api/v1/testing-roles");
    setRoles(data.roles);
  }, []);


  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      await fetchJson("/api/v1/testing-roles", {
        method: "POST",
        body: JSON.stringify({ name, label, is_active: true }),
      });
      setName("");
      setLabel("");
      setInfo("Peran berhasil ditambahkan.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  async function toggle(r: Role) {
    setError(null);
    try {
      await fetchJson(`/api/v1/testing-roles/${r.name}`, {
        method: "PUT",
        body: JSON.stringify({ name: r.name, label: r.label, is_active: !r.is_active }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  async function remove(r: Role) {
    const ok = await confirm({
      title: `Hapus peran "${r.label}"?`,
      message: "Peran akan dihapus permanen jika belum dipakai di riwayat pengujian.",
      confirmLabel: "Hapus peran",
      tone: "danger",
    });
    if (!ok) return;
    setError(null);
    try {
      await fetchJson(`/api/v1/testing-roles/${r.name}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  return (
    <div className="space-y-6">
      {confirmDialog}
      <div>
        <h1 className="page-title">Peran Pengujian</h1>
        <p className="page-subtitle">Peran di aplikasi yang diuji (cth: Admin, Tester). Dipakai di form pengujian.</p>
      </div>
      {error && <div className="alert-err" role="alert">{error}</div>}
      {info && <div className="alert-ok" role="status">{info}</div>}
      <form onSubmit={create} className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
        <div>
          <label htmlFor="peran-nama" className="label text-xs">Kode peran</label>
          <input id="peran-nama" value={name} onChange={(e) => setName(e.target.value)} required maxLength={50} placeholder="Mis. kepala_bidang" className="input font-mono" />
        </div>
        <div>
          <label htmlFor="peran-label" className="label text-xs">Nama tampilan</label>
          <input id="peran-label" value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={100} placeholder="Mis. Kepala Bidang" className="input" />
        </div>
        <button className="btn-primary">+ Tambah</button>
      </form>
      <div className="card overflow-hidden">
        <div className="table-scroll">
        <table className="w-full text-sm table-cards table-sticky-actions">
          <caption className="sr-only">Daftar peran pengujian</caption>
          <thead className="table-head">
            <tr><th scope="col" className="table-th">Nama</th><th scope="col" className="table-th">Label</th><th scope="col" className="table-th">Status</th><th scope="col" className="table-th text-right">Aksi</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {roles.map((r) => (
              <tr key={r.name} className="transition hover:bg-soft/60">
                <td data-label="Nama" className="px-4 py-3 font-mono text-xs text-ink">{r.name}</td>
                <td data-label="Label" className="px-4 py-3 text-ink">{r.label}</td>
                <td data-label="Status" className="px-4 py-3">
                  <button onClick={() => toggle(r)} aria-pressed={r.is_active} className={`badge relative transition after:absolute after:-inset-3 after:content-[''] hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${r.is_active ? "badge-pass" : "badge-neutral"}`}>
                    {r.is_active ? "Aktif" : "Nonaktif"}
                  </button>
                </td>
                <td data-label="Aksi" className="action-cell px-4 py-3 text-right">
                  <button onClick={() => remove(r)} className="action-link text-ink">Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {roles.length === 0 && (
          <div className="empty-state border-t border-border">
            <span className="empty-icon" aria-hidden>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /></svg>
            </span>
            <p className="empty-title">Belum ada peran</p>
            <p className="empty-hint">Tambahkan peran pertama lewat form di atas.</p>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
