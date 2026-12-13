# Panduan Penggunaan SITester

**Aplikasi:** SITester — Pencatatan Pengujian Tim  
**URL aplikasi:** https://sitester-one.vercel.app  
**Versi dokumen:** 1.5 · 3 Desember 2026  
**Untuk:** Tester dan Ketua Tim

Dokumen ini menjelaskan cara memakai SITester sehari-hari: mencatat hasil uji,
mengelola uji ulang, menangani temuan, impor data lama, memakai AI Test, sampai
membaca log ketika pengujian gagal. Gambar di panduan ini memakai data contoh,
bukan data produksi. Klik gambar untuk membuka ukuran penuh. Detail teknis dan
konfigurasi server ada di `README.md`; untuk urusan operasional, hubungi
administrator aplikasi.

---

## 1. Apa itu SITester?

SITester menggantikan pencatatan pengujian manual di Excel dengan satu alur:

**catat hasil → kendalikan uji ulang → pantau kualitas → ekspor laporan**

Manfaat utama:

- Riwayat pengujian tersimpan rapi dan bisa difilter.
- Pengujian ulang (setelah hasil Berhasil maupun Gagal) dikendalikan lewat persetujuan Ketua Tim.
- Hasil Gagal otomatis membuat temuan yang bisa dilacak sampai Terverifikasi.
- Dashboard menampilkan kondisi pengujian dan tugas yang belum selesai.
- Data Excel lama bisa diimpor.
- AI Test dapat menjalankan pengujian fungsional maupun non-fungsional (ketahanan,
  stress, keamanan dasar) terhadap website lain dan menghasilkan draft hasil untuk
  dikonfirmasi.

---

## 2. Peran dan Hak Akses

| Peran | Hak utama |
|---|---|
| **Tester** | Mencatat hasil uji, mengajukan uji ulang, mengusulkan fitur, mengelola skenario uji/temuan yang dibuatnya, melihat data sendiri dan agregat tim |
| **Ketua Tim** | Semua hak Tester + menyetujui/menolak uji ulang, melihat semua data, mengelola master, memverifikasi fitur/temuan, impor, mengelola pengguna dan tautan reset |

Hanya **Ketua Tim** yang melihat menu **Manajemen**: Proyek, Uji Ulang,
Pengguna, Peran Uji, Siklus, Impor, dan Aktivitas.

Akun memiliki **satu sesi aktif**. Jika login di perangkat lain, sesi lama
otomatis tidak berlaku.

---

## 3. Masuk, Lupa Kata Sandi, dan Keluar

### 3.1 Login

1. Buka alamat SITester yang diberikan administrator.
2. Masukkan **Email** dan **Kata sandi**.
3. (Opsional) centang **Ingat saya di perangkat ini**.
4. Klik **Masuk**.

![Halaman login SITester](public/panduan/login.webp "Halaman login: masukkan email dan kata sandi.")

Tanpa "Ingat saya", sesi berlaku **8 jam**. Dengan "Ingat saya", Anda tetap
masuk **30 hari** — jangan aktifkan di komputer bersama.

Jika kata sandi salah terlalu sering, login dibatasi sementara (rate limit) dan
Anda perlu menunggu 15 menit.

### 3.2 Lupa Kata Sandi

1. Klik **Lupa kata sandi?** di halaman login.
2. Masukkan email akun.
3. Jika akun terdaftar dan SMTP aktif, tautan reset dikirim ke email.
4. Buka tautan, buat kata sandi baru.
5. Semua sesi lama otomatis dicabut; login ulang dengan kata sandi baru.

Tautan reset berlaku **24 jam** dan hanya bisa dipakai sekali. Jika email reset
tidak diterima, minta Ketua Tim membuat **Tautan reset** dari menu **Pengguna**.

### 3.3 Tautan Reset oleh Ketua Tim

Ketua Tim dapat membuka **Pengguna → Tautan reset** pada baris pengguna untuk mendapatkan
tautan reset sekali pakai (berlaku 24 jam), lalu menyalin dan mengirimkannya.
Cara ini berguna jika email belum dikonfigurasi.

### 3.4 Keluar

Klik **Keluar** di bagian bawah sidebar. Sesi di database dicabut, bukan hanya
cookie di browser.

---

## 4. Navigasi

### Menu Utama (semua peran)

