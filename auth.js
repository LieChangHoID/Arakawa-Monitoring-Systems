/* =====================================================
   AUTH SEDERHANA (FRONT-END ONLY)
   Dipasang di <head> setiap halaman dasbor.
   CATATAN: ini hanya "gerbang" tampilan. Untuk keamanan
   sebenarnya, verifikasi login harus dilakukan di server.
===================================================== */
const AUTH_KEY = "arakawa_session";
const SESSION_HOURS = 8;

// Daftar akun (ganti sesuai kebutuhan)
const USERS = [
  { username: "admin",    password: "admin123",    name: "Administrator", role: "Admin" },
  { username: "operator", password: "operator123", name: "Operator",      role: "Operator" }
];

function getSession() {
  try {
    const raw = sessionStorage.getItem(AUTH_KEY) || localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (Date.now() > s.expires) { logout(false); return null; }
    return s;
  } catch (e) { return null; }
}

function login(username, password, remember) {
  const u = USERS.find(x => x.username === username.trim().toLowerCase() && x.password === password);
  if (!u) return false;
  const session = { username: u.username, name: u.name, role: u.role,
                    expires: Date.now() + SESSION_HOURS * 3600e3 };
  (remember ? localStorage : sessionStorage).setItem(AUTH_KEY, JSON.stringify(session));
  return true;
}

function logout(redirect = true) {
  sessionStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(AUTH_KEY);
  if (redirect) location.replace("login.html");
}

// ---------- PROTEKSI HALAMAN ----------
const isLoginPage = location.pathname.endsWith("login.html");
if (!isLoginPage && !getSession()) location.replace("login.html");

// Tambahkan info user + tombol logout ke sidebar
if (!isLoginPage) {
  document.addEventListener("DOMContentLoaded", () => {
    const s = getSession(), footer = document.querySelector(".sidebar-footer");
    if (!s || !footer) return;
    const box = document.createElement("div");
    box.className = "user-box";
    box.innerHTML = `<div><strong>${s.name}</strong><small>${s.role}</small></div>
                     <button class="btn small" id="logoutBtn" title="Logout">⏻ Logout</button>`;
    footer.before(box);
    document.getElementById("logoutBtn").addEventListener("click", () => logout());
  });
}
