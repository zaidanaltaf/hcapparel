# HC Apparel — Full-Stack Studio Desain Pakaian Custom

Platform e-commerce kustomisasi pakaian berbasis web (React + TypeScript + Express + Prisma + SQLite) untuk penelitian skripsi **Rancang Bangun Platform E-Commerce Custom Gambar Pada Pakaian Berbasis Web** — Program Studi Teknik Informatika, UNIKOM.

## Struktur Proyek

- `frontend/` — React 19 + Vite + TypeScript + HTML5 Canvas 2D Customizer
- `backend/` — Node.js + Express + TypeScript + Prisma ORM + SQLite (`prisma/dev.db`)

## Fitur Utama

1. **Katalog & Live Preview**: Kaos Reguler, Kaos Oversize, Hoodie Pullover, dan Hoodie Boxy Oversize.
2. **Studio Kustomisasi 2 Sisi (Depan & Belakang)**:
   - Tambah teks (pilih font, ukuran, warna, rotasi) & unggah gambar/logo.
   - Drag, resize (aspect-ratio lock), ubah urutan layer, rata tengah, Undo/Redo, Mode Pratinjau, dan export PNG.
   - Simpan Draft desain ke akun pelanggan.
3. **Wajib Login Sebelum Checkout & Pembayaran**:
   - Registrasi & Login pelanggan (JWT).
   - Checkout dengan pilihan pengiriman & rincian total terverifikasi server.
   - Transfer Bank (upload bukti transfer) & simulasi Payment Gateway (QRIS / Virtual Account).
4. **Riwayat & Lacak Pesanan**: Stepper 5 tahap real-time, info resi, dan pencarian publik dengan kode `HC-xxxx`.
5. **Panel Admin (`/admin`)**: KPI dashboard, preview desain depan/belakang, unduh file cetak high-res (`PNG`) & logo asli pembeli, verifikasi bukti bayar, update status & resi, serta kelola katalog & bahan.

## Akun Demo (Hasil Seed)

- **Admin**: `admin@hcapparel.id` / `admin123`
- **Pelanggan**: `pelanggan@hcapparel.id` / `user123`

## Cara Menjalankan di Lokal

1. Setup database (sudah dijalankan otomatis):
   ```bash
   npm run setup:db
   ```
2. Jalankan frontend & backend bersamaan:
   ```bash
   npm run dev
   ```
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:4000
"# hcapparel" 
"# hcapparel" 
