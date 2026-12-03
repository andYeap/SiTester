"use client";

/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useState } from "react";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 5_000;

const FIELDS = [
  { key: "tested_at", label: "Tanggal", required: true },
  { key: "email", label: "Email Tester", required: true },
  { key: "feature", label: "Fitur", required: true },
  { key: "result", label: "Hasil", required: true },
  { key: "role", label: "Peran", required: false },
  { key: "cycle", label: "Siklus", required: false },
  { key: "test_case", label: "Test Case", required: false },
  { key: "severity", label: "Urgensi", required: false },
  { key: "environment", label: "Lingkungan", required: false },
  { key: "expected", label: "Diharapkan", required: false },
  { key: "actual", label: "Terjadi", required: false },
  { key: "notes", label: "Catatan", required: false },
  { key: "evidence_url", label: "Bukti URL", required: false },
  { key: "is_retest", label: "Ulang", required: false },
] as const;

type Field = (typeof FIELDS)[number]["key"];
type Mapping = Partial<Record<Field, string>>;

type Row = {
  row: number;
  testedAt: string;
  email: string;
  featureName: string;
  role: string;
  cycle: string | null;
  testCaseTitle: string | null;
  result: string;
  severity: string | null;
  notes: string | null;
  isRetest: boolean;
  errors: string[];
};

type Preview = {
  summary: { total: number; valid: number; invalid: number };
  headerErrors: string[];
  headers: string[];
  sheets: string[];
  sheet: string;
  headerRow: number;
  mapping: Record<string, string | null>;
  fileHash: string;
  rows: Row[];
  truncated: boolean;
};

type Batch = {
  id: number;
  file_name: string;
  file_size: number;
  total: number;
  valid: number;
  invalid: number;
  imported: number;
  skipped: number;
  status: string;
  user_name: string | null;
  created_at: string;
};

const MAPPING_KEY = "sitester:import-mapping";

