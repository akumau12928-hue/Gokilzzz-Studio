-- ============================================================================
-- 02_rls_policies.sql
-- Row Level Security (RLS) Policies & Konfigurasi Storage Bucket
-- ============================================================================

-- 1. Aktifkan Row Level Security pada seluruh tabel public
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slot_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_packages ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- A. POLICIES TABEL: public.bookings
-- ============================================================================

DROP POLICY IF EXISTS "User hanya baca booking sendiri" ON public.bookings;
CREATE POLICY "User hanya baca booking sendiri"
ON public.bookings
FOR SELECT
TO public
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admin bisa melihat semua booking" ON public.bookings;
CREATE POLICY "Admin bisa melihat semua booking"
ON public.bookings
FOR SELECT
TO public
USING (((auth.jwt() -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text);

DROP POLICY IF EXISTS "Admin bisa memperbarui booking" ON public.bookings;
CREATE POLICY "Admin bisa memperbarui booking"
ON public.bookings
FOR UPDATE
TO public
USING (((auth.jwt() -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text)
WITH CHECK (((auth.jwt() -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text);

DROP POLICY IF EXISTS "Admin bisa menghapus booking" ON public.bookings;
CREATE POLICY "Admin bisa menghapus booking"
ON public.bookings
FOR DELETE
TO public
USING (((auth.jwt() -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text);

-- Catatan: INSERT pada public.bookings ditangani secara aman melalui fungsi RPC
-- SECURITY DEFINER `public.create_secure_booking(...)` untuk mencegah manipulasi harga/jam.

-- ============================================================================
-- B. POLICIES TABEL: public.slot_overrides
-- ============================================================================

DROP POLICY IF EXISTS "Publik bisa membaca slot_overrides" ON public.slot_overrides;
CREATE POLICY "Publik bisa membaca slot_overrides"
ON public.slot_overrides
FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Admin kelola slot_overrides" ON public.slot_overrides;
CREATE POLICY "Admin kelola slot_overrides"
ON public.slot_overrides
FOR ALL
TO public
USING (((auth.jwt() -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text)
WITH CHECK (((auth.jwt() -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text);

-- ============================================================================
-- C. POLICIES TABEL: public.studio_packages
-- ============================================================================

DROP POLICY IF EXISTS "Publik bisa baca paket" ON public.studio_packages;
CREATE POLICY "Publik bisa baca paket"
ON public.studio_packages
FOR SELECT
TO public
USING (true);

-- ============================================================================
-- D. BUCKET & POLICIES STORAGE: storage.objects ('bukti-pembayaran')
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('bukti-pembayaran', 'bukti-pembayaran', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "User login bisa upload bukti" ON storage.objects;
CREATE POLICY "User login bisa upload bukti"
ON storage.objects
FOR INSERT
TO public
WITH CHECK (bucket_id = 'bukti-pembayaran'::text);

DROP POLICY IF EXISTS "Publik bisa melihat bukti via link" ON storage.objects;
CREATE POLICY "Publik bisa melihat bukti via link"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'bukti-pembayaran'::text);
