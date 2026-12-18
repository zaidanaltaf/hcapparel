import React from "react";
import { Link } from "react-router-dom";

export const Footer: React.FC = () => {
  return (
    <footer>
      <div className="wrap">
        <div className="foot-grid">
          <div>
            <h4>HC Apparel</h4>
            <p>
              Produksi &amp; penjualan pakaian custom. Platform ini dikembangkan sebagai bagian dari
              penelitian skripsi Rancang Bangun Platform E-Commerce Custom Gambar Pada Pakaian
              Berbasis Web — Program Studi Teknik Informatika, UNIKOM.
            </p>
          </div>
          <div>
            <h4>Navigasi</h4>
            <ul>
              <li>
                <a href="/#katalog">Katalog Produk</a>
              </li>
              <li>
                <a href="/#studio">Ruang Kustomisasi</a>
              </li>
              <li>
                <a href="/#cara-kerja">Cara Kerja</a>
              </li>
              <li>
                <Link to="/pesanan">Riwayat &amp; Lacak Pesanan</Link>
              </li>
              <li>
                <Link to="/admin">Panel Admin</Link>
              </li>
            </ul>
          </div>
          <div>
            <h4>Pembayaran &amp; Produksi</h4>
            <ul>
              <li>Transfer Bank (Upload Bukti Bayar)</li>
              <li>Payment Gateway (QRIS &amp; Virtual Account)</li>
              <li>Sablon DTF High-Res · Depan &amp; Belakang</li>
            </ul>
          </div>
        </div>
        <div className="foot-bottom">
          <span>© 2026 HC APPAREL — FULL-STACK CUSTOM APPAREL PLATFORM</span>
          <span>DIRANCANG DENGAN EXTREME PROGRAMMING · REACT TS + EXPRESS</span>
        </div>
      </div>
    </footer>
  );
};
