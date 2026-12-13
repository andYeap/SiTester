# Panduan Ringkas SITester

**Untuk:** Tester dan Ketua Tim  
**URL aplikasi:** https://sitester-one.vercel.app  
**Versi:** 1.2 · 3 Desember 2026

Panduan ini adalah versi singkat. Alur lengkap, tangkapan layar, dan catatan
administrator ada di `PANDUAN-PENGGUNAAN.md`.

---

## 1. Masuk dan peran

1. Buka alamat SITester, isi **Email** dan **Kata sandi**, lalu klik **Masuk**.
2. Centang **Ingat saya di perangkat ini** hanya di perangkat pribadi.
3. Lupa kata sandi: klik **Lupa kata sandi?**, ikuti tautan email, lalu buat kata
   sandi baru. Jika email reset tidak diterima, minta **Tautan reset** kepada
   Ketua Tim melalui menu **Pengguna**.

| Peran | Inti tugas |
|---|---|
| **Tester** | Mencatat hasil uji, mengajukan uji ulang, menambah test case, melihat riwayat sendiri, menjalankan AI Test |
| **Ketua Tim** | Semua tugas tester + menyetujui uji ulang, mengelola master, memverifikasi fitur/temuan, impor, melihat seluruh riwayat dan aktivitas |

Satu akun hanya boleh punya satu sesi aktif. Login di perangkat lain akan
mengakhiri sesi lama.

---

## 2. Alur harian tester

### 2.1 Melihat tugas

Buka **Dashboard** lalu lihat **Tugas Saya**. Gunakan filter **Proyek** dan
**Siklus** untuk mempersempit ringkasan. Tugas diurutkan berdasarkan prioritas:
uji ulang yang disetujui, fitur yang belum diuji, dan fitur yang perlu diuji lagi.

### 2.2 Mencatat hasil uji

1. Buka **Pengujian Baru**.
2. Pilih **Fitur**, **Peran uji**, dan **Siklus**.
3. Pilih **Test case** bila tersedia, atau tulis tujuan pengujian.
4. Isi **Status Hasil**: **Berhasil** atau **Gagal**.
5. Untuk **Gagal**, isi **Tingkat Urgensi**, **Catatan pengujian** minimal 10 karakter, dan
   bukti bila ada.
6. Klik **Simpan Hasil Pengujian**. Form menyimpan draft otomatis per akun; draft muncul lagi bila halaman
   tertutup.

**Mode cepat** memungkinkan beberapa hasil pengujian dicatat sekaligus. Gunakan bila
Anda menguji beberapa fitur secara berurutan tanpa perlu detail tambahan.

### 2.3 Melihat dan mengekspor riwayat

Buka **Riwayat** untuk mencari, memfilter, mengurutkan, dan mengekspor data.
Filter yang disimpan otomatis diterapkan saat halaman dibuka kembali.
Ekspor tersedia dalam **CSV** dan **PDF** berbahasa Indonesia dengan waktu WIB
(maksimal 5.000 baris per ekspor). Notifikasi pribadi diakses melalui ikon lonceng
di header kanan atas.

---

## 3. Uji ulang

Uji ulang dilakukan setelah temuan **Diperbaiki**. Semua uji ulang memerlukan
**persetujuan Ketua Tim**.

| Kondisi | Tindakan |
|---|---|
| Temuan masih **Terbuka** | Perbaiki dulu; belum bisa uji ulang |
| Temuan **Diperbaiki** | Ajukan **Uji Ulang** dari menu Uji Ulang atau detail fitur |
| Persetujuan disetujui | Catat hasil uji ulang pada form Pengujian Baru |
| Persetujuan ditolak | Baca alasan, lalu perbaiki temuan |
| Persetujuan kedaluwarsa | Ajukan ulang; persetujuan berlaku 7 hari |

Jika pengujian biasa setelah status **Gagal** ingin dicatat tanpa mengubah siklus
temuan, gunakan **Pengujian Baru** biasa. Gunakan **Uji Ulang** hanya untuk
memverifikasi perbaikan temuan.

---

## 4. Temuan

Menu **Temuan** menampilkan temuan dari hasil **Gagal**.

| Status | Arti |
|---|---|
| **Terbuka** | Temuan belum diperbaiki |
| **Diperbaiki** | Perbaikan sudah dikirim, menunggu verifikasi |
| **Terverifikasi** | Perbaikan sudah dicek dan sesuai |
| **Selesai** | Temuan ditutup |
| **Dibuka kembali** | Masalah muncul lagi setelah diperbaiki |

