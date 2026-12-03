"use client";

import { useCallback, useState } from "react";

import { useConfirm } from "@/components/ui/ConfirmDialog";
import { fetchJson } from "@/lib/client-api";

type User = { id: string; name: string; email: string; role: string; test_count: number };

export default function UserManager({ selfId, initialUsers }: { selfId: string; initialUsers: User[] }) {
  const { confirm, confirmDialog } = useConfirm();
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("tester");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [resetLink, setResetLink] = useState<{ url: string; name: string } | null>(null);
  const [editing, setEditing] = useState<User | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editBusy, setEditBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await fetchJson<{ users: User[] }>("/api/v1/users");
    setUsers(data.users);
  }, []);


  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      await fetchJson("/api/v1/users", {
        method: "POST",
        body: JSON.stringify({ name, email, password, role }),
      });
      setName("");
      setEmail("");
      setPassword("");
      setRole("tester");
      setInfo("Pengguna berhasil ditambahkan.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  function startEdit(u: User) {
    setError(null);
    setInfo(null);
    setEditing(u);
    setEditName(u.name);
    setEditEmail(u.email);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    setInfo(null);
    setEditBusy(true);
    try {
      await fetchJson(`/api/v1/users/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName, email: editEmail }),
      });
      setInfo("Data pengguna diperbarui.");
      setEditing(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    } finally {
      setEditBusy(false);
    }
  }

  async function toggleRole(u: User) {
    setError(null);
    try {
      await fetchJson(`/api/v1/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ role: u.role === "ketua_tim" ? "tester" : "ketua_tim" }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  async function remove(u: User) {
    const ok = await confirm({
      title: `Hapus pengguna "${u.name}"?`,
      message: "Akun ini tidak lagi dapat masuk ke SITester.",
      confirmLabel: "Hapus pengguna",
      tone: "danger",
    });
    if (!ok) return;
    setError(null);
    try {
      await fetchJson(`/api/v1/users/${u.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  async function makeResetLink(u: User) {
    setError(null);
    setInfo(null);
    setResetLink(null);
    try {
      const data = await fetchJson<{ resetUrl: string }>(`/api/v1/users/${u.id}/reset-link`, {
        method: "POST",
      });
      setResetLink({ url: data.resetUrl, name: u.name });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membuat tautan reset.");
    }
  }

  async function copyResetLink() {
    if (!resetLink) return;
    try {
      await navigator.clipboard.writeText(resetLink.url);
      setInfo("Tautan reset disalin.");
    } catch {
      setInfo("Salin tautan secara manual.");
    }
  }

  return (
    <div className="space-y-6">
      {confirmDialog}
      <div>
        <h1 className="page-title">Pengguna</h1>
        <p className="page-subtitle">Kelola akun tester dan ketua tim.</p>
      </div>
      {error && <div className="alert-err" role="alert">{error}</div>}
      {info && <div className="alert-ok" role="status">{info}</div>}
      {resetLink && (
        <div className="alert-info space-y-2 text-sm" role="status">
          <p className="font-semibold">Tautan reset untuk {resetLink.name} (berlaku 24 jam, sekali pakai):</p>
          <p className="break-all underline underline-offset-2">{resetLink.url}</p>
          <div className="flex gap-3">
            <button type="button" onClick={() => void copyResetLink()} className="btn-soft min-h-9 px-3 py-1">Salin</button>
            <button type="button" onClick={() => setResetLink(null)} className="action-link">Tutup</button>
          </div>
        </div>
      )}
      {editing ? (
        <form onSubmit={saveEdit} className="card space-y-3 p-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Edit pengguna: {editing.name}</h2>
            <p className="hint">Untuk mengganti kata sandi, gunakan tombol Tautan reset di tabel.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
            <div>
              <label htmlFor="edit-user-nama" className="label text-xs">Nama lengkap</label>
              <input id="edit-user-nama" value={editName} onChange={(e) => setEditName(e.target.value)} required maxLength={255} autoComplete="name" placeholder="Mis. Budi Santoso" className="input" />
            </div>
            <div>
              <label htmlFor="edit-user-email" className="label text-xs">Email</label>
              <input id="edit-user-email" type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} required autoComplete="email" placeholder="nama@contoh.id" className="input" />
            </div>
            <div className="flex items-center gap-2">
              <button className="btn-primary" disabled={editBusy}>{editBusy ? "Menyimpan…" : "Simpan"}</button>
              <button type="button" onClick={() => setEditing(null)} className="action-link">Batal</button>
            </div>
          </div>
        </form>
      ) : (
        <form onSubmit={create} className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_140px_auto] lg:items-end">
          <div>
            <label htmlFor="user-nama" className="label text-xs">Nama lengkap</label>
            <input id="user-nama" value={name} onChange={(e) => setName(e.target.value)} required maxLength={255} autoComplete="name" placeholder="Mis. Budi Santoso" className="input" />
          </div>
          <div>
            <label htmlFor="user-email" className="label text-xs">Email</label>
            <input id="user-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="nama@contoh.id" className="input" />
          </div>
          <div>
            <label htmlFor="user-pass" className="label text-xs">Kata sandi</label>
            <input id="user-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="Minimal 8 karakter" className="input" />
          </div>
          <div>
            <label htmlFor="user-role" className="label text-xs">Hak akses</label>
            <select id="user-role" value={role} onChange={(e) => setRole(e.target.value)} className="input">
              <option value="tester">Tester</option>
              <option value="ketua_tim">Ketua Tim</option>
            </select>
          </div>
          <button className="btn-primary whitespace-nowrap">+ Tambah</button>
        </form>
      )}
      <div className="card overflow-hidden">
        <div className="table-scroll">
        <table className="w-full text-sm table-cards table-sticky-actions">
          <caption className="sr-only">Daftar pengguna</caption>
          <thead className="table-head">
            <tr><th scope="col" className="table-th">Nama</th><th scope="col" className="table-th">Email</th><th scope="col" className="table-th">Peran</th><th scope="col" className="table-th">Uji</th><th scope="col" className="table-th text-right">Aksi</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((u) => (
              <tr key={u.id} className="transition hover:bg-soft/60">
                <td data-label="Nama" className="px-4 py-3 font-medium text-ink">{u.name}{u.id === selfId ? " (Anda)" : ""}</td>
                <td data-label="Email" className="px-4 py-3 text-muted">{u.email}</td>
                <td data-label="Peran" className="px-4 py-3">
                  <button onClick={() => toggleRole(u)} title="Ubah peran" aria-pressed={u.role === "ketua_tim"} className={`badge transition hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${u.role === "ketua_tim" ? "bg-selected text-sidebar" : "bg-soft text-muted"}`}>
                    {u.role === "ketua_tim" ? "Ketua Tim" : "Tester"}
                  </button>
                </td>
                <td data-label="Uji" className="px-4 py-3 text-muted">{u.test_count}</td>
                <td data-label="Aksi" className="action-cell px-4 py-3 text-right">
                  <button type="button" onClick={() => startEdit(u)} title={`Edit data ${u.name}`} className="action-link">Edit</button>
                  <button onClick={() => makeResetLink(u)} title={`Buat tautan reset untuk ${u.name}`} className="action-link">Tautan reset</button>
                  <button onClick={() => remove(u)} disabled={u.id === selfId} title={u.id === selfId ? "Anda tidak dapat menghapus akun sendiri" : `Hapus pengguna ${u.name}`} className="action-link disabled:text-pending disabled:no-underline">Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
