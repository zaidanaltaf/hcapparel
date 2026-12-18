import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export const AuthPage: React.FC = () => {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [defaultAddress, setDefaultAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirectTarget = params.get("redirect") || "/";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (tab === "login") {
        const user = await login(email, password);
        showToast(`Selamat datang kembali, ${user.name}!`);
        if (user.role === "ADMIN" && redirectTarget === "/") {
          navigate("/admin");
        } else {
          navigate(redirectTarget);
        }
      } else {
        const user = await register({ name, email, phone, password, defaultAddress });
        showToast(`Akun ${user.name} berhasil dibuat!`);
        navigate(redirectTarget);
      }
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoCustomer = () => {
    setTab("login");
    setEmail("pelanggan@hcapparel.id");
    setPassword("user123");
  };

  const fillDemoAdmin = () => {
    setTab("login");
    setEmail("admin@hcapparel.id");
    setPassword("admin123");
  };

  return (
    <div className="page-shell">
      <div className="wrap">
        <div className="auth-wrap">
          <div className="box-card" style={{ boxShadow: "6px 6px 0 var(--ink)" }}>
            <div className="seg" style={{ marginBottom: 20 }}>
              <button
                type="button"
                className={tab === "login" ? "active" : ""}
                onClick={() => setTab("login")}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                className={tab === "register" ? "active" : ""}
                onClick={() => setTab("register")}
              >
                Daftar Baru
              </button>
            </div>

            <h2 style={{ fontSize: 28, marginBottom: 6 }}>
              {tab === "login" ? "Masuk ke HC Apparel" : "Buat Akun Pelanggan"}
            </h2>
            <p className="empty-note" style={{ fontStyle: "normal", marginBottom: 18 }}>
              {tab === "login"
                ? "Masuk untuk melanjutkan checkout, menyimpan draft desain, dan melacak produksi."
                : "Daftar gratis untuk mulai memesan pakaian custom."}
            </p>

            <form onSubmit={handleSubmit}>
              {tab === "register" && (
                <>
                  <div className="field">
                    <label htmlFor="regName">Nama Lengkap</label>
                    <input
                      id="regName"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nama lengkap kamu"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="regPhone">No. HP / WhatsApp</label>
                    <input
                      id="regPhone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                    />
                  </div>
                </>
              )}

              <div className="field">
                <label htmlFor="authEmail">Email</label>
                <input
                  id="authEmail"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                />
              </div>

              <div className="field">
                <label htmlFor="authPass">Password</label>
                <input
                  id="authPass"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                />
              </div>

              {tab === "register" && (
                <div className="field">
                  <label htmlFor="regAddr">Alamat Pengiriman (Opsional)</label>
                  <textarea
                    id="regAddr"
                    rows={2}
                    value={defaultAddress}
                    onChange={(e) => setDefaultAddress(e.target.value)}
                    placeholder="Jalan, Kecamatan, Kota, Kode Pos"
                  />
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary wide"
                disabled={submitting}
                style={{ marginTop: 8 }}
              >
                {submitting
                  ? "Memproses..."
                  : tab === "login"
                  ? "Masuk Sekarang"
                  : "Daftar & Lanjutkan"}
              </button>
            </form>

            <div
              style={{
                marginTop: 20,
                paddingTop: 14,
                borderTop: "1.5px dashed var(--line-strong)",
              }}
            >
              <div className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)", marginBottom: 8 }}>
                AKUN DEMO UNTUK PENGUJIAN:
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="btn small btn-ghost" onClick={fillDemoCustomer}>
                  Isi Pelanggan Demo
                </button>
                <button type="button" className="btn small btn-ghost" onClick={fillDemoAdmin}>
                  Isi Admin Demo
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
