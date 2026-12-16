# 🎸 GOKILZZZ STUDIO — Sistem Reservasi & Manajemen Jadwal Studio Musik

Aplikasi web sistem pemesanan (*booking*) studio musik secara daring yang dilengkapi dengan pengecekan ketersediaan slot secara *real-time*, unggah bukti pembayaran, riwayat transaksi terisolasi per pengguna, serta panel admin untuk verifikasi pesanan dan pengaturan jadwal manual.

> **Catatan Akademik:** Proyek ini dikembangkan sebagai **Tugas Akhir Mata Kuliah Pemrograman Website (Semester 3)**.

---

## 🌐 Live Demo
* **Website Produksi:** [https://gokilzzz-studio.vercel.app](https://gokilzzz-studio.vercel.app) *(sesuaikan dengan URL Vercel kamu)*

---

## ✨ Fitur Utama

### 👤 Sisi Pelanggan (User)
* **Informasi & Katalog Studio:** Halaman beranda (`dashboard.html`), daftar paket & tarif sewa (`paket.html`), rincian fasilitas (`fasilitas.html`), dan galeri studio (`galeri.html`).
* **Sistem Autentikasi Lengkap:** Registrasi akun baru, login, serta pemulihan kata sandi melalui email (`login.html`, `register.html`, `lupa password.html`, `reset password.html`).
* **Pemesanan Jadwal Real-Time (`booking.html`):** Memilih paket studio, tanggal, dan jam mulai dengan validasi otomatis terhadap slot yang sudah dipesan atau ditutup oleh admin.
* **Konfirmasi & Unggah Bukti Transfer (`payment.html`):** Perhitungan total biaya otomatis berdasarkan durasi sewa dan unggah bukti pembayaran langsung ke cloud storage.
* **Riwayat Pemesanan Pribadi (`history.html`):** Pelanggan hanya dapat melihat daftar transaksi dan status verifikasi miliknya sendiri.

### 🛡️ Sisi Pengelola (Admin — `admin.html`)
* **Verifikasi Pembayaran:** Meninjau bukti transfer dan memperbarui status pemesanan (`MENUNGGU VERIFIKASI`, `TERKONFIRMASI`, `DITOLAK`, `SELESAI`).
* **Manajemen Override Jadwal (`ENABLE` / `DISABLE`):** Membuka atau menutup slot jam tertentu secara manual (misalnya untuk keperluan *maintenance* alat atau penyesuaian jadwal mendadak).
* **Mode Pratinjau Web:** Navigasi langsung ke tampilan pelanggan tanpa kehilangan sesi admin.

---

## 🛠️ Teknologi yang Digunakan

* **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+)
* **Backend & Database:** [Supabase](https://supabase.com/)
  * **PostgreSQL:** Penyimpanan data paket, transaksi pemesanan, dan konfigurasi jadwal.
  * **Row Level Security (RLS):** Pembatasan hak akses data berdasarkan `auth.uid()` dan `app_metadata` role `admin`.
  * **PostgreSQL RPC Functions (`SECURITY DEFINER`):** Validasi harga dari sisi server dan pencegahan bentrok jadwal (*double-booking*).
  * **Supabase Auth & Storage:** Manajemen sesi pengguna dan penyimpanan gambar bukti pembayaran.
* **Deployment:** [Vercel](https://vercel.com/)

---

## 📁 Struktur Direktori

```text
public/
├── css/
│   ├── admin.css           # Styling khusus halaman panel admin
│   └── style.css           # Styling utama halaman pelanggan & autentikasi
├── images/                 # Aset gambar latar belakang & galeri studio
├── js/                     # Konfigurasi Supabase & logika interaksi halaman
├── dashboard.html          # Halaman utama (Beranda)
├── paket.html              # Daftar paket & tarif studio
├── fasilitas.html          # Informasi fasilitas ruangan & alat
├── galeri.html             # Galeri foto studio
├── booking.html            # Formulir pemilihan jadwal & paket
├── payment.html            # Halaman pembayaran & upload bukti transfer
├── success.html            # Konfirmasi pemesanan berhasil
├── history.html            # Riwayat transaksi pelanggan
├── admin.html              # Dashboard pengelolaan pesanan & jadwal
├── login.html              # Halaman masuk akun
├── register.html           # Halaman pendaftaran akun baru
├── lupa password.html      # Permintaan reset kata sandi
├── reset password.html     # Pembaruan kata sandi baru
└── vercel.json             # Konfigurasi routing halaman utama Vercel
```

---

## 🚀 Cara Menjalankan Secara Lokal

1. **Clone repositori ini:**
   ```bash
   git clone [https://github.com/akumau12928-hue/Gokilzzzstudio.git](https://github.com/akumau12928-hue/Gokilzzzstudio.git)
   cd Gokilzzzstudio
   ```
2. **Konfigurasi Supabase:**
   * Buat proyek baru di [Supabase](https://supabase.com/).
   * Jalankan skema tabel, *RLS policies*, fungsi RPC, dan data awal pada menu **SQL Editor**.
   * Pastikan URL dan `anon` key pada file konfigurasi JavaScript sudah sesuai dengan proyek Supabase kamu.
3. **Jalankan di Browser:**
   * Buka folder proyek di **VS Code**, lalu jalankan menggunakan ekstensi **Live Server** (klik kanan `dashboard.html` > **Open with Live Server**).

---

## 👨‍💻 Pengembang
* **GitHub:** [@akumau12928-hue](https://github.com/akumau12928-hue)