function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function ImportView() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [sheet, setSheet] = useState("");
  const [headerRow, setHeaderRow] = useState(1);
  const [skipInvalid, setSkipInvalid] = useState(false);
  const [savedMapping, setSavedMapping] = useState<Mapping | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadBatches = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/import/batches");
      const data = (await res.json()) as { batches?: Batch[] };
      if (res.ok) setBatches(data.batches ?? []);
    } catch {
      /* riwayat opsional */
    }
  }, []);

  useEffect(() => {
    void loadBatches();
    const raw = localStorage.getItem(MAPPING_KEY);
    if (raw) {
      try {
        setSavedMapping(JSON.parse(raw) as Mapping);
      } catch {
        localStorage.removeItem(MAPPING_KEY);
      }
    }
  }, [loadBatches]);

  function buildForm(): FormData | null {
    if (!file) {
      setError("Pilih file terlebih dahulu.");
      return null;
    }
    if (file.size > MAX_BYTES) {
      setError("Ukuran file maksimal 2MB.");
      return null;
    }
    const fd = new FormData();
    fd.set("file", file);
    if (sheet) fd.set("sheet", sheet);
    fd.set("header_row", String(headerRow));
    const clean: Mapping = {};
    for (const [k, v] of Object.entries(mapping)) {
      if (typeof v === "string" && v !== "") clean[k as Field] = v;
    }
    fd.set("mapping", JSON.stringify(clean));
    return fd;
  }

  function normalizeMapping(input: Record<string, string | null>): Mapping {
    const clean: Mapping = {};
    for (const field of FIELDS) {
      const value = input[field.key];
      if (value) clean[field.key] = value;
    }
    return clean;
  }

  async function doPreview() {
    const fd = buildForm();
    if (!fd) return;
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/import/preview", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as Preview & {
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? `Gagal memproses file (${res.status}).`);
        setPreview(null);
        return;
      }
      setPreview(data);
      setSheet(data.sheet);
      setHeaderRow(data.headerRow);
      const detected = normalizeMapping(data.mapping);
      setMapping(detected);
      if (data.headerErrors.length > 0) {
        setError(data.headerErrors.join(" "));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memproses file.");
    } finally {
      setBusy(false);
    }
  }

  async function commit() {
    const fd = buildForm();
    if (!fd) return;
    if (preview && preview.summary.invalid > 0 && !skipInvalid) {
      setError('Centang "lewati baris error" atau perbaiki file terlebih dahulu.');
      return;
    }
    fd.set("skip_invalid", skipInvalid ? "1" : "0");
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/import/commit", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        imported?: number;
        skipped?: number;
        invalid?: number;
        rows?: Row[];
        summary?: Preview["summary"];
      };
      if (!res.ok) {
        setError(data.error ?? "Impor gagal.");
        if (data.rows && preview) {
          setPreview({
            ...preview,
            summary: data.summary ?? preview.summary,
            rows: data.rows,
          });
        }
        return;
      }
      setInfo(
        `${data.imported ?? 0} baris diimpor${data.skipped ? `, ${data.skipped} duplikat dilewati` : ""}${data.invalid ? `, ${data.invalid} baris invalid dilewati` : ""}.`,
      );
      setPreview(null);
      setFile(null);
      await loadBatches();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impor gagal.");
    } finally {
      setBusy(false);
    }
  }

  async function downloadErrors() {
    const fd = buildForm();
    if (!fd) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/import/errors", {
        method: "POST",
        body: fd,
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Gagal membuat laporan error.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "error-import.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membuat laporan error.");
    } finally {
      setBusy(false);
    }
  }

  function saveMapping() {
    localStorage.setItem(MAPPING_KEY, JSON.stringify(mapping));
    setInfo("Mapping kolom disimpan di perangkat ini.");
  }

  function applySavedMapping() {
    if (!savedMapping || !preview) return;
    const applicable: Mapping = {};
    for (const [k, v] of Object.entries(savedMapping)) {
      if (v && preview.headers.includes(v)) applicable[k as Field] = v;
    }
    setMapping(applicable);
    setInfo("Mapping tersimpan diterapkan. Klik Pratinjau ulang untuk memuat hasilnya.");
  }

  const canCommit =
    preview !== null &&
    preview.headerErrors.length === 0 &&
    preview.summary.valid > 0 &&
    (preview.summary.invalid === 0 || skipInvalid);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Impor Excel/CSV</h1>
        <p className="page-subtitle">
          Pindahkan riwayat pengujian dari spreadsheet. Pratinjau dulu; data
          ditulis hanya untuk baris valid.
        </p>
      </div>

      {error && <div className="alert-err" role="alert">{error}</div>}
      {info && <div className="alert-ok" role="status">{info}</div>}

      <div className="card-pad space-y-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <label htmlFor="import-file" className="label">
                Unggah berkas spreadsheet (.xlsx / .csv)
              </label>
              <p className="hint mt-0.5">
                Maksimal 2MB dan {MAX_ROWS.toLocaleString("id-ID")} baris. Format .xls lama perlu disimpan ulang sebagai .xlsx atau .csv.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a href="/api/v1/import/template?format=csv" className="btn-soft">
                Template CSV
              </a>
              <a href="/api/v1/import/template?format=xlsx" className="btn-soft">
                Template XLSX
              </a>
            </div>
          </div>

          <input
            id="import-file"
            type="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setPreview(null);
              setInfo(null);
              setError(null);
            }}
            className="peer sr-only"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-input-border bg-soft/50 p-4">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <label htmlFor="import-file" className="btn-soft cursor-pointer peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2">
                Pilih berkas
              </label>
              <span className="truncate text-sm text-muted">
                {file ? `${file.name} (${fileSize(file.size)})` : "Belum ada berkas dipilih"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={skipInvalid}
                  onChange={(e) => setSkipInvalid(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Lewati baris error
              </label>
              <button onClick={() => void doPreview()} disabled={!file || busy} className="btn-primary">
                {busy ? "Memproses…" : "Pratinjau"}
              </button>
            </div>
          </div>
        </div>

        {preview && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="import-sheet" className="label text-xs">Sheet aktif</label>
              <select
                id="import-sheet"
                value={sheet}
                onChange={(e) => setSheet(e.target.value)}
                className="input"
              >
                {(preview.sheets ?? []).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="import-header-row" className="label text-xs">Nomor baris judul kolom</label>
              <input
                id="import-header-row"
                type="number"
                min={1}
                max={1000}
                value={headerRow}
                onChange={(e) => setHeaderRow(Number(e.target.value) || 1)}
                className="input"
              />
            </div>
          </div>
        )}

        {preview && (
          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-ink">Mapping kolom</h2>
              <div className="flex gap-3 text-sm">
                <button type="button" onClick={saveMapping} className="action-link">Simpan mapping</button>
                {savedMapping && (
                  <button type="button" onClick={applySavedMapping} className="action-link">
                    Terapkan tersimpan
                  </button>
                )}
                <button type="button" onClick={() => void doPreview()} disabled={busy} className="action-link">
                  Pratinjau ulang
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.map((field) => (
                <div key={field.key}>
                  <label htmlFor={`map-${field.key}`} className="label text-xs">
                    {field.label}{field.required ? " *" : ""}
                  </label>
                  <select
                    id={`map-${field.key}`}
                    value={mapping[field.key] ?? ""}
                    onChange={(e) => {
                      const value = e.target.value;
                      setMapping((prev) => {
                        const next = { ...prev };
                        if (value) next[field.key] = value;
                        else delete next[field.key];
                        return next;
                      });
                    }}
                    className="input"
                  >
                    <option value="">— tidak dipetakan —</option>
                    {preview.headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {preview && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              ["Total", preview.summary.total],
              ["Valid", preview.summary.valid],
              ["Error", preview.summary.invalid],
            ].map(([label, value]) => (
              <div key={String(label)} className="card p-4">
                <div className="text-xs text-muted">{label}</div>
                <div className="mt-1 text-2xl font-extrabold tabular-nums">{value}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => void commit()} disabled={!canCommit || busy} className="btn-primary">
              {busy ? "Menyimpan…" : `Impor ${preview.summary.valid} baris valid`}
            </button>
            {preview.summary.invalid > 0 && (
              <button onClick={() => void downloadErrors()} disabled={busy} className="btn-soft">
                Unduh error CSV
              </button>
            )}
            {preview.summary.invalid > 0 && !skipInvalid && (
              <p className="text-sm text-muted">
                Centang “lewati baris error” untuk tetap mengimpor baris valid.
              </p>
            )}
          </div>

          <div className="card overflow-hidden">
            <div className="table-scroll">
              <table className="w-full text-sm table-cards">
                <caption className="sr-only">Pratinjau impor</caption>
                <thead className="table-head">
                  <tr>
                    <th scope="col" className="table-th">Baris</th>
                    <th scope="col" className="table-th">Tanggal</th>
                    <th scope="col" className="table-th">Tester</th>
                    <th scope="col" className="table-th">Fitur</th>
                    <th scope="col" className="table-th">Peran</th>
                    <th scope="col" className="table-th">Test Case</th>
                    <th scope="col" className="table-th">Hasil</th>
                    <th scope="col" className="table-th">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {preview.rows.map((r) => (
                    <tr key={r.row} className={r.errors.length ? "bg-warning-soft" : ""}>
                      <td data-label="Baris" className="px-4 py-2 tabular-nums">{r.row}</td>
                      <td data-label="Tanggal" className="px-4 py-2">{r.testedAt || "—"}</td>
                      <td data-label="Tester" className="px-4 py-2">{r.email || "—"}</td>
                      <td data-label="Fitur" className="px-4 py-2">{r.featureName || "—"}</td>
                      <td data-label="Peran" className="px-4 py-2">{r.role}</td>
                      <td data-label="Test Case" className="px-4 py-2">{r.testCaseTitle ?? "—"}</td>
                      <td data-label="Hasil" className="px-4 py-2">{r.result?.toUpperCase()}</td>
                      <td data-label="Status" className="px-4 py-2">
                        {r.errors.length === 0 ? (
                          <span className="badge badge-pass">Valid</span>
                        ) : (
                          <ul className="list-disc space-y-0.5 ps-4 text-xs text-ink">
                            {r.errors.map((msg) => <li key={msg}>{msg}</li>)}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.truncated && (
              <p className="border-t border-border p-3 text-xs text-muted">
                Pratinjau dibatasi 500 baris; commit tetap memproses semua baris.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="border-b border-border p-5">
          <h2 className="font-semibold text-ink">Riwayat Impor</h2>
        </div>
        <div className="table-scroll">
          <table className="w-full text-sm table-cards">
            <caption className="sr-only">Riwayat impor</caption>
            <thead className="table-head">
              <tr>
                <th scope="col" className="table-th">Waktu</th>
                <th scope="col" className="table-th">File</th>
                <th scope="col" className="table-th">Oleh</th>
                <th scope="col" className="table-th">Total</th>
                <th scope="col" className="table-th">Masuk</th>
                <th scope="col" className="table-th">Duplikat</th>
                <th scope="col" className="table-th">Error</th>
                <th scope="col" className="table-th">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {batches.map((b) => (
                  <tr key={b.id} className="transition hover:bg-soft/60">
                    <td data-label="Waktu" className="whitespace-nowrap px-4 py-2 text-muted">
                      {new Date(b.created_at).toLocaleString("id-ID")}
                    </td>
                    <td data-label="File" className="px-4 py-2">
                      <div className="font-medium text-ink">{b.file_name}</div>
                      <div className="text-xs text-muted">{fileSize(b.file_size)}</div>
                    </td>
                    <td data-label="Oleh" className="px-4 py-2 text-muted">{b.user_name ?? "—"}</td>
                    <td data-label="Total" className="px-4 py-2 tabular-nums">{b.total}</td>
                    <td data-label="Masuk" className="px-4 py-2 tabular-nums">{b.imported}</td>
                    <td data-label="Duplikat" className="px-4 py-2 tabular-nums">{b.skipped}</td>
                    <td data-label="Error" className="px-4 py-2 tabular-nums">{b.invalid}</td>
                    <td data-label="Status" className="px-4 py-2">
                      <span className={`badge ${b.status === "committed" ? "badge-pass" : b.status === "failed" ? "badge-fail" : "badge-neutral"}`}>
                        {b.status === "committed" ? "Selesai" : b.status === "failed" ? "Gagal" : b.status === "previewed" ? "Pratinjau" : b.status}
                      </span>
                    </td>
                  </tr>
              ))}
            </tbody>
          </table>
          {batches.length === 0 && (
            <div className="empty-state border-t border-border">
              <span className="empty-icon" aria-hidden>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>
              </span>
              <p className="empty-title">Belum ada riwayat impor</p>
              <p className="empty-hint">Riwayat akan muncul setelah proses impor pertama selesai.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