| Menu | Fungsi |
|---|---|
| **Dashboard** | Ringkasan hasil uji, grafik, dan Tugas Saya |
| **Pengujian Baru** | Form pencatatan hasil uji |
| **Riwayat** | Cari, filter (proyek/AI), sort, ekspor CSV/PDF |
| **Fitur** | Daftar fitur, usulan fitur, detail fitur/skenario uji/temuan |
| **Temuan** | Daftar temuan Gagal dan siklus hidupnya |

### Menu AI Test (semua peran)

| Menu | Fungsi |
|---|---|
| **AI Test** | Form pengajuan pengujian otomatis |
| **Antrean AI** | Pengujian AI yang menunggu/sedang dijalankan |
| **Hasil AI** | Konfirmasi, tolak, hapus, log, dan galeri hasil AI |

### Menu Manajemen (Ketua Tim)

| Menu | Fungsi |
|---|---|
| **Proyek** | Master proyek; fitur dapat tersedia di semua proyek atau proyek tertentu |
| **Uji Ulang** | Setujui/tolak permohonan uji ulang (tab Menunggu/Riwayat) |
| **Pengguna** | Kelola akun, hak akses, dan tautan reset |
| **Peran Uji** | Master peran yang dipakai saat pengujian |
| **Siklus** | Master siklus, proyek, dan fitur yang termasuk lingkupnya |
| **Impor** | Impor riwayat dari Excel/CSV |
| **Aktivitas** | Audit aktivitas sistem |

Ikon lonceng **Notifikasi** dan tombol cepat **+ Pengujian Baru** berada di header kanan atas. Tautan **Panduan Penggunaan** berada di bagian bawah sidebar.

Di layar kecil, sidebar dibuka lewat tombol menu di kiri atas dan otomatis menutup setelah menu dipilih.

---

## 5. Alur Kerja Harian Tester

### 5.1 Dashboard dan Tugas Saya

Dashboard menampilkan:

- kartu bulan ini: jumlah pengujian, Berhasil, Gagal (Tester melihat data sendiri;
  Ketua Tim melihat data seluruh tim) dan **Fitur Belum Diuji** (cakupan seluruh tim),
- filter **Proyek** dan **Siklus**, grafik harian 7/30 hari, diagram donat hasil,
  serta 10 fitur paling sering diuji (dapat diklik ke halaman detail fitur),
- untuk siklus yang dipilih: instruksi siklus dan progres cakupan "X dari Y
  fitur teruji",
- **Tugas Saya** (tiga kartu):
  - **Belum saya uji** — fitur yang belum pernah Anda uji (dalam lingkup siklus
    bila dipilih),
  - **Permintaan uji ulang** (berlabel **Permohonan uji ulang saya** untuk Ketua Tim) —
    permohonan uji ulang pribadi yang menunggu (ada penanda "Kedaluwarsa") dan
    jumlah persetujuan yang siap dipakai,
  - **Temuan terbuka** — temuan yang belum selesai (Terbuka, Dibuka kembali,
    atau Diperbaiki); klik nama fitur untuk langsung menyaring halaman Temuan,
- khusus Ketua Tim: banner bila ada permohonan uji ulang dari tim yang menunggu persetujuan.

Klik nama fitur pada **Belum saya uji** untuk membuka form dengan fitur dan
siklus yang sudah terisi.

![Dashboard SITester](public/panduan/dashboard.webp "Dashboard: ringkasan hasil uji, grafik, dan Tugas Saya.")

### 5.2 Mencatat Pengujian Baru

Buka **Pengujian Baru**, lalu isi:

1. **Tanggal Pengujian** — tanggal hasil uji (tidak boleh di masa depan).
2. **Apakah ini pengujian ulang?**
   - **Tidak** untuk pengujian biasa.
   - **Ya** jika menguji ulang kombinasi fitur + peran + siklus yang sudah punya hasil.
3. **Diuji sebagai peran** — peran yang dipakai saat menguji.
4. **Siklus** — opsional; jika dipilih, instruksi siklus tampil dan daftar fitur
   mengikuti lingkup siklus. Jika siklus terikat proyek, filter proyek otomatis
   mengikuti proyek tersebut.
5. **Filter proyek** dan **Fitur yang Diuji** — ketik untuk mencari; daftar
   dikelompokkan per proyek.
6. **Skenario uji** — opsional, muncul jika fitur punya skenario uji.
7. **Status Hasil** — Berhasil atau Gagal. Sistem langsung memeriksa apakah
   fitur boleh diuji dan menampilkan peringatannya.
8. Jika hasil **Gagal**, pilih **Tingkat Urgensi** (Rendah/Sedang/Tinggi, wajib)
   dan isi **Catatan pengujian** minimal 10 karakter.
