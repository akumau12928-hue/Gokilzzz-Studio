function escapeHTML(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

document.addEventListener("DOMContentLoaded", async () => {
    // ==========================================
    // 1. PROTEKSI HALAMAN VIA SESI SUPABASE AUTH
    // ==========================================
    const { data: { session } } = await db.auth.getSession();
    if (!session) {
        alert("Silakan login terlebih dahulu untuk melihat profil dan histori pemesanan.");
        window.location.href = "login.html";
        return;
    }

    const currentUser = session.user;
    const savedEmail = currentUser.email || "-";
    const savedUsername = currentUser.user_metadata?.username || savedEmail.split("@")[0] || "-";

    // ==========================================
    // 2. HELPER FORMAT TANGGAL, JAM, & STATUS
    // ==========================================
    function formatTanggalIndonesia(dateString) {
        if (!dateString) return "-";
        const dateObj = new Date(dateString + "T00:00:00");
        if (isNaN(dateObj.getTime())) return dateString;

        return dateObj.toLocaleDateString("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    function formatWaktuDibuat(isoString) {
        if (!isoString) return "-";
        const dateObj = new Date(isoString);
        if (isNaN(dateObj.getTime())) return isoString;

        return dateObj.toLocaleString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }) + " WIB";
    }

    function formatRentangJam(jamMulai, durasiText) {
        if (!jamMulai) return "-";
        const durasiJam = parseInt(durasiText) || 1;
        const [hourStr, minuteStr] = jamMulai.split(":");
        const startHour = parseInt(hourStr);

        if (isNaN(startHour)) return `${jamMulai} WIB (${durasiText})`;

        const endHour = (startHour + durasiJam) % 24;
        const formattedEndHour = String(endHour).padStart(2, "0");
        return `${jamMulai} - ${formattedEndHour}:${minuteStr || "00"} WIB (${durasiText})`;
    }

    function getStatusBadgeClass(statusText) {
        const normalized = (statusText || "").toUpperCase();
        if (normalized === "TERVERIFIKASI" || normalized === "VERIFIED") {
            return "badge-status verified";
        }
        if (normalized === "DITOLAK" || normalized === "REJECTED") {
            return "badge-status rejected";
        }
        return "badge-status";
    }

    // ==========================================
    // 3. AMBIL DATA HISTORI (FILTER MILIK USER YANG LOGIN)
    // ==========================================
    const profileUsernameEl = document.getElementById("profileUsername");
    const profileEmailEl = document.getElementById("profileEmail");
    const profileTotalBookingEl = document.getElementById("profileTotalBooking");
    const historyListEl = document.getElementById("historyList");
    const emptyHistoryEl = document.getElementById("emptyHistory");

    if (profileUsernameEl) profileUsernameEl.textContent = savedUsername;
    if (profileEmailEl) profileEmailEl.textContent = savedEmail;

    if (!historyListEl || !emptyHistoryEl) return;

    try {
        const { data: userBookings, error } = await db
            .from("bookings")
            .select("*")
            .eq("user_id", currentUser.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        const bookingsList = userBookings || [];

        if (profileTotalBookingEl) {
            profileTotalBookingEl.textContent = `${bookingsList.length} Pemesanan`;
        }

        if (bookingsList.length === 0) {
            historyListEl.innerHTML = "";
            historyListEl.style.display = "none";
            emptyHistoryEl.style.display = "block";
            return;
        }

        emptyHistoryEl.style.display = "none";
        historyListEl.style.display = "flex";

        historyListEl.innerHTML = bookingsList
            .map((booking) => {
                const nominal = Number(booking.total_harga) || 0;
                const statusLabel = (booking.status || "MENUNGGU VERIFIKASI").toUpperCase();
                const badgeClass = getStatusBadgeClass(statusLabel);

                return `
                    <article class="history-card">
                        <div class="history-card-header">
                            <div class="booking-code-wrapper">
                                <span class="booking-code-label">KODE BOOKING</span>
                                <strong class="booking-code">${escapeHTML(booking.kode_booking || "-")}</strong>
                            </div>
                            <span class="${badgeClass}">${escapeHTML(statusLabel)}</span>
                        </div>

                        <div class="history-details-grid">
                            <div class="history-detail-item">
                                <span>NAMA PEMESAN</span>
                                <strong>${escapeHTML(booking.nama || "-")}</strong>
                            </div>
                            <div class="history-detail-item">
                                <span>NOMOR WHATSAPP</span>
                                <strong>${escapeHTML(booking.whatsapp || "-")}</strong>
                            </div>
                            <div class="history-detail-item">
                                <span>PAKET SEWA</span>
                                <strong>${escapeHTML(booking.paket || "-")}</strong>
                            </div>
                            <div class="history-detail-item">
                                <span>TANGGAL BOOKING</span>
                                <strong>${escapeHTML(formatTanggalIndonesia(booking.tanggal))}</strong>
                            </div>
                            <div class="history-detail-item">
                                <span>JAM & DURASI</span>
                                <strong>${escapeHTML(formatRentangJam(booking.jam, booking.durasi))}</strong>
                            </div>
                            <div class="history-detail-item">
                                <span>PENGIRIM TRANSFER</span>
                                <strong>${escapeHTML(booking.nama_pengirim || "-")}</strong>
                            </div>
                        </div>

                        <div class="history-card-footer">
                            <span class="history-timestamp">Dibuat pada: ${escapeHTML(formatWaktuDibuat(booking.created_at))}</span>
                            <div class="history-total">
                                <span>TOTAL BAYAR:</span>
                                <strong>Rp ${nominal.toLocaleString("id-ID")}</strong>
                            </div>
                        </div>
                    </article>
                `;
            })
            .join("");
    } catch (err) {
        console.error("Gagal memuat histori pemesanan:", err);
        historyListEl.textContent = "Gagal memuat data dari database: " + err.message;
    }
});