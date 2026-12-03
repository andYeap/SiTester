"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { useConfirm } from "@/components/ui/ConfirmDialog";

type Notif = {
  id: number;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

export default function NotifikasiView({ initialItems }: { initialItems: Notif[] }) {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();
  const [items, setItems] = useState<Notif[]>(initialItems);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/notifications");
    if (!res.ok) throw new Error("Gagal memuat notifikasi.");
    const data = (await res.json()) as { notifications: Notif[] };
    setItems(data.notifications);
  }, []);

  async function markAll() {
    setError(null);
    try {
      const res = await fetch("/api/v1/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (!res.ok) throw new Error("Gagal menandai notifikasi.");
      await load();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  async function remove(id: number) {
    setError(null);
    setDeleting(id);
    try {
      const res = await fetch(`/api/v1/notifications?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus notifikasi.");
      setItems((prev) => prev.filter((n) => n.id !== id));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    } finally {
      setDeleting(null);
    }
  }

  async function removeAll() {
    const ok = await confirm({
      title: "Hapus semua notifikasi?",
      message:
        "Semua notifikasi pribadi Anda akan dihapus permanen. Notifikasi pengguna lain tidak terpengaruh.",
      confirmLabel: "Hapus semua",
      tone: "danger",
    });
    if (!ok) return;
    setError(null);
    try {
      const res = await fetch("/api/v1/notifications?all=1", {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus notifikasi.");
      setItems([]);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {confirmDialog}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Notifikasi</h1>
          <p className="page-subtitle">Kotak masuk pribadi Anda: pemberitahuan dan keputusan atas aktivitas tim.</p>
        </div>
        {items.length > 0 && (
          <div className="flex gap-2">
            <button onClick={markAll} className="btn-soft text-xs">
              Tandai semua dibaca
            </button>
            <button onClick={removeAll} className="btn-soft text-xs">
              Hapus semua
            </button>
          </div>
        )}
      </div>
      {error && <div className="alert-err" role="alert">{error}</div>}
      <div className="alert-info text-sm">
        <p>
          <strong>Notifikasi</strong> hanya memberi tahu Anda. Keputusan persetujuan pengujian ulang khusus ketua tim dilakukan di halaman <strong>Uji Ulang</strong> — buka notifikasi bertipe permohonan untuk menuju ke sana.
        </p>
      </div>
      <div className="card divide-y divide-border overflow-hidden">
        {items.length === 0 && (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg></span>
            <p className="empty-title">Tidak ada notifikasi</p>
            <p className="empty-hint">Keputusan atas permohonan Anda dan permohonan baru akan muncul di sini.</p>
          </div>
        )}
        {items.map((n) => (
          <div key={n.id} className={`flex gap-3 p-4 text-sm transition hover:bg-soft/60 ${n.read_at ? "text-muted" : "bg-soft text-ink"}`}>
            {!n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 font-semibold">
                {n.title}
                {!n.read_at && <span className="badge badge-pass">Baru</span>}
              </div>
              {n.body && <div className="mt-1 font-normal">{n.body}</div>}
              <div className="mt-1 flex items-center gap-3 text-xs text-muted">
                <span>{new Date(n.created_at).toLocaleString("id-ID")}</span>
                {n.link && (
                  <Link href={n.link} className="action-link min-h-9 px-1 py-0 text-xs text-ink">
                    {n.type === "retest_request" ? "Buka Uji Ulang" : "Buka"}
                  </Link>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void remove(n.id)}
              disabled={deleting === n.id}
              className="action-link ml-auto min-h-9 shrink-0 px-2 text-xs text-muted disabled:opacity-50"
              aria-label={`Hapus notifikasi ${n.title}`}
            >
              Hapus
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
