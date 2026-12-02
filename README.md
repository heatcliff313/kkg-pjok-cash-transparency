# Sistem Informasi Transparansi Kas & Iuran Anggota — KKG PJOK Denpasar Timur

![Next.js](https://img.shields.io/badge/Next.js-App_Router-black?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.x-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%7C_Auth_%7C_Storage-3ECF8E?style=flat-square&logo=supabase&logoColor=white)

Aplikasi web berbasis **Next.js (App Router)** dan **Supabase** yang dirancang untuk mewujudkan transparansi keuangan serta menyederhanakan pencatatan iuran bulanan dan arus kas kegiatan pada **KKG PJOK Denpasar Timur**.

---

## Latar Belakang & Tujuan

Pengelolaan kas organisasi profesi guru sering kali menghadapi kendala pencatatan manual yang terpisah antara buku iuran anggota dan buku kas umum, serta minimnya akses transparansi real-time bagi anggota. Aplikasi ini menyelesaikan permasalahan tersebut melalui:
1. **Portal Transparansi Publik:** Memungkinkan setiap anggota mengecek status iuran pribadi dan riwayat pemasukan/pengeluaran kegiatan secara mandiri tanpa perlu login.
2. **Otomatisasi Pencatatan Kas (Atomic RPC):** Menghilangkan input ganda—setiap kali pengurus menandai iuran anggota sebagai *Lunas*, sistem secara otomatis mencatat pemasukan pada buku kas utama dan memperbarui saldo keseluruhan secara atomik.
3. **Mobile-First UX:** Antarmuka responsif berbasis kartu (card-based layout) dan sidebar drawer yang dioptimalkan untuk akses cepat melalui perangkat seluler maupun desktop.

---

## Fitur Utama

### 1. Portal Publik (Akses Anggota KKG)
- **Ringkasan Saldo Real-Time:** Menampilkan **Total Sisa Saldo** sepanjang waktu, **Total Pemasukan**, dan **Total Pengeluaran** berdasarkan filter tahun yang dipilih.
- **Cek Status Iuran Anggota:** Pencarian cepat berdasarkan nama guru atau asal sekolah, dilengkapi halaman rincian status pembayaran 12 bulan (Januari–Desember).
- **Transparansi Alur Kas & Bukti Kegiatan:** Daftar kartu transaksi pemasukan dan pengeluaran yang dapat difilter berdasarkan jenis transaksi dan bulan, lengkap dengan pop-up **Detail Kas** untuk melihat keterangan lengkap serta foto nota/bukti kegiatan.

### 2. Panel Pengurus (Admin Dashboard)
- **Dashboard Ringkasan Kas:** Pemantauan ikhtisar saldo dan arus kas tahunan dengan navigasi *Responsive Sidebar* (Desktop Fixed Sidebar & Mobile Slide-Over Drawer).
- **Kelola Iuran Anggota:** Manajemen status pembayaran per anggota per bulan dengan sinkronisasi otomatis ke tabel transaksi kas menggunakan fungsi PostgreSQL RPC (`toggle_member_dues`).
- **Manajemen Transaksi Kas:** Pencatatan pemasukan tambahan dan pengeluaran kegiatan melalui modal pop-up, dilengkapi fitur **kompresi gambar otomatis di sisi klien** (`< 300 KB`, format WebP) sebelum diunggah ke Supabase Storage.
- **Manajemen Data Anggota:** Tambah, perbarui profil, dan atur status keaktifan anggota (`Aktif` / `Non-Aktif`) dengan validasi penghapusan untuk menjaga integritas riwayat keuangan.
- **Pengaturan & Export Laporan LPJ:** Pengaturan nominal iuran bulanan dinamis serta fitur ekspor laporan matriks iuran dan arus kas ke format **Excel (`.xlsx`)** dan **PDF**.

---

## Tech Stack

| Kategori | Teknologi |
| :--- | :--- |
| **Framework & Bahasa** | Next.js (App Router), React, TypeScript |
| **Styling & UI** | Tailwind CSS, Lucide React Icons |
| **Backend & Database** | Supabase (PostgreSQL, Auth `@supabase/ssr`, Storage) |
| **Keamanan & Integritas** | Row Level Security (RLS), PostgreSQL RPC Functions |
| **Ekspor & Media** | SheetJS (`xlsx`), jsPDF, HTML5 Canvas Client-Side Image Compression |

---

## Struktur Database & Keamanan

Aplikasi ini menggunakan 4 tabel utama di PostgreSQL Supabase dengan perlindungan **Row Level Security (RLS)**:
- `members` — Data master anggota KKG (nama lengkap, asal sekolah, tahun bergabung, status aktif).
- `dues_payments` — Catatan status pembayaran iuran bulanan per anggota dan tahun.
- `transactions` — Buku besar alur kas (pemasukan iuran otomatis, pemasukan lainnya, pengeluaran kegiatan, dan URL bukti transaksi).
- `settings` — Konfigurasi sistem seperti nominal iuran bulanan aktif.

**Mekanisme Keamanan:**
- Role `anon` (Publik) hanya diberikan izin `SELECT` (*read-only*).
- Operasi penulisan (`INSERT`, `UPDATE`, `DELETE`) dan unggah file ke Storage Bucket dibatasi ketat hanya untuk role `authenticated` (Pengurus/Admin).
- Perubahan status iuran dieksekusi melalui fungsi `toggle_member_dues` di sisi database untuk menjamin konsistensi data (*ACID compliance*).

---

## Struktur Direktori Proyek

```text
├── src/
│   ├── app/
│   │   ├── admin/              # Rute terproteksi khusus Pengurus (Dashboard, Iuran, Alur Kas, Anggota, Pengaturan)
│   │   ├── anggota/[id]/       # Halaman detail rincian iuran bulanan anggota (Publik)
│   │   ├── login/              # Halaman autentikasi Pengurus
│   │   └── page.tsx            # Halaman utama Portal Transparansi Publik (SSR/ISR)
│   ├── components/             # Komponen UI reusable (Sidebar, Modals, Cards, Filters)
│   └── utils/                  # Konfigurasi Supabase client/server, kompresi gambar, & export XLSX/PDF
├── supabase/
│   ├── schema.sql              # Definisi tabel, indeks, dan fungsi RPC PostgreSQL
│   └── policies.sql            # Aturan Row Level Security (RLS) dan Storage Bucket
└── .env.local.example          # Template konfigurasi environment variables
