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
