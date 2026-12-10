# Dokumentasi Database PostgreSQL (Supabase) — GOKILZZZ STUDIO

Arsip ini berisi seluruh kode SQL PostgreSQL yang digunakan pada backend **GOKILZZZ STUDIO** (Sistem Reservasi & Manajemen Jadwal Studio Musik), yang telah dipisahkan berdasarkan fungsinya.

## Daftar File & Urutan Eksekusi

Jika ingin membangun ulang skema database dari awal di **SQL Editor** Supabase/PostgreSQL, jalankan file secara berurutan:

1. **`01_schema_tables.sql`**
   - Membuat custom ENUM `public.booking_status` (`MENUNGGU VERIFIKASI`, `TERKONFIRMASI`, `DITOLAK`, `SELESAI`).
   - Membuat tabel `studio_packages`, `bookings`, dan `slot_overrides` beserta *Primary Key*, *Foreign Key*, *Unique Constraint* (`tanggal, paket, jam`), dan indeks pencarian.
2. **`02_rls_policies.sql`**
   - Mengaktifkan *Row Level Security* (RLS) pada seluruh tabel `public`.
   - Mendefinisikan aturan akses berbasis `auth.uid()` (untuk isolasi riwayat transaksi pelanggan) dan `auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'` (untuk hak akses penuh admin).
   - Membuat bucket Supabase Storage `bukti-pembayaran` beserta *policy* unggah dan baca publik.
3. **`03_functions_rpc.sql`**
   - `admin_set_slot_override`: Fungsi `SECURITY DEFINER` bagi admin untuk membuka (`ENABLED`), menutup (`DISABLED`), atau mereset (`NORMAL`) ketersediaan slot jam.
   - `get_booked_slots`: Fungsi pengambilan jadwal terisi/ditutup secara real-time dengan memperhitungkan *override* admin.
   - `create_secure_booking`: Fungsi pembuatan pesanan dengan validasi harga dari server, pengecekan durasi minimal paket, dan pencegahan bentrok jadwal (*double-booking*).
4. **`04_seed_data.sql`**
   - Mengisi data master tarif paket studio (`Studio Standart`, `Studio Medium`, `Studio Profesional`).
   - Menyertakan contoh data simulasi transaksi & *override* jadwal, serta query template untuk menetapkan `role: admin` pada `auth.users`.
