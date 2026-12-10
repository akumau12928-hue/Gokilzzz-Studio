-- ============================================================================
-- 04_seed_data.sql
-- Data Master Paket Studio, Contoh Data Uji, dan Konfigurasi Akun Admin
-- ============================================================================

-- 1. Data Master Paket Studio (Sesuai produksi)
INSERT INTO public.studio_packages (nama_paket, harga_per_jam, min_jam)
VALUES
    ('Studio Standart', 150000, 1),
    ('Studio Medium', 250000, 1),
    ('Studio Profesional', 350000, 2)
ON CONFLICT (nama_paket)
DO UPDATE SET
    harga_per_jam = EXCLUDED.harga_per_jam,
    min_jam = EXCLUDED.min_jam;

-- 2. Contoh Data Dummy Transaksi Pemesanan (Opsional untuk pengujian)
INSERT INTO public.bookings (
    kode_booking, username, user_email, nama, whatsapp,
    tanggal, paket, durasi, jam, catatan, total_harga,
    nama_pengirim, bukti_url, status
) VALUES (
    'GKZ-20261210-1001',
    'band_simulasi',
    'user@example.com',
    'Andi Pratama',
    '081234567890',
    CURRENT_DATE + INTERVAL '1 day',
    'Studio Medium',
    '2 Jam',
    '14:00',
    'Butuh tambahan 2 mic vokal',
    500000,
    'Andi Pratama',
    'https://example.supabase.co/storage/v1/object/public/bukti-pembayaran/sample.jpg',
    'TERKONFIRMASI'::public.booking_status
)
ON CONFLICT (kode_booking) DO NOTHING;

-- 3. Contoh Data Override Slot Jadwal oleh Admin
INSERT INTO public.slot_overrides (tanggal, paket, jam, override_status, catatan)
VALUES (
    CURRENT_DATE + INTERVAL '2 days',
    'Studio Profesional',
    '10:00',
    'DISABLED',
    'Maintenance mixer & kalibrasi akustik'
)
ON CONFLICT (tanggal, paket, jam) DO NOTHING;

-- ============================================================================
-- 4. Query Menjadikan Akun Pengguna Sebagai Admin (Jalankan manual dengan email admin)
-- ============================================================================
-- UPDATE auth.users
-- SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
-- WHERE email = 'admin@gokilzzzstudio.com';
