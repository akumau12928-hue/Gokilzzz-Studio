// ==========================================
// KONFIGURASI KONEKSI SUPABASE
// ==========================================
const SUPABASE_URL = "https://hpywasdwnskuwvfswkwx.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_83SBV7VZf9eAUWqC2iEs8A_M5JWjJ_T";

// Inisialisasi client Supabase (menggunakan nama variabel db agar tidak bentrok dengan window.supabase)
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);