Gunakan filter **Proyek**, **Siklus**, **Status**, **Urgensi**, **Fitur**, dan
pencarian untuk menemukan temuan. Tester dapat mengubah temuan miliknya. Ketua
Tim dapat mengubah semua temuan dan mengisi PIC, referensi perbaikan, serta
catatan.

---

## 5. Fitur, test case, dan impor

- **Fitur**: daftar fitur yang diuji. Fitur dapat berlaku di semua proyek atau
  hanya untuk proyek tertentu. Tester dapat mengusulkan fitur baru; fitur aktif
  setelah diverifikasi Ketua Tim.
- **Detail fitur**: melihat test case, temuan, dan timeline pengujian.
- **Test case**: skenario baku per fitur. Ketua Tim dapat menonaktifkan test case
  tanpa menghapus riwayat.
- **Impor**: unggah Excel/CSV maksimal 2MB atau 5.000 baris. Template tersedia
  lewat tombol unduh di halaman Impor. Pratinjau dan pemetaan kolom tersedia
  sebelum data disimpan. Impor tidak mengirim notifikasi.
- **Master Fitur**: filter proyek, status, verifikasi, dan pencarian. Kolom
  **Cakupan proyek** menunjukkan cakupan fitur: semua proyek atau proyek tertentu.
  Fitur dengan cakupan **Semua proyek** tetap tampil saat filter proyek dipakai.
- **Siklus**: filter pencarian, status, dan proyek. Fitur yang sama (mis. Login)
  dapat dipakai di beberapa siklus tanpa membuat fitur baru.

---

## 6. AI Test

AI Test menjalankan pengujian otomatis di browser Chromium. Hasilnya adalah
**draft**, bukan catatan resmi.

1. Buka **AI Test**.
2. Isi URL target, kategori, skenario & tujuan pengujian, kriteria berhasil (opsional), fitur, peran, dan siklus.
3. Jika target perlu login, centang **Perlu login ke target** dan isi kredensial
   akun tester khusus.
4. Klik **Antrekan**. Pantau di **Antrean AI**.
5. Setelah selesai, buka **Hasil AI**. Klik **Log** bila perlu, lalu
   **Konfirmasi** untuk mengisi form pengujian, **Tolak** untuk membuang hasil,
   atau **Hapus** untuk menghapus run.

Maksimal 3 run aktif per pengguna. Hasil AI tetap mengikuti aturan uji ulang dan
persetujuan. Jangan memakai akun admin produksi untuk login target.

Jika antrean tidak bergerak, runner AI belum dijalankan atau API key model belum
diisi. Hubungi administrator.

---

## 7. Tugas Ketua Tim

- Setujui/tolak **Uji Ulang** di menu Uji Ulang.
- Verifikasi fitur usulan dan temuan.
- Kelola **Proyek**, **Pengguna**, **Peran Uji**, dan **Siklus**.
- Lakukan **Impor** data lama dan cek hasilnya.
- Pantau **Aktivitas** dan koreksi riwayat bila diperlukan.
- Konfirmasi atau tolak hasil **AI Test**.

---

## 8. Troubleshooting singkat

| Gejala | Solusi |
|---|---|
| Tidak bisa login | Cek email/kata sandi, tunggu bila terkena rate limit, atau reset kata sandi |
| Sesi berakhir | Akun login di perangkat lain; masuk ulang |
| Form uji ulang tidak bisa disimpan | Pastikan persetujuan masih berlaku |
| Unggah bukti gagal | Gunakan PNG/JPEG/WebP/GIF maksimal 2MB |
| Impor gagal | Pastikan format benar, maksimal 2MB/5.000 baris |
| AI Test lama **Antre** | Hubungi administrator; runner belum berjalan |
| AI Test **Gagal sistem** | Baca Log; sederhanakan tujuan atau ulangi saat model tersedia |
| Halaman lambat | Coba lagi; hubungi administrator bila berlanjut |

---

## 9. Batasan

- Hasil AI adalah draft dan wajib dikonfirmasi manusia.
- PDF/CSV maksimal 5.000 baris; impor maksimal 2MB/5.000 baris.
- Bukti gambar maksimal 2MB per file.
- AI Test tidak menjamin bisa menangani MFA/CAPTCHA/SSO.
- Aplikasi memakai zona waktu Asia/Jakarta.

Untuk masalah teknis (runner, database, token, deployment), hubungi administrator
aplikasi melalui kanal internal tim.
