import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, ShoppingBag, ShieldCheck, User as UserIcon, X, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const { showToast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleAnchorOrRoute = (hash: string) => {
    setMobileOpen(false);
    if (location.pathname !== "/") {
      navigate(`/${hash}`);
      return;
    }
    const id = hash.replace("#", "");
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    showToast("Kamu telah keluar dari akun.");
    if (location.pathname.startsWith("/admin") || location.pathname === "/checkout") {
      navigate("/");
    }
  };

  return (
    <header className="site">
      <div className="navrow">
        <Link className="brand" to="/" onClick={() => setMobileOpen(false)}>
          <div className="mark">HC</div>
          <div>
            <span className="name">HC APPAREL</span>
            <span className="tag">STUDIO DESAIN PAKAIAN CUSTOM</span>
          </div>
        </Link>

        <nav className="links" aria-label="Navigasi utama">
          <a
            href="#katalog"
            onClick={(e) => {
              e.preventDefault();
              handleAnchorOrRoute("#katalog");
            }}
          >
            Katalog
          </a>
          <a
            href="#studio"
            onClick={(e) => {
              e.preventDefault();
              handleAnchorOrRoute("#studio");
            }}
          >
            Kustomisasi
          </a>
          <a
            href="#cara-kerja"
            onClick={(e) => {
              e.preventDefault();
              handleAnchorOrRoute("#cara-kerja");
            }}
          >
            Cara Kerja
          </a>
          <Link to="/pesanan" className={location.pathname === "/pesanan" ? "active" : ""}>
            Riwayat &amp; Lacak
          </Link>
          <Link to="/admin" className={location.pathname.startsWith("/admin") ? "active" : ""}>
            Admin
          </Link>
        </nav>

        <div className="navactions">
          {user ? (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Link
                to={user.role === "ADMIN" ? "/admin" : "/pesanan"}
                className="nav-user-btn"
                title={user.email}
              >
                {user.role === "ADMIN" ? <ShieldCheck size={14} /> : <UserIcon size={14} />}
                <span style={{ maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {user.name.split(" ")[0]}
                </span>
              </Link>
              <button
                type="button"
                className="icon-btn"
                onClick={handleLogout}
                title="Keluar"
                aria-label="Keluar dari akun"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <Link to="/login" className="nav-user-btn">
              <UserIcon size={14} />
              <span>Masuk</span>
            </Link>
          )}

          <button
            className="icon-btn"
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Buka keranjang belanja"
          >
            <ShoppingBag size={17} />
            <span className="badge">{totalCount}</span>
          </button>

          <button
            className="icon-btn mobile-menu-btn"
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu navigasi"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-nav-drawer">
          <button type="button" onClick={() => handleAnchorOrRoute("#katalog")}>
            Katalog Produk
          </button>
          <button type="button" onClick={() => handleAnchorOrRoute("#studio")}>
            Ruang Kustomisasi
          </button>
          <button type="button" onClick={() => handleAnchorOrRoute("#cara-kerja")}>
            Cara Kerja
          </button>
          <Link to="/pesanan" onClick={() => setMobileOpen(false)}>
            Riwayat &amp; Lacak Pesanan
          </Link>
          <Link to="/admin" onClick={() => setMobileOpen(false)}>
            Panel Admin HC Apparel
          </Link>
          {!user && (
            <Link to="/login" onClick={() => setMobileOpen(false)}>
              Masuk / Daftar Akun
            </Link>
          )}
        </div>
      )}
    </header>
  );
};