9. Bagian **Detail tambahan** berisi **Lingkungan uji**, **Hasil yang diharapkan**,
   dan **Hasil yang terjadi**. Ketiganya ditandai **(opsional)** dan boleh dikosongkan,
   begitu juga **Bukti gambar** (maks 2MB) dan **Tautan bukti**.
10. Klik **Simpan Hasil Pengujian**.

![Form Pengujian](public/panduan/pengujian-baru.webp "Form Pengujian dengan pilihan fitur, peran, dan siklus.")

Setelah simpan, tanggal, pilihan pengujian ulang, peran, dan siklus tetap
terisi, sedangkan fitur/hasil/catatan dan detail lain direset agar mudah
mencatat hasil berikutnya.

Jika dua tester menyimpan fitur/peran/siklus yang sama pada saat bersamaan,
hanya satu hasil yang tersimpan. Yang lain melihat pesan untuk memuat ulang
dan memeriksa hasil terakhir. Pengujian Gagal secara berurutan tetap boleh
tanpa persetujuan (siklus perbaikan temuan).

**Draft otomatis:** isian disimpan di browser (per akun). Jika form dibuka
kembali, muncul pilihan **Pulihkan** atau **Hapus**.

**Mode cepat:** aktifkan saklar **Mode cepat** di kanan atas form, tambahkan
beberapa hasil ke daftar (**Tambah ke daftar**), lalu klik **Simpan semua**.
Setiap baris membawa tanggal, peran, dan siklus saat ditambahkan. Baris yang
gagal tetap berada di daftar beserta pesan kesalahannya. Mode cepat tidak
menyediakan skenario uji dan detail opsional.

Bila Anda salah klik dua kali atau jaringan terputus saat menyimpan, hasil tidak
akan tercatat ganda.

### 5.3 Aturan Uji Ulang

Ruang lingkup uji ulang adalah kombinasi **fitur + peran + siklus**.

| Kondisi kombinasi fitur + peran + siklus | Pilihan | Akibat |
|---|---|---|
| Belum punya hasil | Tidak | Langsung bisa disimpan. |
| Hasil terakhir Gagal | Tidak | Boleh sebagai siklus perbaikan temuan; muncul peringatan. |
| Hasil terakhir Gagal | Ya | Perlu persetujuan Ketua Tim. |
| Hasil terakhir Berhasil | Tidak | Tidak bisa; pilih Ya dan ajukan persetujuan. |
| Hasil terakhir Berhasil | Ya | Perlu persetujuan Ketua Tim. |

- Jika fitur belum pernah diuji, pengujian langsung boleh.
- Jika sudah ada hasil (Berhasil **maupun** Gagal), pengujian ulang memerlukan
  persetujuan Ketua Tim. Pengujian biasa pasca-Gagal tetap boleh dengan peringatan,
  tetapi **uji ulang** selalu butuh persetujuan.
- Persetujuan uji ulang berlaku **sekali pakai** dan memiliki masa berlaku hingga
  7 hari. Permohonan yang tidak diproses juga kedaluwarsa setelah 7 hari.
- Satu permohonan/persetujuan hanya berlaku untuk kombinasi fitur + peran +
  siklus yang diajukan; persetujuan untuk siklus A tidak berlaku di siklus B,
  dan "tanpa siklus" dianggap terpisah dari semua siklus.
- Permohonan bisa diajukan untuk fitur yang sudah punya hasil, termasuk hasil Gagal.
- Ketua Tim boleh menyetujui permohonannya sendiri.

Jika uji ulang belum disetujui, form menampilkan peringatan dan tombol untuk
mengajukan permohonan. Setelah Ketua Tim menyetujui, buka kembali form dan pilih
**Pengujian Ulang = Ya**.

### 5.4 Riwayat

Menu **Riwayat** mendukung:

- pencarian (**Cari pengujian**: catatan/fitur/tester) dan filter tanggal, fitur, hasil, siklus,
  **proyek**, **sumber** (Manual/AI Test), serta **kategori AI** (fungsional,
  ketahanan, stress, keamanan),
- menu **Urutkan**: tanggal, fitur, hasil, atau urgensi (naik/turun),
- tombol **Rentang cepat** **7 hari** dan **30 hari** (mengikuti zona waktu WIB),
- **Simpan filter** / **Hapus tersimpan** (disimpan per akun di perangkat ini dan
  langsung diterapkan saat halaman dibuka kembali),
