"use client";

import { useState } from "react";

import { useConfirm } from "@/components/ui/ConfirmDialog";
import { fetchJson } from "@/lib/client-api";

type TestCase = {
  id: number;
  title: string;
  steps: string | null;
  expected: string | null;
  is_active: boolean;
  created_by: string | null;
};

export default function TestCaseManager({
  featureId,
  userId,
  isKetua,
  initialCases,
}: {
  featureId: number;
  userId: string;
  isKetua: boolean;
  initialCases: TestCase[];
}) {
  const { confirm, confirmDialog } = useConfirm();
  const [cases, setCases] = useState<TestCase[]>(initialCases);
  const [title, setTitle] = useState("");
  const [steps, setSteps] = useState("");
  const [expected, setExpected] = useState("");
  const [editing, setEditing] = useState<TestCase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function reload() {
    const res = await fetch(`/api/v1/features/${featureId}/test-cases`);
    const data = (await res.json()) as { testCases?: TestCase[] };
    setCases(data.testCases ?? []);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      const body = {
        title,
        steps,
        expected,
        is_active: editing ? editing.is_active : true,
      };
      const res = await fetch(
        editing
          ? `/api/v1/test-cases/${editing.id}`
          : `/api/v1/features/${featureId}/test-cases`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan skenario uji.");
      setTitle("");
      setSteps("");
      setExpected("");
      setEditing(null);
      setInfo(editing ? "Skenario uji diperbarui." : "Skenario uji ditambahkan.");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan skenario uji.");
    }
  }

  async function remove(c: TestCase) {
    const ok = await confirm({
      title: `Hapus skenario uji "${c.title}"?`,
      message: "Skenario uji ini akan dihapus dari daftar fitur.",
      confirmLabel: "Hapus skenario",
      tone: "danger",
    });
    if (!ok) return;
    setError(null);
    try {
      await fetchJson(`/api/v1/test-cases/${c.id}`, { method: "DELETE" });
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus.");
    }
  }

  async function toggleActive(c: TestCase) {
    setError(null);
    setInfo(null);
    try {
      const res = await fetch(`/api/v1/test-cases/${c.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: c.title,
          steps: c.steps ?? "",
          expected: c.expected ?? "",
          is_active: !c.is_active,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal mengubah status skenario uji.");
      setInfo(c.is_active ? "Skenario uji dinonaktifkan." : "Skenario uji diaktifkan.");
      setEditing((prev) =>
        prev?.id === c.id ? { ...prev, is_active: !c.is_active } : prev,
      );
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah status skenario uji.");
    }
  }

  function canManage(c: TestCase) {
    return isKetua || c.created_by === userId;
  }

  return (
    <div className="card-pad space-y-4">
      {confirmDialog}
      <div>
        <h2 className="font-semibold text-ink">Skenario Uji</h2>
        <p className="hint">Skenario uji untuk fitur ini. Opsional saat mencatat hasil.</p>
      </div>

      {error && <div className="alert-err" role="alert">{error}</div>}
      {info && <div className="alert-ok" role="status">{info}</div>}

      <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="tc-title" className="label text-xs">Judul skenario</label>
          <input id="tc-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={255} className="input" placeholder="Mis. Login berhasil dengan email dan kata sandi valid" />
        </div>
        <div>
          <label htmlFor="tc-steps" className="label text-xs">Langkah pengujian</label>
          <textarea id="tc-steps" value={steps} onChange={(e) => setSteps(e.target.value)} rows={3} placeholder="1. Buka halaman login&#10;2. Isi email dan kata sandi&#10;3. Klik tombol Masuk" className="input" />
        </div>
        <div>
          <label htmlFor="tc-expected" className="label text-xs">Hasil yang diharapkan</label>
          <textarea id="tc-expected" value={expected} onChange={(e) => setExpected(e.target.value)} rows={3} placeholder="Mis. Pengguna masuk ke Dashboard dan nama akun tampil di sidebar" className="input" />
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button className="btn-primary">{editing ? "Simpan" : "+ Tambah skenario uji"}</button>
          {editing && (
            <button
              type="button"
              className="action-link"
              onClick={() => { setEditing(null); setTitle(""); setSteps(""); setExpected(""); }}
            >
              Batal
            </button>
          )}
        </div>
      </form>

      <ul className="divide-y divide-border">
        {cases.length === 0 ? (
          <li className="py-4 text-sm text-muted">Belum ada skenario uji.</li>
        ) : (
          cases.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-medium text-ink">
                  {c.title} {!c.is_active && <span className="badge badge-neutral ml-1">Nonaktif</span>}
                </p>
                {c.steps && <p className="mt-1 whitespace-pre-wrap text-xs text-muted">{c.steps}</p>}
                {c.expected && <p className="mt-1 text-xs text-muted">Diharapkan: {c.expected}</p>}
              </div>
              {canManage(c) && (
                <div className="flex shrink-0 gap-1">
                  <button
                    className="action-link text-xs"
                    onClick={() => { setEditing(c); setTitle(c.title); setSteps(c.steps ?? ""); setExpected(c.expected ?? ""); }}
                  >
                    Edit
                  </button>
                  {isKetua && (
                    <button className="action-link text-xs" onClick={() => void toggleActive(c)}>
                      {c.is_active ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                  )}
                  <button className="action-link text-xs" onClick={() => void remove(c)}>Hapus</button>
                </div>
              )}
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
