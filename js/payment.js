document.addEventListener("DOMContentLoaded", async () => {
    // ==========================================
    // 1. VALIDASI SESI LOGIN & DATA BOOKING
    // ==========================================
    const { data: { session } } = await db.auth.getSession();
    if (!session) {
        alert("Sesi login Anda telah berakhir. Silakan login kembali.");
        window.location.href = "login.html";
        return;
    }

    const rawBookingData = localStorage.getItem("gokilzzz_booking");
    if (!rawBookingData) {
        alert("Data booking tidak ditemukan. Silakan isi form booking terlebih dahulu.");
        window.location.href = "booking.html";
        return;
    }

    const bookingData = JSON.parse(rawBookingData);

    // ==========================================
    // 2. TAMPILKAN RINGKASAN TAGIHAN
    // ==========================================
    const namaPaymentEl = document.getElementById("namaPayment");
    const whatsappPaymentEl = document.getElementById("whatsappPayment");
    const paketDipilihTextEl = document.getElementById("paketDipilihText");
    const durasiDipilihTextEl = document.getElementById("durasiDipilihText");
    const totalHargaTextEl = document.getElementById("totalHargaText");

    if (namaPaymentEl) namaPaymentEl.value = bookingData.nama || "-";
    if (whatsappPaymentEl) whatsappPaymentEl.value = bookingData.whatsapp || "-";
    if (paketDipilihTextEl) paketDipilihTextEl.textContent = bookingData.paket || "-";
    if (durasiDipilihTextEl) durasiDipilihTextEl.textContent = bookingData.durasi || "-";
    if (totalHargaTextEl) {
        const nominal = Number(bookingData.totalHarga) || 0;
        totalHargaTextEl.textContent = "Rp " + nominal.toLocaleString("id-ID");
    }

    // ==========================================
    // 3. PEMICU UPLOAD FILE & VALIDASI GAMBAR
    // ==========================================
    const paymentForm = document.getElementById("paymentForm");
    const namaPengirimInput = document.getElementById("namaPengirim");
    const buktiFileInput = document.getElementById("buktiFile");
    const uploadBtnTrigger = document.getElementById("uploadBtnTrigger");
    const fileNameLabel = document.getElementById("fileNameLabel");

    const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

    if (uploadBtnTrigger && buktiFileInput) {
        uploadBtnTrigger.style.cursor = "pointer";
        uploadBtnTrigger.addEventListener("click", () => {
            buktiFileInput.click();
        });
    }

    if (buktiFileInput && fileNameLabel) {
        buktiFileInput.addEventListener("change", () => {
            const file = buktiFileInput.files[0];
            if (!file) {
                fileNameLabel.textContent = "Tambahkan file...";
                return;
            }

            if (!ALLOWED_MIME_TYPES.includes(file.type)) {
                alert("Format file tidak didukung! Harap unggah gambar JPG, PNG, atau WEBP.");
                buktiFileInput.value = "";
                fileNameLabel.textContent = "Tambahkan file...";
                return;
            }

            if (file.size > MAX_FILE_SIZE) {
                alert("Ukuran file terlalu besar! Maksimal 5 MB.");
                buktiFileInput.value = "";
                fileNameLabel.textContent = "Tambahkan file...";
                return;
            }

            fileNameLabel.textContent = file.name;
        });
    }

    // ==========================================
    // 4. UPLOAD BUKTI & SIMPAN VIA RPC AMAN
    // ==========================================
    if (paymentForm) {
        paymentForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const namaPengirim = namaPengirimInput ? namaPengirimInput.value.trim() : "";
            const file = buktiFileInput && buktiFileInput.files ? buktiFileInput.files[0] : null;
            const submitBtn = paymentForm.querySelector(".btn-submit");

            if (!namaPengirim) {
                alert("Silakan isi Nama Pemilik Rekening / E-Wallet Pengirim terlebih dahulu.");
                return;
            }

            if (!file) {
                alert("Silakan unggah foto/screenshot bukti pembayaran QRIS.");
                return;
            }

            if (!ALLOWED_MIME_TYPES.includes(file.type) || file.size > MAX_FILE_SIZE) {
                alert("File bukti pembayaran tidak valid atau melebihi 5 MB.");
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = "MENGUNGGAH BUKTI...";
            }

            try {
                const fileExt = file.name.split(".").pop().toLowerCase() || "jpg";
                const randomId = crypto.randomUUID ? crypto.randomUUID() : Date.now();
                const filePath = `${session.user.id}/${randomId}.${fileExt}`;

                // 1. Upload gambar bukti ke Supabase Storage
                const { error: uploadError } = await db.storage
                    .from("bukti-pembayaran")
                    .upload(filePath, file, { contentType: file.type });

                if (uploadError) throw uploadError;

                // 2. Ambil Public URL gambar
                const { data: publicUrlData } = db.storage
                    .from("bukti-pembayaran")
                    .getPublicUrl(filePath);

                const buktiUrl = publicUrlData.publicUrl;

                if (submitBtn) {
                    submitBtn.textContent = "MENYIMPAN RESERVASI...";
                }

                // 3. Panggil RPC server agar harga & slot jadwal divalidasi ulang di database
                const { data: rpcResult, error: rpcError } = await db.rpc("create_secure_booking", {
                    p_nama: bookingData.nama,
                    p_whatsapp: bookingData.whatsapp,
                    p_tanggal: bookingData.tanggal,
                    p_paket: bookingData.paket,
                    p_durasi_jam: Number(bookingData.durasiJam) || parseInt(bookingData.durasi) || 1,
                    p_jam: bookingData.jam,
                    p_catatan: bookingData.catatan || "-",
                    p_nama_pengirim: namaPengirim,
                    p_bukti_url: buktiUrl
                });

                if (rpcError) throw rpcError;

                // 4. Simpan hasil transaksi resmi dari server untuk halaman success.html
                const completedBooking = {
                    ...bookingData,
                    kodeBooking: rpcResult.kode_booking,
                    totalHarga: rpcResult.total_harga,
                    namaPengirim: namaPengirim,
                    buktiUrl: buktiUrl,
                    status: "MENUNGGU VERIFIKASI"
                };

                localStorage.setItem("gokilzzz_completed_booking", JSON.stringify(completedBooking));
                localStorage.removeItem("gokilzzz_booking");

                window.location.href = "success.html";
            } catch (err) {
                console.error("Gagal submit pembayaran:", err);
                alert("Terjadi kesalahan saat mengirim pembayaran: " + err.message);
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "SUBMIT PEMBAYARAN";
                }
            }
        });
    }
});