- tampilan kartu di layar kecil, 50 baris per halaman,
- ekspor **CSV** dan **PDF** sesuai filter yang aktif dengan label Bahasa Indonesia
  (Berhasil/Gagal, Urgensi Rendah/Sedang/Tinggi) dan waktu ekspor WIB.

Tester hanya melihat riwayat miliknya; Ketua Tim melihat riwayat seluruh tim.
Hanya Ketua Tim yang dapat mengoreksi atau menghapus satu riwayat lewat tombol aksi;
setiap perubahan masuk audit. Menghapus riwayat tertaut temuan/AI meminta konfirmasi
tambahan dan hanya menghapus baris itu.

PDF memuat seluruh hasil terfilter, bukan hanya halaman yang sedang terlihat.
Batas ekspor adalah 5.000 baris per file.

![Riwayat pengujian](public/panduan/riwayat.webp "Riwayat pengujian dengan filter, sort, dan ekspor.")

### 5.5 Fitur, Skenario Uji, dan Detail Fitur

Halaman **Fitur** menampilkan daftar fitur dan statusnya. Gunakan filter
**Proyek**, **Status**, **Verifikasi**, dan pencarian untuk menyaring daftar.
Kolom **Cakupan proyek** menunjukkan apakah fitur tersedia di semua proyek atau
hanya di proyek tertentu. Saat filter proyek dipilih, fitur dengan cakupan
**Semua proyek** tetap ditampilkan.

- Tester dapat menambahkan usulan fitur. Usulan berstatus **Usulan baru** dan
  belum bisa dipakai untuk pengujian sampai Ketua Tim memverifikasinya.
- Ketua Tim memverifikasi, mengedit, dan mengaktifkan/menonaktifkan fitur. Fitur
  dapat tersedia di semua proyek atau dibatasi ke satu/beberapa proyek. Fitur
  yang sudah punya riwayat tidak bisa dihapus; nonaktifkan saja.
- Buka detail fitur untuk melihat:
  - skenario uji,
  - temuan terkait,
  - timeline semua sesi pengujian.

