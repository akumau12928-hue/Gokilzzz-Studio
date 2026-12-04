// ==========================================
// HELPER KEAMANAN (ANTI XSS)
// ==========================================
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
    // 1. CEK SESI AUTH DARI SUPABASE & REDIRECT ADMIN
    // ==========================================
    const { data: { session } } = await db.auth.getSession();
    const currentUser = session ? session.user : null;
    const isLoggedIn = Boolean(currentUser);
    const isAdmin = currentUser?.app_metadata?.role === "admin";
    const savedUsername = currentUser?.user_metadata?.username || currentUser?.email?.split("@")[0] || "User";

    const currentPage = window.location.pathname.split("/").pop().toLowerCase();
    const isDashboardPage = currentPage === "dashboard.html" || currentPage === "index.html" || currentPage === "";
    const isPreviewMode = new URLSearchParams(window.location.search).get("preview") === "1";

    if (isDashboardPage && isAdmin && !isPreviewMode) {
        window.location.replace("admin.html");
        return;
    }

    let navAuthArea = document.getElementById("navAuthArea");

    if (!navAuthArea && isLoggedIn) {
        const navbarAuthBtn = document.querySelector(".navbar .btn-auth, .navbar .btn-outline");
        if (navbarAuthBtn) {
            const wrapper = document.createElement("div");
            wrapper.id = "navAuthArea";
            navbarAuthBtn.parentNode.replaceChild(wrapper, navbarAuthBtn);
            navAuthArea = wrapper;
        }
    }

    if (navAuthArea && isLoggedIn) {
        const dropdownMenus = isAdmin
            ? `<a href="admin.html" class="dropdown-link">ADMIN PANEL</a>`
            : `<a href="history.html" class="dropdown-link">HISTORY</a>`;

        navAuthArea.innerHTML = `
            <div class="user-menu">
                <button type="button" class="user-icon-btn" id="userIconBtn" title="Profil Akun">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                        <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                </button>
                <div class="user-dropdown" id="userDropdown">
                    <span class="user-name-label">Halo, ${escapeHTML(savedUsername)}</span>
                    ${dropdownMenus}
                    <button type="button" class="btn-logout" id="logoutBtn">KELUAR</button>
                </div>
            </div>
        `;

        const userIconBtn = document.getElementById("userIconBtn");
        const userDropdown = document.getElementById("userDropdown");

        userIconBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            userDropdown.classList.toggle("show");
        });

        document.addEventListener("click", () => {
            userDropdown.classList.remove("show");
        });

        const logoutBtn = document.getElementById("logoutBtn");
        logoutBtn.addEventListener("click", async () => {
            await db.auth.signOut();
            localStorage.removeItem("gokilzzz_booking");
            alert("Anda telah keluar.");
            window.location.href = "dashboard.html";
        });
    }

    // ==========================================
    // 2. HANDLING REGISTER FORM -> SUPABASE AUTH
    // ==========================================
    const registerForm = document.getElementById("registerForm");
    if (registerForm) {
        registerForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const username = document.getElementById("regUsername").value.trim();
            const email = document.getElementById("regEmail").value.trim().toLowerCase();
            const password = document.getElementById("regPassword").value;
            const confirmPassword = document.getElementById("regConfirmPassword").value;
            const submitBtn = registerForm.querySelector(".btn-submit");

            if (password.length < 6) {
                alert("Password minimal 6 karakter!");
                return;
            }

            if (password !== confirmPassword) {
                alert("Password dan Ulangi Password tidak cocok!");
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = "MENDAFTARKAN...";
            }

            try {
                const { error } = await db.auth.signUp({
                    email: email,
                    password: password,
                    options: {
                        data: { username: username }
                    }
                });

                if (error) throw error;

                alert("Pendaftaran Berhasil! Silakan login menggunakan akun Anda.");
                window.location.href = "login.html";
            } catch (err) {
                console.error("Error register:", err);
                alert("Gagal mendaftar: " + err.message);
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "DAFTAR";
                }
            }
        });
    }

    // ==========================================
    // 3. HANDLING LOGIN FORM -> SUPABASE AUTH
    // ==========================================
    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const loginInput = document.getElementById("loginInput").value.trim().toLowerCase();
            const passwordInput = document.getElementById("passwordInput").value;
            const submitBtn = loginForm.querySelector(".btn-submit");

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = "MEMPROSES...";
            }

            try {
                const { data, error } = await db.auth.signInWithPassword({
                    email: loginInput,
                    password: passwordInput
                });

                if (error) throw error;

                const displayName = data.user?.user_metadata?.username || data.user.email;
                const loggedInIsAdmin = data.user?.app_metadata?.role === "admin";

                alert(`Login Berhasil! Selamat datang, ${displayName}.`);
                window.location.href = loggedInIsAdmin ? "admin.html" : "dashboard.html";
            } catch (err) {
                console.error("Error login:", err);
                alert("Email atau Password salah! Pastikan Anda memasukkan email yang terdaftar.");
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "MASUK";
                }
            }
        });
    }

    // ==========================================
    // 4. LUPA PASSWORD -> SUPABASE AUTH RECOVERY LINK
    // ==========================================
    const emailStepForm = document.getElementById("emailStepForm");
    const resetEmailInput = document.getElementById("resetEmail");
    const sendOtpBtn = document.getElementById("sendOtpBtn");

    if (emailStepForm) {
        emailStepForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const emailInput = resetEmailInput.value.trim().toLowerCase();
            if (!emailInput) return;

            sendOtpBtn.disabled = true;
            sendOtpBtn.textContent = "MENGIRIM TAUTAN...";

            try {
                const resetPageUrl = new URL("reset password.html", window.location.href).href;
                const { error } = await db.auth.resetPasswordForEmail(emailInput, {
                    redirectTo: resetPageUrl
                });

                if (error) throw error;

                alert(`Tautan reset password telah dikirim ke ${emailInput}! Silakan periksa kotak masuk atau folder Spam email Anda.`);
                resetEmailInput.value = "";
            } catch (err) {
                console.error("Gagal kirim tautan reset:", err);
                alert("Gagal mengirim email reset password: " + err.message);
            } finally {
                sendOtpBtn.disabled = false;
                sendOtpBtn.textContent = "KIRIM TAUTAN RESET";
            }
        });
    }

    // ==========================================
    // 5. SIMPAN PASSWORD BARU -> SUPABASE AUTH
    // ==========================================
    const resetForm = document.getElementById("resetPasswordForm");
    if (resetForm) {
        resetForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const newPass = document.getElementById("newPass").value;
            const confirmPass = document.getElementById("confirmPass").value;
            const submitBtn = resetForm.querySelector(".btn-submit");

            if (newPass.length < 6) {
                alert("Password baru minimal 6 karakter!");
                return;
            }

            if (newPass !== confirmPass) {
                alert("Password baru dan Ulangi Password tidak cocok!");
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = "MENYIMPAN...";
            }

            try {
                const { error } = await db.auth.updateUser({
                    password: newPass
                });

                if (error) throw error;

                alert("Password berhasil diperbarui! Silakan login dengan password baru Anda.");
                await db.auth.signOut();
                window.location.href = "login.html";
            } catch (err) {
                console.error("Error update password:", err);
                alert("Sesi reset tidak valid atau telah kedaluwarsa: " + err.message);
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "SIMPAN PASSWORD";
                }
            }
        });
    }

    // ==========================================
    // 6. TOGGLE LIHAT/SEMBUNYIKAN PASSWORD (IKON MATA)
    // ==========================================
    const toggleButtons = document.querySelectorAll(".toggle-password");
    toggleButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const targetId = btn.getAttribute("data-target");
            const passwordInput = document.getElementById(targetId);

            if (passwordInput.type === "password") {
                passwordInput.type = "text";
                btn.innerHTML = `
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                        <line x1="1" y1="1" x2="23" y2="23"></line>
                    </svg>
                `;
            } else {
                passwordInput.type = "password";
                btn.innerHTML = `
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                `;
            }
        });
    });

    // ==========================================
    // 7. HANDLING HALAMAN BOOKING (CEK JADWAL VIA RPC AMAN)
    // ==========================================
    const bookingForm = document.getElementById("bookingForm");
    if (bookingForm) {
        const namaInput = document.getElementById("nama");
        const tanggalInput = document.getElementById("tanggal");
        const paketSelect = document.getElementById("paket");
        const durasiSelect = document.getElementById("durasi");
        const timeButtons = document.querySelectorAll(".time-btn");
        const jamDipilihInput = document.getElementById("jamDipilih");
        const estimasiHargaText = document.getElementById("estimasiHargaText");
        const submitBtn = bookingForm.querySelector(".btn-submit");

        let bookedHoursCache = new Set();

        async function fetchBookedHours(selectedDate, selectedPaket) {
            bookedHoursCache = new Set();
            if (!selectedDate || !selectedPaket) return;

            try {
                const { data, error } = await db.rpc("get_booked_slots", {
                    p_tanggal: selectedDate,
                    p_paket: selectedPaket
                });

                if (error) throw error;

                (data || []).forEach((b) => {
                    const startHour = parseInt((b.jam || "").split(":")[0]);
                    const durasiJam = parseInt(b.durasi) || 1;
                    if (!isNaN(startHour)) {
                        for (let i = 0; i < durasiJam; i++) {
                            bookedHoursCache.add(startHour + i);
                        }
                    }
                });
            } catch (err) {
                console.error("Gagal memuat slot jadwal:", err);
            }
        }

        if (isLoggedIn && namaInput && !namaInput.value) {
            namaInput.value = savedUsername;
        }

        if (tanggalInput) {
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, "0");
            const day = String(now.getDate()).padStart(2, "0");
            const today = `${year}-${month}-${day}`;

            tanggalInput.setAttribute("min", today);
            if (!tanggalInput.value) {
                tanggalInput.value = today;
            }
        }

        const urlParams = new URLSearchParams(window.location.search);
        const paketFromUrl = urlParams.get("paket");
        if (paketFromUrl && paketSelect) {
            paketSelect.value = paketFromUrl;
        }

        function updateAvailableTimeSlots() {
            const selectedOption = paketSelect ? paketSelect.options[paketSelect.selectedIndex] : null;
            const minJam = parseInt(selectedOption?.getAttribute("data-min-jam")) || 1;

            timeButtons.forEach((btn) => {
                const timeStr = btn.getAttribute("data-time") || "";
                const btnHour = parseInt(timeStr.split(":")[0]);

                let isSlotBentrok = false;
                if (!isNaN(btnHour)) {
                    for (let i = 0; i < minJam; i++) {
                        if (bookedHoursCache.has(btnHour + i)) {
                            isSlotBentrok = true;
                            break;
                        }
                    }
                }

                if (isSlotBentrok) {
                    btn.classList.add("disabled");
                    btn.disabled = true;

                    if (btn.classList.contains("selected")) {
                        btn.classList.remove("selected");
                        if (jamDipilihInput) jamDipilihInput.value = "";
                    }
                } else {
                    btn.classList.remove("disabled");
                    btn.disabled = !isLoggedIn;
                }
            });
        }

        function hitungTotalHarga() {
            if (!paketSelect || !durasiSelect || !estimasiHargaText) return 0;

            const selectedOption = paketSelect.options[paketSelect.selectedIndex];
            const hargaPerJam = parseInt(selectedOption?.getAttribute("data-harga")) || 0;
            const minJam = parseInt(selectedOption?.getAttribute("data-min-jam")) || 1;

            const selectedTime = jamDipilihInput ? jamDipilihInput.value : "";
            const startHour = selectedTime ? parseInt(selectedTime.split(":")[0]) : NaN;

            Array.from(durasiSelect.options).forEach((opt) => {
                const durasiOpt = parseInt(opt.value);
                let isBentrok = false;

                if (!isNaN(startHour)) {
                    for (let i = 0; i < durasiOpt; i++) {
                        if (bookedHoursCache.has(startHour + i)) {
                            isBentrok = true;
                            break;
                        }
                    }
                }

                opt.disabled = durasiOpt < minJam || isBentrok;
            });

            const currentOpt = durasiSelect.options[durasiSelect.selectedIndex];
            if (currentOpt && currentOpt.disabled) {
                const firstValidOpt = Array.from(durasiSelect.options).find((opt) => !opt.disabled);

                if (firstValidOpt) {
                    durasiSelect.value = firstValidOpt.value;
                } else if (!isNaN(startHour)) {
                    timeButtons.forEach((b) => b.classList.remove("selected"));
                    if (jamDipilihInput) jamDipilihInput.value = "";

                    Array.from(durasiSelect.options).forEach((opt) => {
                        opt.disabled = parseInt(opt.value) < minJam;
                    });
                    durasiSelect.value = minJam.toString();
                }
            }

            const durasi = parseInt(durasiSelect.value) || 1;
            const totalHarga = hargaPerJam * durasi;

            estimasiHargaText.textContent = "Rp " + totalHarga.toLocaleString("id-ID");
            return totalHarga;
        }

        async function refreshScheduleAndPrice() {
            const selectedDate = tanggalInput ? tanggalInput.value : "";
            const selectedPaket = paketSelect ? paketSelect.value : "";
            await fetchBookedHours(selectedDate, selectedPaket);
            updateAvailableTimeSlots();
            hitungTotalHarga();
        }

        timeButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
                if (!isLoggedIn || btn.classList.contains("disabled")) return;

                if (!paketSelect || !paketSelect.value) {
                    alert("Silakan pilih Paket Sewa terlebih dahulu sebelum memilih jam!");
                    return;
                }

                timeButtons.forEach((b) => b.classList.remove("selected"));
                btn.classList.add("selected");

                if (jamDipilihInput) {
                    jamDipilihInput.value = btn.getAttribute("data-time");
                }

                hitungTotalHarga();
            });
        });

        if (tanggalInput) {
            tanggalInput.addEventListener("change", refreshScheduleAndPrice);
        }

        if (paketSelect && durasiSelect) {
            paketSelect.addEventListener("change", refreshScheduleAndPrice);
            durasiSelect.addEventListener("change", hitungTotalHarga);
        }

        await refreshScheduleAndPrice();

        if (!isLoggedIn) {
            const formElements = bookingForm.querySelectorAll("input, select, textarea, button");
            formElements.forEach((el) => {
                el.disabled = true;
            });

            if (submitBtn) {
                submitBtn.textContent = "LOGIN TERLEBIH DAHULU UNTUK BOOKING";
            }
        }

        bookingForm.addEventListener("submit", (e) => {
            e.preventDefault();

            if (!isLoggedIn) {
                alert("Silakan login terlebih dahulu untuk melakukan pemesanan.");
                window.location.href = "login.html";
                return;
            }

            if (!jamDipilihInput || !jamDipilihInput.value) {
                alert("Silakan pilih jam mulai booking terlebih dahulu!");
                return;
            }

            const durasiJam = parseInt(durasiSelect.value) || 1;
            const totalHarga = hitungTotalHarga();

            const bookingData = {
                nama: namaInput.value.trim(),
                whatsapp: document.getElementById("whatsapp").value.trim(),
                tanggal: tanggalInput.value,
                paket: paketSelect.value,
                durasiJam: durasiJam,
                durasi: durasiJam + " Jam",
                jam: jamDipilihInput.value,
                catatan: document.getElementById("catatan").value.trim() || "-",
                totalHarga: totalHarga
            };

            localStorage.setItem("gokilzzz_booking", JSON.stringify(bookingData));
            window.location.href = "payment.html";
        });
    }
});
