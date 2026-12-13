export const statusLabel = (s: string) =>
  (({
    open: "Terbuka",
    reopened: "Dibuka kembali",
    fixed: "Diperbaiki",
    verified: "Terverifikasi",
    closed: "Selesai",
  }) as Record<string, string>)[s] ?? s;

export const resultLabel = (r: string) =>
  (({ pass: "Berhasil", fail: "Gagal" }) as Record<string, string>)[r] ?? r;

export const severityLabel = (s: string) =>
  (({ low: "Rendah", medium: "Sedang", high: "Tinggi" }) as Record<string, string>)[s] ?? s;

export const aiStatusLabel = (s: string) =>
  (({
    queued: "Antre",
    running: "Berjalan",
    completed: "Selesai",
    failed: "Gagal",
    error: "Gagal sistem",
    cancelled: "Dibatalkan",
    rejected: "Ditolak",
  }) as Record<string, string>)[s] ?? s;

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  "features.create": "Tambah fitur",
  "features.update": "Ubah fitur",
  "features.verify": "Verifikasi fitur",
  "retest.approve": "Setujui uji ulang",
  "retest.reject": "Tolak uji ulang",
  "features.delete": "Hapus fitur",
  "projects.create": "Tambah proyek",
  "projects.update": "Ubah proyek",
  "projects.delete": "Hapus proyek",
  "testing_roles.create": "Tambah peran uji",
  "testing_roles.update": "Ubah peran uji",
  "testing_roles.delete": "Hapus peran uji",
  "test_cycles.create": "Tambah siklus",
  "test_cycles.update": "Ubah siklus",
  "test_cycles.delete": "Hapus siklus",
  "test_cases.create": "Tambah skenario uji",
  "test_cases.update": "Ubah skenario uji",
  "test_cases.delete": "Hapus skenario uji",
  "users.create": "Tambah pengguna",
  "users.update": "Ubah pengguna",
  "users.delete": "Hapus pengguna",
  "users.reset_link": "Buat tautan reset sandi",
  "test_sessions.update": "Koreksi riwayat pengujian",
  "test_sessions.delete": "Hapus riwayat pengujian",
  "defects.update": "Ubah temuan",
  "defects.delete": "Hapus temuan",
  "import.test_sessions": "Impor riwayat pengujian",
  "ai_runs.cancel": "Batalkan AI Test",
  "ai_runs.reject": "Tolak hasil AI Test",
  "ai_runs.delete": "Hapus AI Test",
};

export const AUDIT_ACTIONS = Object.keys(AUDIT_ACTION_LABELS);

export const auditActionLabel = (action: string) =>
  AUDIT_ACTION_LABELS[action] ?? action;