Skenario uji berisi judul, langkah, hasil yang diharapkan, dan status aktif. Siapa pun
yang login dapat menambah skenario uji pada sebuah fitur; mengubah atau
menghapusnya hanya bisa dilakukan pembuatnya atau Ketua Tim. Tombol
**Nonaktifkan**/**Aktifkan** hanya tersedia untuk Ketua Tim dan tidak mengubah isi
skenario uji.

![Detail fitur](public/panduan/detail-fitur.webp "Detail fitur: ringkasan, skenario uji, temuan, dan timeline.")

### 5.6 Temuan

Hasil **Gagal** otomatis membuat satu temuan berstatus **Terbuka** (`open`).

Alur status:

| Status | Arti | Bisa berubah ke |
|---|---|---|
| **Terbuka** (`open`) | Temuan baru dari hasil Gagal. | Diperbaiki |
| **Diperbaiki** (`fixed`) | Perbaikan sudah dilakukan. | Terverifikasi, Dibuka kembali |
| **Terverifikasi** (`verified`) | Perbaikan sudah dicek; hanya Ketua Tim yang dapat memverifikasi. | Selesai, Dibuka kembali |
| **Selesai** (`closed`) | Temuan selesai. | Dibuka kembali |
| **Dibuka kembali** (`reopened`) | Masalah muncul lagi. | Diperbaiki |

Semua pengguna dapat melihat semua temuan, tetapi **status dan detail hanya
dapat diubah oleh pembuat temuan atau Ketua Tim**. Tombol **Detail** membuka isian
PIC, referensi perbaikan, dan catatan; mengosongkan isian akan menghapus
nilainya. Perpindahan status dibatasi sesuai tabel di atas; misalnya, temuan tidak bisa
langsung dari Terbuka ke Selesai. Halaman ini mencatat siapa yang memverifikasi.

Filter temuan berdasarkan **proyek**, **siklus**, **status**, **urgensi**,
**fitur**, dan **pencarian**.

![Daftar temuan](public/panduan/defect.webp "Daftar temuan dengan status, tingkat urgensi, dan aksi.")

### 5.7 Notifikasi

Notifikasi diakses lewat ikon lonceng di header kanan atas. Jumlah notifikasi yang belum dibaca ditampilkan pada badge merah dan langsung diperbarui setelah ditandai dibaca atau dihapus.

Notifikasi yang dikirim:

- permohonan uji ulang baru → semua Ketua Tim,
- uji ulang disetujui atau ditolak (beserta alasan) → tester pemohon.

Perubahan status temuan dan impor **tidak** mengirim notifikasi.

Jika dikonfigurasi administrator, notifikasi juga dikirim lewat email (ke
penerima). Notifikasi in-app tetap menjadi sumber utama; Anda dapat menandai
semua notifikasi sebagai dibaca atau menghapus notifikasi satuan maupun sekaligus.

---

## 6. AI Test

> AI Test memakai runner terpisah dari aplikasi. Jika run lama tertahan di
> **Antrean AI**, runner mungkin belum dijalankan atau API key model belum diisi.
> Hubungi administrator; pengujian manual tetap berjalan penuh.

AI Test menjalankan pengujian otomatis terhadap **website target** memakai
browser Chromium di runner eksternal. Hasilnya berupa **draft** yang harus Anda
konfirmasi.

### 6.1 Membuat AI Test

Buka **AI Test**, lalu isi:

1. **URL target** — alamat halaman yang diuji.
2. **Kategori pengujian** — fungsional (agen end-to-end/e2e), ketahanan, stress,
   atau keamanan dasar. Kategori ketahanan, stress, dan keamanan dasar tidak
   memakai model AI; runner melakukan pemeriksaan HTTP otomatis.
3. **Skenario & tujuan pengujian** — instruksi bahasa natural, misalnya
   “Buka menu Riwayat dan pastikan tabel riwayat tampil”.
4. **Kriteria berhasil** — patokan Berhasil/Gagal.
5. **Fitur di SITester**, **Peran uji**, dan **Siklus** (opsional).

Tips: buat tujuan dan kriteria sesingkat mungkin. Semakin banyak langkah,
semakin lama dan semakin besar kemungkinan agen timeout. Pengaturan beban
ketahanan/stress dilakukan administrator di runner (lihat bagian 11.1).

![Form AI Test](public/panduan/ai-test.webp "Form AI Test: target, kategori, tujuan, dan fitur terkait.")

### 6.2 Login ke website target

Jika website target memerlukan login, centang **“Perlu login ke target”**.

Isi:

- **URL login** — opsional; kosongkan jika login ada di URL target.
- **Email/Username** dan **Kata sandi** — opsional; jika kosong, runner
  memakai kredensial fallback yang dikonfigurasi administrator.
- **Instruksi login** — dipakai jika login diserahkan ke AI.
- **Label kolom email**, **Label kolom kata sandi**, **Label tombol masuk**.

Jika ketiga label diisi (contoh: `Email`, `Kata sandi`, `Masuk`), runner
mengisi form login secara deterministik berdasarkan label, tanpa AI. Cara ini lebih cepat dan
stabil daripada menyerahkan login ke AI.

Jika label dikosongkan, agen AI akan mencari field login sendiri. Cara ini
lebih fleksibel tetapi lebih lambat, bisa timeout, dan **kata sandi akan
dikirim ke provider model AI**. Isi ketiga label agar login deterministik
tanpa melibatkan model.

Keamanan kredensial:

- kredensial disimpan terenkripsi di database,
- kredensial dihapus setelah hasil run dikirim,
- nilai kredensial di log disamarkan (`[redacted]`) — tetapi jangan mengetik
  kata sandi di kolom tujuan/instruksi.

### 6.3 Antrean dan status

Status run:

| Status di layar | Arti |
|---|---|
| **Antre** | Menunggu runner |
| **Berjalan** | Sedang dijalankan |
| **Selesai** | Runner selesai; lihat hasil Berhasil/Gagal lalu Konfirmasi |
| **Ditolak** | Hasil ditolak; tidak menjadi riwayat |
| **Dibatalkan** | Dibatalkan sebelum diambil runner |
| **Gagal sistem** | Gagal karena infrastruktur/provider model/target diblokir — bukan hasil aplikasi; tidak bisa dikonfirmasi, baca Log lalu antrekan ulang |
| **Tersimpan** | Hasil sudah dikonfirmasi dan tersimpan sebagai riwayat pengujian |

Maksimal **3 run aktif** (queued/running) per pengguna. Tester hanya melihat run
milik sendiri; Ketua Tim melihat semua.

**Antrean AI** dan **Hasil AI** adalah halaman terpisah dari form `/ai-test`.
Antrean menampilkan run queued/running (bisa dibatalkan); Hasil AI menampilkan
run selesai untuk dikonfirmasi, ditolak, dihapus, atau dibaca log-nya.

Jika pengantrean otomatis aktif, run baru langsung dijalankan. Jika tidak,
run menunggu jadwal atau dijalankan manual oleh administrator.

Halaman Antrean AI memuat ulang otomatis selama ada run aktif.

![Antrean AI](public/panduan/ai-antrean.webp "Antrean AI: run yang menunggu atau sedang dijalankan.")

### 6.4 Hasil dan konfirmasi

Setelah selesai:

1. Buka **Hasil AI**, lihat hasil **BERHASIL/GAGAL** dan kategorinya.
2. Klik **Log** untuk melihat penyebab detail jika gagal.
3. Klik **Konfirmasi** untuk membuka form pengujian dengan data terisi.
4. Periksa dan lengkapi hasil, lalu simpan.
5. **Tolak** membuang hasil tanpa menyimpan riwayat; **Hapus** menghapus satu run; run yang sudah dikonfirmasi meminta
   konfirmasi kedua dan riwayat pengujiannya tetap ada.

Hasil AI **tidak otomatis** menjadi catatan resmi. Aturan uji ulang dan persetujuan
Ketua Tim tetap berlaku saat konfirmasi.

![Hasil AI](public/panduan/ai-hasil.webp "Hasil AI: draft yang perlu dikonfirmasi, ditolak, atau dihapus.")

### 6.5 Membaca log

Klik **Log** pada baris run. Log berisi:

- target dan model yang dipakai,
- langkah login/label kolom,
- keluaran e2e dan error model,
- laporan pengujian.

Log menyamarkan nilai kredensial (`[redacted]`), tetapi jangan mengetik
kata sandi di kolom tujuan/instruksi. Tombol Log hanya muncul untuk run yang
memiliki log; run lama sebelum fitur log aktif tidak memiliki log.

Penyebab umum kegagalan AI:

| Pesan | Arti | Tindakan |
|---|---|---|
| `MODEL_PROVIDER_FAILED ... high demand` | Model gratis sedang sibuk | Tunggu dan ulangi, atau ganti model |
| `TEST_TIMEOUT` / `ACTION_FAILED` | Agent terlalu lama atau macet | Sederhanakan tujuan, ganti model, atau gunakan login deterministik |
| Label kolom login tidak cocok | Label field login tidak cocok | Perbaiki label/URL login, lihat log |
| Login berhasil tetapi tujuan gagal | Masalah ada di langkah pengujian, bukan login | Periksa halaman target dan kriteria |
| Penyimpanan bukti belum aktif | Screenshot tidak bisa disimpan | Hubungi administrator; hasil tetap tersimpan |

### 6.6 Bukti screenshot

Screenshot disimpan ke penyimpanan bukti yang dikonfigurasi administrator.
Jika penyimpanan belum aktif, hasil tetap disimpan tetapi screenshot dilewati
dan muncul catatan sistem.

Bukti dienkripsi sebelum diunggah dan disajikan lewat aplikasi, hanya untuk
pengguna yang sudah login. Administrator mengatur kunci enkripsi di lingkungan
yang memakai penyimpanan bukti (lihat bagian 11.1).

### 6.7 Batasan AI Test

- Bukan pengganti keputusan tester; hasil wajib dikonfirmasi.
- MFA, CAPTCHA, SSO, dan login non-standar sering tidak bisa diotomasi.
- Model gratis memiliki rate limit dan bisa berubah-ubah.
- Browser berjalan di runner eksternal, bukan di Vercel.
- Gunakan akun tester khusus dengan hak minimal; jangan memakai akun admin
  produksi.
- Jangan menguji situs yang bukan milik Anda atau yang tidak Anda punya izin
  untuk menguji.
- Target internal (localhost/intranet) hanya bisa diuji runner yang
  mengizinkannya; metadata cloud selalu ditolak. Setiap request browser,
  termasuk redirect dan navigasi agen, diperiksa ulang.

---

## 7. Panduan Ketua Tim

### 7.1 Proyek

Buat dan kelola proyek. Fitur dapat berlaku untuk semua proyek atau dibatasi
ke proyek tertentu; proyek yang masih dipakai tidak bisa dihapus.

### 7.2 Pengguna

Ketua dapat:

- menambah pengguna (kata sandi awal minimal 8 karakter),
- melihat daftar pengguna dan jumlah pengujiannya,
- mengubah nama atau email pengguna,
- mengubah peran Tester/Ketua Tim (tidak bisa menurunkan diri sendiri),
- membuat tautan reset kata sandi sekali pakai (tombol **Tautan reset**),
- menghapus pengguna yang belum punya riwayat (akun sendiri tidak bisa dihapus).

### 7.3 Peran Uji

Kelola master peran yang muncul di form pengujian. Peran nonaktif tidak muncul
untuk pengujian baru, tetapi data lama tetap tersimpan.

### 7.4 Siklus

Buat siklus pengujian, pilih **proyek** (opsional), dan tentukan fitur yang
termasuk di dalamnya. Jika proyek dipilih, daftar fitur untuk lingkup menyaring
ke fitur universal dan fitur yang berlaku untuk proyek itu.

- Jika siklus memiliki daftar fitur, form hanya menampilkan fitur dalam lingkup.
- Jika daftar fitur siklus dikosongkan, semua fitur aktif boleh diuji. Pilih fitur
  secara eksplisit untuk membatasi siklus.
- Satu fitur yang sama (mis. Login) dapat dipakai di beberapa siklus; tidak perlu
  membuat fitur baru per siklus.
- Memilih siklus di form pengujian juga menyaring daftar fitur ke proyek siklus.
- Uji ulang dan Tugas Saya mengikuti kombinasi fitur + peran + siklus.
- Gunakan filter **pencarian**, **status**, dan **proyek** di halaman Siklus.

### 7.5 Uji Ulang

Buka **Uji Ulang** untuk melihat permintaan. Halaman ini punya dua tab:
**Menunggu** dan **Riwayat permohonan**.

- **Setujui** dengan catatan opsional, atau
- **Tolak** dengan alasan (wajib diisi; alasan dikirim ke tester lewat notifikasi).

Permohonan yang kedaluwarsa (7 hari) tidak bisa lagi disetujui atau ditolak;
tester perlu mengajukan ulang. Tab Riwayat menampilkan keputusan terakhir.
Ketua Tim boleh menyetujui permohonannya sendiri.

Setelah disetujui, tester dapat melakukan uji ulang sekali. Gunakan kebijakan yang
konsisten agar riwayat tetap bermakna.

### 7.6 Impor Excel/CSV

Buka **Impor** dan ikuti langkah:

1. Unduh template **CSV** atau **XLSX** lewat tombol di halaman Impor.
2. Klik **Pilih berkas** untuk memilih `.xlsx` atau `.csv` (maks **2MB**, **5.000 baris**), lalu klik **Pratinjau**.
3. Setelah pratinjau tampil, sesuaikan **Sheet aktif** dan **Nomor baris judul kolom** bila perlu.
4. Periksa mapping kolom otomatis; ubah manual jika perlu.
5. Lihat pratinjau; baris tidak valid ditandai.
6. Pilih apakah error dilewati atau seluruh proses impor dibatalkan.
7. Klik **Impor X baris valid**.
8. Unduh **error CSV** jika ada baris yang gagal.

Kolom yang didukung:

`Tanggal`, `Email Tester`, `Fitur`, `Hasil`, `Peran`, `Siklus`, `Test Case`,
`Urgensi`, `Lingkungan`, `Diharapkan`, `Terjadi`, `Catatan`, `Bukti URL`,
`Ulang`.

Catatan:

- Baris duplikat (baris yang sama) otomatis dilewati.
- Impor yang sama tidak menggandakan data.
- Hasil Gagal membuat temuan dengan pembuat = tester pada baris tersebut.
  Nilai hasil yang diterima: `pass`/`fail` (Berhasil/Gagal). `critical` pada
  kolom Urgensi otomatis dilebur menjadi `high`.
- Impor tidak mengirim notifikasi.
- Riwayat impor tersedia untuk audit.

### 7.7 Aktivitas

Halaman **Aktivitas** menampilkan audit perubahan penting: master (fitur,
proyek, peran uji, siklus, pengguna, skenario uji), pembuatan tautan reset,
koreksi dan hapus riwayat pengujian, perubahan/hapus temuan, impor, serta aksi
AI Test (batalkan, tolak, hapus). Login dan keputusan persetujuan tidak
dicatat di sini (keputusan persetujuan terlihat di halaman **Uji Ulang**).
Gunakan **Cari aktivitas** dan filter **Jenis aksi** untuk menyaring.

---

## 8. Tips dan Praktik Baik

1. **Satu hasil = satu sesi.** Jangan menggabungkan beberapa fitur dalam satu
   catatan.
2. **Isi catatan yang bisa ditindaklanjuti.** Untuk hasil Gagal, tulis langkah
   reproduksi, expected, dan actual.
3. **Lampirkan bukti** untuk temuan yang perlu diperiksa orang lain.
4. **Jangan uji ulang tanpa alasan.** Semua uji ulang harus melalui persetujuan.
5. **Gunakan siklus** agar cakupan pengujian jelas.
6. **Untuk AI Test, mulai dari tujuan sederhana.** Jika sudah stabil, baru
   tambah langkah.
7. **Gunakan login deterministik** (label field) agar tidak bergantung pada AI.
8. **Baca Log sebelum menyimpulkan aplikasi error.** Banyak kegagalan AI berasal
   dari model sibuk, label login yang tidak cocok, atau timeout.
9. **Gunakan akun tester khusus** untuk website target, bukan akun produksi.
10. **Ekspor cadangan** riwayat secara berkala jika diperlukan.

---

## 9. Troubleshooting

| Gejala | Kemungkinan penyebab | Solusi |
|---|---|---|
| Tidak bisa login | Kata sandi salah / sesi lain aktif / rate limit | Tunggu, reset kata sandi, masuk ulang |
| “Pengujian ulang perlu persetujuan” | Semua uji ulang wajib persetujuan | Ajukan uji ulang, minta Ketua Tim menyetujui |
| Form uji ulang tidak bisa disimpan | Persetujuan belum ada/kedaluwarsa | Cek Uji Ulang; ajukan ulang |
| Unggah bukti gagal | Penyimpanan bukti belum aktif / file bukan gambar / lebih dari 2MB | Hubungi administrator; gunakan PNG/JPEG/WebP/GIF maksimal 2MB |
| Impor gagal | File lebih dari 2MB, lebih dari 5.000 baris, atau baris tidak valid | Pecah file, perbaiki error CSV |
| AI Test lama **Antre** | Runner tidak aktif / API key belum diisi | Hubungi administrator; runner mungkin belum berjalan |
| AI Test gagal `high demand` | Penyedia model sedang sibuk | Ulangi atau ganti model |
| AI Test langsung **Gagal sistem** target diblokir | Target metadata cloud/IP privat | Hubungi administrator; target internal hanya bisa diuji jika runner mengizinkannya |
| AI Test timeout | Tujuan terlalu kompleks / model lambat | Sederhanakan tujuan, pakai login deterministik |
| Tombol Log tidak ada | Run lama sebelum fitur log / log kosong | Gunakan log runner atau hubungi administrator |
| Screenshot tidak muncul | Penyimpanan bukti belum aktif | Hubungi administrator |
| PDF/CSV kosong | Filter tidak cocok | Longgarkan filter/tanggal |
| Halaman lambat | Server atau database sedang lambat | Coba lagi; hubungi administrator |

---

## 10. Batasan Produk

- Hasil AI adalah draft, bukan keputusan final.
- PDF/CSV dibatasi 5.000 baris per ekspor.
- Impor dibatasi 2MB / 5.000 baris agar proses impor tidak melewati batas waktu server.
- Satu akun hanya boleh memiliki satu sesi aktif.
- Bukti gambar dibatasi 2MB per file.
- AI Test tidak menjamin bisa menangani MFA/CAPTCHA/SSO.
- AI Test membutuhkan runner terpisah dan API key model; tanpa itu antrean tidak
  diproses.
- Bukti disajikan lewat aplikasi (wajib login), tetapi bila Blob store tidak
  privat, file tetap memakai URL acak yang bisa dibuka siapa pun yang punya
  tautannya; hindari data sensitif.
- Aplikasi memakai zona waktu Asia/Jakarta untuk tanggal pengujian.

---

## 11. Bantuan Lanjutan

Panduan ini mencakup alur pemakaian sehari-hari. Untuk masalah teknis (runner,
database, token, deployment), hubungi administrator aplikasi melalui kanal
internal tim.

### 11.1 Catatan administrator

- Beban AI: `AI_ENDURANCE_SECONDS`, `AI_STRESS_REQUESTS`, dan
  `AI_STRESS_CONCURRENCY` diatur di runner.
- Penyimpanan bukti: `BLOB_READ_WRITE_TOKEN` untuk Vercel Blob dan
  `EVIDENCE_ENCRYPTION_KEY` (minimal 20 karakter) untuk enkripsi bukti.
- Target internal: `AI_RUNNER_ALLOW_PRIVATE_TARGETS=1` di runner; metadata cloud
  tetap ditolak.

### 11.2 Referensi

- `README.md` — konfigurasi server, deploy, dan operasional untuk administrator.
- `PANDUAN-RINGKAS.md` — ringkasan alur harian.
