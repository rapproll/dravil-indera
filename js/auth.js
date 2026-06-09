// Auth System
const AUTH_KEY = 'dravil_session';

const auth = {
  async loginOwner(otp) {
    const valid = window.fonnte.verifyOTP(window.fonnte.OWNER_NUMBER, otp);
    if (!valid) return { error: 'OTP tidak sah atau tamat tempoh.' };
    const session = { role: 'owner', phone: window.fonnte.OWNER_NUMBER, time: Date.now() };
    localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    return { data: session };
  },

  async loginAdmin(email, password) {
    // Check admin list in Supabase
    const { data, error } = await db
      .from('admins')
      .select('*')
      .eq('email', email)
      .single();
    if (error || !data) return { error: 'Email tidak dijumpai.' };

    // Verify hashed password
    const hash = await hashPassword(password);
    if (data.password_hash !== hash) return { error: 'Password salah.' };

    const session = { role: 'admin', email, time: Date.now() };
    localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    return { data: session };
  },

  logout() {
    localStorage.removeItem(AUTH_KEY);
    window.location.reload();
  },

  getSession() {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    // Session expires after 24 hours
    if (Date.now() - s.time > 86400000) { localStorage.removeItem(AUTH_KEY); return null; }
    return s;
  },

  isOwner() { const s = this.getSession(); return s?.role === 'owner'; },
  isAdmin() { const s = this.getSession(); return s?.role === 'admin' || s?.role === 'owner'; },
};

async function hashPassword(password) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,'0')).join('');
}

window.auth = auth;
window.hashPassword = hashPassword;
