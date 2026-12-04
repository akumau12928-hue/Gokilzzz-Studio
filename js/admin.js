document.addEventListener("DOMContentLoaded", async () => {
    const STUDIO_HOURS = [
        "09:00", "10:00", "11:00", "12:00", "13:00",
        "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00"
    ];

    let allBookings = [];
    let currentStatusFilter = "MENUNGGU VERIFIKASI";
    let selectedBookingForModal = null;

    // Helper normalisasi format jam ke "HH:MM" (misal "11:00:00" atau "9:00" -> "09:00")
    function normalizeHour(rawJam) {
        const clean = String(rawJam || "").trim();
        if (!clean) return "";
        const parts = clean.split(":");
        const hh = parts[0].padStart(2, "0");
        const mm = (parts[1] || "00").padStart(2, "0");
        return `${hh}:${mm}`;
    }

    // ==========================================
    // 1. ROUTE GUARD: CEK ROLE ADMIN
    // ==========================================
    const { data: { session }, error: sessionErr } = await db.auth.getSession();
    const user = session?.user;
    const isAdmin = user?.app_metadata?.role === "admin";

    if (sessionErr || !user || !isAdmin) {
        alert("Akses ditolak! Halaman ini khusus untuk Administrator.");
        window.location.href = "dashboard.html";
        return;
    }

    document.getElementById("adminMainContent").style.display = "block";

    // Logout Admin
    document.getElementById("adminLogoutBtn").addEventListener("click", async () => {
        await db.auth.signOut();
        window.location.href = "login.html";
    });

    // ==========================================
    // 2. NAVIGASI TAB UTAMA
    // ==========================================
    document.querySelectorAll(".main-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            document.querySelectorAll(".main-tab").forEach((t) => t.classList.remove("active"));
            document.querySelectorAll(".admin-section").forEach((s) => s.classList.remove("active"));
            tab.classList.add("active");
            document.getElementById(tab.dataset.target).classList.add("active");

            if (tab.dataset.target === "tabSlotControl") {
                loadSlotControlGrid();
            }
        });
    });

    // ==========================================
    // 3. MUAT & RENDER DATA BOOKING + KPI
    // ==========================================
    const formatRupiah = (num) => "Rp " + Number(num || 0).toLocaleString("id-ID");
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    document.getElementById("kpiTodayDate").textContent = todayStr;

    async function loadAllBookings() {
        const { data, error } = await db
            .from("bookings")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Gagal memuat bookings:", error);
            alert("Gagal memuat data pesanan: " + error.message);
            return;
        }

        allBookings = data || [];
        updateKpiCards();
        renderBookingsTable();
    }

    function updateKpiCards() {
        const pendingCount = allBookings.filter((b) => b.status === "MENUNGGU VERIFIKASI").length;
        const todayCount = allBookings.filter((b) => b.tanggal === todayStr && b.status !== "DITOLAK").length;
        const totalRevenue = allBookings
            .filter((b) => b.status === "TERVERIFIKASI")
            .reduce((sum, b) => sum + Number(b.total_harga || 0), 0);

        document.getElementById("kpiPending").textContent = pendingCount;
        document.getElementById("kpiToday").textContent = todayCount;
        document.getElementById("kpiRevenue").textContent = formatRupiah(totalRevenue);
        document.title = pendingCount > 0
            ? `(${pendingCount}) Admin Panel - GOKILZZZ STUDIO`
            : "Admin Panel - GOKILZZZ STUDIO";
    }

    function renderBookingsTable() {
        const tbody = document.getElementById("bookingsTableBody");
        const searchQuery = document.getElementById("searchBookingInput").value.trim().toLowerCase();
        const dateFilter = document.getElementById("filterBookingDate").value;

        const filtered = allBookings.filter((b) => {
            const matchStatus = currentStatusFilter === "ALL" || b.status === currentStatusFilter;
            const matchDate = !dateFilter || b.tanggal === dateFilter;
            const matchSearch = !searchQuery ||
                (b.kode_booking || "").toLowerCase().includes(searchQuery) ||
                (b.nama || "").toLowerCase().includes(searchQuery) ||
                (b.username || "").toLowerCase().includes(searchQuery) ||
                (b.whatsapp || "").toLowerCase().includes(searchQuery);
            return matchStatus && matchDate && matchSearch;
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="table-empty">Tidak ada data pesanan yang cocok.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map((b) => {
            let badgeClass = "status-pending";
            if (b.status === "TERVERIFIKASI") badgeClass = "status-verified";
            if (b.status === "DITOLAK") badgeClass = "status-rejected";

            return `
                <tr>
                    <td>
                        <strong>${b.kode_booking}</strong>
                        <span class="sub-text">${new Date(b.created_at).toLocaleString("id-ID")}</span>
                    </td>
                    <td>
                        <strong>${b.nama}</strong> (@${b.username || "-"})
                        <span class="sub-text">WA: ${b.whatsapp}</span>
                    </td>
                    <td>
                        <strong>${b.paket}</strong>
                        <span class="sub-text">${b.tanggal} | ${b.jam} (${b.durasi})</span>
                    </td>
                    <td>
                        <strong>${formatRupiah(b.total_harga)}</strong>
                        <span class="sub-text">Pengirim: ${b.nama_pengirim || "-"}</span>
                    </td>
                    <td><span class="status-pill ${badgeClass}">${b.status}</span></td>
                    <td>
                        <div class="action-group">
                            <button type="button" class="btn-table btn-inspect" data-id="${b.id}">CEK BUKTI</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");

        document.querySelectorAll(".btn-inspect").forEach((btn) => {
            btn.addEventListener("click", () => {
                const booking = allBookings.find((item) => String(item.id) === btn.dataset.id);
                if (booking) openProofModal(booking);
            });
        });
    }

    // Filter listeners
    document.querySelectorAll(".filter-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
            document.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
            chip.classList.add("active");
            currentStatusFilter = chip.dataset.status;
            renderBookingsTable();
        });
    });

    document.getElementById("searchBookingInput").addEventListener("input", renderBookingsTable);
    document.getElementById("filterBookingDate").addEventListener("change", renderBookingsTable);
    document.getElementById("resetFilterBtn").addEventListener("click", () => {
        document.getElementById("searchBookingInput").value = "";
        document.getElementById("filterBookingDate").value = "";
        renderBookingsTable();
    });

    // ==========================================
    // 4. MODAL VERIFIKASI BUKTI PEMBAYARAN
    // ==========================================
    const proofModal = document.getElementById("proofModal");

    function openProofModal(b) {
        selectedBookingForModal = b;
        document.getElementById("modalBookingCode").textContent = b.kode_booking;
        document.getElementById("modalCustomer").textContent = `${b.nama} (@${b.username || "-"})`;
        document.getElementById("modalWa").textContent = b.whatsapp;
        document.getElementById("modalPackage").textContent = b.paket;
        document.getElementById("modalSchedule").textContent = `${b.tanggal} • ${b.jam} (${b.durasi})`;
        document.getElementById("modalSender").textContent = b.nama_pengirim || "-";
        document.getElementById("modalTotal").textContent = formatRupiah(b.total_harga);

        const imgEl = document.getElementById("modalProofImg");
        const linkEl = document.getElementById("modalProofLink");
        imgEl.src = b.bukti_url || "";
        linkEl.href = b.bukti_url || "#";

        proofModal.style.display = "flex";
    }

    document.getElementById("closeProofModal").addEventListener("click", () => {
        proofModal.style.display = "none";
    });

    async function updateBookingStatus(newStatus) {
        if (!selectedBookingForModal) return;
        const confirmMsg = newStatus === "TERVERIFIKASI"
            ? `Verifikasi dan terima pesanan ${selectedBookingForModal.kode_booking}?`
            : `Tolak pesanan ${selectedBookingForModal.kode_booking}? (Jam akan otomatis terbuka kembali untuk user lain)`;

        if (!confirm(confirmMsg)) return;

        const { error } = await db
            .from("bookings")
            .update({ status: newStatus })
            .eq("id", selectedBookingForModal.id);

        if (error) {
            alert("Gagal memperbarui status: " + error.message);
            return;
        }

        proofModal.style.display = "none";
        await loadAllBookings();
    }

    document.getElementById("modalApproveBtn").addEventListener("click", () => updateBookingStatus("TERVERIFIKASI"));
    document.getElementById("modalRejectBtn").addEventListener("click", () => updateBookingStatus("DITOLAK"));

    // ==========================================
    // 5. KONTROL ENABLE / DISABLE WAKTU PER PAKET
    // ==========================================
    const slotDateInput = document.getElementById("slotDateInput");
    const slotPackageSelect = document.getElementById("slotPackageSelect");
    slotDateInput.value = todayStr;

    async function loadPackagesDropdown() {
        const { data, error } = await db
            .from("studio_packages")
            .select("nama_paket, harga_per_jam")
            .order("harga_per_jam", { ascending: true });

        if (!error && data && data.length > 0) {
            slotPackageSelect.innerHTML = data
                .map((p) => `<option value="${p.nama_paket}">${p.nama_paket}</option>`)
                .join("");
        } else {
            slotPackageSelect.innerHTML = `
                <option value="Studio Standar">Studio Standar</option>
                <option value="Studio Medium">Studio Medium</option>
                <option value="Studio Profesional">Studio Profesional</option>
            `;
        }
    }

    async function loadSlotControlGrid() {
        const tanggal = slotDateInput.value;
        const paket = slotPackageSelect.value;
        const gridEl = document.getElementById("adminSlotsGrid");

        if (!tanggal || !paket) return;
        gridEl.innerHTML = `<p class="table-empty">Memuat ketersediaan jadwal...</p>`;

        // Ambil booking aktif pada tanggal & paket tersebut
        const { data: dayBookings, error: bookingErr } = await db
            .from("bookings")
            .select("kode_booking, nama, jam, durasi, status")
            .eq("tanggal", tanggal)
            .eq("paket", paket)
            .neq("status", "DITOLAK");

        if (bookingErr) {
            console.error("Gagal membaca bookings:", bookingErr);
        }

        // Ambil pengaturan override admin pada tanggal & paket tersebut
        const { data: overrides, error: overrideErr } = await db
            .from("slot_overrides")
            .select("*")
            .eq("tanggal", tanggal)
            .eq("paket", paket);

        if (overrideErr) {
            console.error("Gagal membaca slot_overrides:", overrideErr);
            alert("Gagal membaca pengaturan jadwal: " + overrideErr.message);
        }

        gridEl.innerHTML = STUDIO_HOURS.map((hourStr) => {
            const hourInt = parseInt(hourStr.split(":")[0], 10);

            // Cek apakah ter-booking pada jam ini
            const activeBooking = (dayBookings || []).find((b) => {
                const start = parseInt(String(b.jam || "").split(":")[0], 10);
                const dur = parseInt(String(b.durasi || "1").replace(/\D/g, ""), 10) || 1;
                return hourInt >= start && hourInt < start + dur;
            });

            // Cek apakah ada override admin (normalisasi format HH:MM)
            const override = (overrides || []).find(
                (o) => normalizeHour(o.jam) === hourStr
            );
            const overrideStatus = String(override?.override_status || "").trim().toUpperCase();

            let cardState = "";
            let badgeClass = "badge-available";
            let badgeText = "TERSEDIA";
            let detailText = "Dapat dipesan normal";

            if (overrideStatus === "DISABLED") {
                cardState = "state-disabled";
                badgeClass = "badge-disabled";
                badgeText = "DISABLED (ADMIN)";
                detailText = "Ditutup manual oleh admin";
            } else if (overrideStatus === "ENABLED") {
                cardState = "state-enabled";
                badgeClass = "badge-enabled";
                badgeText = "ENABLED (ADMIN)";
                detailText = activeBooking
                    ? `Dibuka paksa (ex: ${activeBooking.nama})`
                    : "Dibuka paksa oleh admin";
            } else if (activeBooking) {
                cardState = "state-booked";
                badgeClass = "badge-booked";
                badgeText = "TER-BOOKING";
                detailText = `${activeBooking.nama} (${activeBooking.kode_booking})`;
            }

            return `
                <div class="slot-card ${cardState}">
                    <div>
                        <div class="slot-time-row">
                            <span class="slot-hour">${hourStr}</span>
                            <span class="slot-badge ${badgeClass}">${badgeText}</span>
                        </div>
                        <div class="slot-detail-info">${detailText}</div>
                    </div>
                    <div class="slot-card-actions">
                        <button type="button" class="btn-slot enable-btn" data-hour="${hourStr}" data-action="ENABLED">ENABLE</button>
                        <button type="button" class="btn-slot disable-btn" data-hour="${hourStr}" data-action="DISABLED">DISABLE</button>
                        ${override ? `<button type="button" class="btn-slot normal-btn" data-hour="${hourStr}" data-action="NORMAL">RESET</button>` : ""}
                    </div>
                </div>
            `;
        }).join("");

        gridEl.querySelectorAll(".btn-slot").forEach((btn) => {
            btn.addEventListener("click", async () => {
                const jam = btn.dataset.hour;
                const status = btn.dataset.action;
                btn.disabled = true;

                const { error } = await db.rpc("admin_set_slot_override", {
                    p_tanggal: tanggal,
                    p_paket: paket,
                    p_jam: jam,
                    p_status: status,
                    p_catatan: null
                });

                if (error) {
                    alert("Gagal mengubah status jam: " + error.message);
                    btn.disabled = false;
                    return;
                }

                await loadSlotControlGrid();
            });
        });
    }

    slotDateInput.addEventListener("change", loadSlotControlGrid);
    slotPackageSelect.addEventListener("change", loadSlotControlGrid);

    // Inisialisasi awal
    await loadPackagesDropdown();
    await loadAllBookings();
});