-- ============================================================================
-- 03_functions_rpc.sql
-- Stored Procedures & RPC Functions (PL/pgSQL & SQL) - GOKILZZZ STUDIO
-- ============================================================================

-- 1. RPC untuk Admin membuka (ENABLED), menutup (DISABLED), atau mereset (NORMAL) slot jam
CREATE OR REPLACE FUNCTION public.admin_set_slot_override(
    p_tanggal date,
    p_paket text,
    p_jam text,
    p_status text,
    p_catatan text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
BEGIN
    -- Pastikan pemanggil adalah admin
    IF COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' THEN
        RAISE EXCEPTION 'Akses ditolak: Hanya admin yang dapat mengubah jadwal.';
    END IF;

    IF p_status = 'NORMAL' THEN
        DELETE FROM public.slot_overrides
        WHERE tanggal = p_tanggal AND paket = p_paket AND jam = p_jam;
    ELSE
        INSERT INTO public.slot_overrides (tanggal, paket, jam, override_status, catatan, updated_at)
        VALUES (p_tanggal, p_paket, p_jam, p_status, p_catatan, NOW())
        ON CONFLICT (tanggal, paket, jam)
        DO UPDATE SET
            override_status = EXCLUDED.override_status,
            catatan = EXCLUDED.catatan,
            updated_at = NOW();
    END IF;
END;
$function$;

-- 2. RPC untuk mengambil daftar slot jam yang terisi/ditutup pada tanggal & paket tertentu
CREATE OR REPLACE FUNCTION public.get_booked_slots(
    p_tanggal date,
    p_paket text
)
RETURNS TABLE(jam text, durasi text)
LANGUAGE sql
SECURITY DEFINER
AS $function$
    -- A. Ambil booking aktif yang jam mulainya TIDAK di-enable paksa oleh admin
    SELECT b.jam, b.durasi
    FROM public.bookings b
    WHERE b.tanggal = p_tanggal
      AND b.paket = p_paket
      AND b.status <> 'DITOLAK'::public.booking_status
      AND NOT EXISTS (
          SELECT 1
          FROM public.slot_overrides o
          WHERE o.tanggal = p_tanggal
            AND o.paket = p_paket
            AND o.override_status = 'ENABLED'
            AND CAST(split_part(o.jam, ':', 1) AS INTEGER) >= CAST(split_part(b.jam, ':', 1) AS INTEGER)
            AND CAST(split_part(o.jam, ':', 1) AS INTEGER) < (
                CAST(split_part(b.jam, ':', 1) AS INTEGER) + CAST(regexp_replace(b.durasi, '[^0-9]', '', 'g') AS INTEGER)
            )
      )

    UNION ALL

    -- B. Tambahkan slot yang ditutup manual (DISABLED) oleh admin sebagai blok 1 Jam
    SELECT o.jam, '1 Jam'::TEXT AS durasi
    FROM public.slot_overrides o
    WHERE o.tanggal = p_tanggal
      AND o.paket = p_paket
      AND o.override_status = 'DISABLED';
$function$;

-- 3. RPC untuk membuat transaksi pemesanan secara aman (validasi harga, durasi & bentrok jadwal)
CREATE OR REPLACE FUNCTION public.create_secure_booking(
    p_nama text,
    p_whatsapp text,
    p_tanggal date,
    p_paket text,
    p_durasi_jam integer,
    p_jam text,
    p_catatan text,
    p_nama_pengirim text,
    p_bukti_url text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
    v_user_id UUID := auth.uid();
    v_user_email TEXT;
    v_username TEXT;
    v_harga_per_jam INTEGER;
    v_min_jam INTEGER;
    v_total_harga INTEGER;
    v_kode_booking TEXT;
    v_start_hour INTEGER;
    v_end_hour INTEGER;
    v_conflict_count INTEGER;
    v_disabled_count INTEGER;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: Anda harus login terlebih dahulu.';
    END IF;

    SELECT email, COALESCE(raw_user_meta_data->>'username', split_part(email, '@', 1))
    INTO v_user_email, v_username
    FROM auth.users WHERE id = v_user_id;

    SELECT harga_per_jam, min_jam INTO v_harga_per_jam, v_min_jam
    FROM public.studio_packages WHERE nama_paket = p_paket;

    IF v_harga_per_jam IS NULL THEN
        RAISE EXCEPTION 'Paket studio tidak valid.';
    END IF;

    IF p_durasi_jam < v_min_jam OR p_durasi_jam <= 0 THEN
        RAISE EXCEPTION 'Durasi minimal untuk paket ini adalah % jam.', v_min_jam;
    END IF;

    v_total_harga := v_harga_per_jam * p_durasi_jam;
    v_start_hour := CAST(split_part(p_jam, ':', 1) AS INTEGER);
    v_end_hour := v_start_hour + p_durasi_jam;

    -- Cek 1: Apakah ada jam di rentang pilihan yang di-DISABLE manual oleh admin?
    SELECT COUNT(*) INTO v_disabled_count
    FROM public.slot_overrides
    WHERE tanggal = p_tanggal
      AND paket = p_paket
      AND override_status = 'DISABLED'
      AND CAST(split_part(jam, ':', 1) AS INTEGER) >= v_start_hour
      AND CAST(split_part(jam, ':', 1) AS INTEGER) < v_end_hour;

    IF v_disabled_count > 0 THEN
        RAISE EXCEPTION 'Maaf, salah satu jam pada rentang tersebut sedang ditutup oleh admin. Silakan pilih jam lain.';
    END IF;

    -- Cek 2: Cek bentrok dengan booking aktif (kecuali jika admin sudah ENABLE paksa seluruh jam pada rentang ini)
    SELECT COUNT(*) INTO v_conflict_count
    FROM public.bookings b
    WHERE b.tanggal = p_tanggal
      AND b.paket = p_paket
      AND b.status <> 'DITOLAK'::public.booking_status
      AND (
          CAST(split_part(b.jam, ':', 1) AS INTEGER) < v_end_hour
          AND (CAST(split_part(b.jam, ':', 1) AS INTEGER) + CAST(regexp_replace(b.durasi, '[^0-9]', '', 'g') AS INTEGER)) > v_start_hour
      )
      AND (
          SELECT COUNT(*)
          FROM public.slot_overrides o
          WHERE o.tanggal = p_tanggal
            AND o.paket = p_paket
            AND o.override_status = 'ENABLED'
            AND CAST(split_part(o.jam, ':', 1) AS INTEGER) >= v_start_hour
            AND CAST(split_part(o.jam, ':', 1) AS INTEGER) < v_end_hour
      ) < p_durasi_jam;

    IF v_conflict_count > 0 THEN
        RAISE EXCEPTION 'Maaf, slot jam tersebut baru saja dipesan orang lain. Silakan pilih jam lain.';
    END IF;

    v_kode_booking := 'GKZ-' || to_char(NOW(), 'YYYYMMDD') || '-' || floor(1000 + random() * 9000)::TEXT;

    INSERT INTO public.bookings (
        user_id, kode_booking, username, user_email, nama, whatsapp,
        tanggal, paket, durasi, jam, catatan, total_harga,
        nama_pengirim, bukti_url, status
    ) VALUES (
        v_user_id, v_kode_booking, v_username, v_user_email, p_nama, p_whatsapp,
        p_tanggal, p_paket, p_durasi_jam || ' Jam', p_jam, COALESCE(NULLIF(p_catatan, ''), '-'),
        v_total_harga, p_nama_pengirim, p_bukti_url, 'MENUNGGU VERIFIKASI'::public.booking_status
    );

    RETURN json_build_object(
        'kode_booking', v_kode_booking,
        'total_harga', v_total_harga
    );
END;
$function$;

-- 4. Hak akses eksekusi fungsi RPC
GRANT EXECUTE ON FUNCTION public.get_booked_slots(date, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_secure_booking(text, text, date, text, integer, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_slot_override(date, text, text, text, text) TO authenticated;
