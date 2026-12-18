import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, MessageCircle, Search } from "lucide-react";
import { CatalogResponse, Product, ProductType } from "../types";
import { apiRequest } from "../utils/api";
import { formatRupiah } from "../utils/format";
import { GarmentThumbCanvas } from "../components/GarmentThumbCanvas";
import { StudioCustomizer, StudioPreset } from "../components/StudioCustomizer";
import { useToast } from "../context/ToastContext";

const FALLBACK_CATALOG: CatalogResponse = {
  products: [
    {
      id: 1,
      slug: "kaos-reguler",
      name: "Kaos Reguler",
      kind: "KAOS · REGULER",
      productType: "tshirt",
      fit: 1.0,
      defaultColor: "#19170F",
      defaultMaterial: "combed30s",
      basePrice: 95000,
      description: "Potongan pas badan klasik, bahan Cotton Combed 30s yang adem untuk harian.",
      isActive: true,
    },
    {
      id: 2,
      slug: "kaos-oversize",
      name: "Kaos Oversize",
      kind: "KAOS · OVERSIZE",
      productType: "tshirt",
      fit: 1.08,
      defaultColor: "#2F4B8F",
      defaultMaterial: "combed24s",
      basePrice: 105000,
      description: "Siluet drop-shoulder lebih lebar, combed 24s lebih tebal untuk gaya streetwear.",
      isActive: true,
    },
    {
      id: 3,
      slug: "hoodie-reguler",
      name: "Hoodie Pullover",
      kind: "HOODIE · REGULER",
      productType: "hoodie",
      fit: 1.0,
      defaultColor: "#4C5B3D",
      defaultMaterial: "fleece",
      basePrice: 185000,
      description: "Hoodie pullover bertudung dengan saku depan dan tali serut tebal.",
      isActive: true,
    },
    {
      id: 4,
      slug: "hoodie-oversize",
      name: "Hoodie Boxy Oversize",
      kind: "HOODIE · OVERSIZE",
      productType: "hoodie",
      fit: 1.08,
      defaultColor: "#B23A2E",
      defaultMaterial: "fleece",
      basePrice: 199000,
      description: "Potongan boxy oversize modern berbahan Cotton Fleece hangat 280gsm.",
      isActive: true,
    },
  ],
  materials: [
    { id: 1, code: "combed30s", label: "Cotton Combed 30s", extraPrice: 0, supportedTypes: "tshirt", description: "", isActive: true },
    { id: 2, code: "combed24s", label: "Cotton Combed 24s", extraPrice: 5000, supportedTypes: "tshirt", description: "", isActive: true },
    { id: 3, code: "fleece", label: "Cotton Fleece 280gsm", extraPrice: 15000, supportedTypes: "hoodie", description: "", isActive: true },
  ],
  colors: [
    { hex: "#19170F", name: "Hitam" },
    { hex: "#F1ECDC", name: "Putih Tulang" },
    { hex: "#2F4B8F", name: "Biru Kobalt" },
    { hex: "#B23A2E", name: "Merah Bata" },
    { hex: "#4C5B3D", name: "Hijau Lumut" },
    { hex: "#D9A441", name: "Kuning Mustard" },
  ],
  sizes: ["S", "M", "L", "XL", "XXL"],
  sizeFees: { S: 0, M: 0, L: 0, XL: 5000, XXL: 10000 },
  elementFees: { text: 15000, image: 25000 },
  printSizeFees: { A6: 5000, A5: 10000, A4: 15000, A3: 20000, A2: 25000, OVER_A2: 25000 },
  shippingMethods: [
    { code: "REGULER", label: "Kurir Reguler (JNE / J&T · 3–5 Hari)", cost: 18000 },
    { code: "EXPRESS", label: "Kurir Express (1–2 Hari)", cost: 32000 },
    { code: "PICKUP", label: "Ambil di Workshop HC Apparel (Bandung)", cost: 0 },
  ],
  statusSteps: ["Menunggu Pembayaran", "Diproses", "Diproduksi", "Dikirim", "Selesai"],
};

export const HomePage: React.FC = () => {
  const [catalog, setCatalog] = useState<CatalogResponse>(FALLBACK_CATALOG);
  const [heroProduct, setHeroProduct] = useState<ProductType>("tshirt");
  const [heroColor, setHeroColor] = useState<string>("#19170F");
  const [preset, setPreset] = useState<StudioPreset | null>(null);
  const [trackCode, setTrackCode] = useState("");
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    apiRequest<CatalogResponse>("/catalog")
      .then((data) => {
        if (data.products?.length > 0) {
          setCatalog(data);
        }
      })
      .catch(() => {
        // Use fallback catalog if API unreachable
      });
  }, []);

  const heroColorName =
    catalog.colors.find((c) => c.hex.toUpperCase() === heroColor.toUpperCase())?.name || heroColor;

  const handleLoadProductToStudio = (item: Product) => {
    setPreset({
      productType: item.productType,
      fit: item.fit,
      color: item.defaultColor,
      materialCode: item.defaultMaterial,
      key: Date.now(),
    });
    document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" });
    showToast(`${item.name} dimuat ke Ruang Kustomisasi.`);
  };

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const code = trackCode.trim().toUpperCase();
    if (!code) return;
    navigate(`/pesanan?track=${encodeURIComponent(code)}`);
  };

  return (
    <>
      {/* HERO */}
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <div className="eyebrow">Rancang Bangun Platform E-Commerce Custom</div>
            <h1>
              DESAIN.
              <br />
              <span className="line2">LIHAT DULU.</span>
              <br />
              BARU PESAN.
            </h1>
            <p className="lede">
              Nggak perlu lagi jelasin desain lewat chat panjang. Pilih kaos atau hoodie, atur warna
              &amp; bahan, tambahkan teks atau logo di sisi depan maupun belakang, lalu lihat hasilnya
              secara <em>real-time</em> sebelum HC Apparel mulai produksi.
            </p>
            <div className="cta-row">
              <a href="#studio" className="btn btn-primary">
                Mulai Desain <ArrowRight size={15} />
              </a>
              <a href="#katalog" className="btn btn-ghost">
                Lihat Katalog
              </a>
              <a
                href="https://wa.me/6281543140503?text=Halo%20HC%20Apparel%2C%20saya%20ingin%20tanya%20seputar%20pemesanan%20pakaian%20custom."
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-wa"
              >
                <MessageCircle size={15} /> Contact Now
              </a>
            </div>
          </div>

          <div className="hero-mock">
            <div className="miniature-label">
              <span>PRATINJAU LANGSUNG</span>
              <span>
                {heroProduct === "hoodie" ? "HOODIE" : "KAOS"} · {heroColorName.toUpperCase()}
              </span>
            </div>
            <GarmentThumbCanvas
              productType={heroProduct}
              side="front"
              color={heroColor}
              materialCode={heroProduct === "hoodie" ? "fleece" : "combed30s"}
              fit={1.0}
              width={400}
              height={490}
            />
            <div className="hero-controls-bar">
              <div className="hero-swatches">
                {catalog.colors.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    className={`swatch-dot${c.hex.toUpperCase() === heroColor.toUpperCase() ? " active" : ""}`}
                    style={{ background: c.hex }}
                    aria-label={c.name}
                    title={c.name}
                    onClick={() => setHeroColor(c.hex)}
                  />
                ))}
              </div>
              <div className="seg" style={{ width: 150 }}>
                <button
                  type="button"
                  style={{ padding: "5px 8px", fontSize: 11 }}
                  className={heroProduct === "tshirt" ? "active" : ""}
                  onClick={() => setHeroProduct("tshirt")}
                >
                  Kaos
                </button>
                <button
                  type="button"
                  style={{ padding: "5px 8px", fontSize: 11 }}
                  className={heroProduct === "hoodie" ? "active" : ""}
                  onClick={() => setHeroProduct("hoodie")}
                >
                  Hoodie
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <div className="stats">
        <div className="wrap stats-row">
          <div className="stat">
            <div className="num">53,22%</div>
            <div className="lbl">
              pengguna internet Indonesia paling sering belanja lewat platform e-commerce
            </div>
            <div className="src">— Survei APJII, 2025</div>
          </div>
          <div className="stat">
            <div className="num">73,06 JT</div>
            <div className="lbl">
              proyeksi pengguna e-commerce di Indonesia, naik ±11% dari tahun sebelumnya
            </div>
            <div className="src">— PDSI Kemendag, 2025</div>
          </div>
          <div className="stat">
            <div className="num">RP487,01 T</div>
            <div className="lbl">nilai transaksi e-commerce nasional sepanjang tahun berjalan</div>
            <div className="src">— Bank Indonesia, 2024</div>
          </div>
        </div>
      </div>

      {/* KATALOG */}
      <section id="katalog">
        <div className="wrap">
          <div className="sec-head">
            <h2>Katalog Produk Dasar</h2>
            <p className="desc">
              Pilih bahan dan siluet dasarnya, sisanya kamu tentukan langsung di ruang kustomisasi.
            </p>
          </div>
          <div className="cat-grid">
            {catalog.products.map((item) => {
              const mat = catalog.materials.find((m) => m.code === item.defaultMaterial);
              const price = item.basePrice + (mat?.extraPrice || 0);
              return (
                <div className="cat-card" key={item.id}>
                  <div className="thumb">
                    <GarmentThumbCanvas
                      productType={item.productType}
                      side="front"
                      color={item.defaultColor}
                      materialCode={item.defaultMaterial}
                      fit={item.fit}
                      width={220}
                      height={286}
                    />
                  </div>
                  <div className="body">
                    <span className="kind">{item.kind}</span>
                    <h3>{item.name}</h3>
                    <span className="price">{formatRupiah(price)}</span>
                    <p>{item.description}</p>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleLoadProductToStudio(item)}
                    >
                      Kustomisasi
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* STUDIO */}
      <StudioCustomizer catalog={catalog} preset={preset} />

      {/* CARA KERJA */}
      <section id="cara-kerja">
        <div className="wrap">
          <div className="sec-head">
            <h2>Cara Kerja</h2>
            <p className="desc">Lima langkah, satu platform, tanpa bolak-balik chat.</p>
          </div>
          <div className="process-grid">
            <div className="proc-step">
              <div className="n">01</div>
              <h3>Pilih Produk</h3>
              <p>Tentukan kaos atau hoodie, potongan reguler atau oversize, langsung dari katalog.</p>
            </div>
            <div className="proc-step">
              <div className="n">02</div>
              <h3>Desain 2 Sisi</h3>
              <p>Atur warna, bahan, teks, dan logo di sisi depan maupun belakang langsung di browser.</p>
            </div>
            <div className="proc-step">
              <div className="n">03</div>
              <h3>Pratinjau Real-Time</h3>
              <p>Lihat hasil akhir sebelum memesan, sehingga tidak ada tebak-tebakan hasil produksi.</p>
            </div>
            <div className="proc-step">
              <div className="n">04</div>
              <h3>Login &amp; Bayar</h3>
              <p>Masuk akun untuk checkout, lalu unggah bukti transfer atau bayar lewat simulasi QRIS/VA.</p>
            </div>
            <div className="proc-step">
              <div className="n">05</div>
              <h3>Lacak Produksi</h3>
              <p>Pantau progres pesanan dari konfirmasi bayar, produksi sablon, resi kurir, hingga selesai.</p>
            </div>
          </div>
        </div>
      </section>

      {/* QUICK TRACK TEASER */}
      <section style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div
            className="box-card"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 18,
              background: "var(--canvas-bg-dim)",
            }}
          >
            <div>
              <h3 style={{ fontSize: 22 }}>Sudah Punya Pesanan?</h3>
              <p className="empty-note" style={{ fontStyle: "normal", marginTop: 4 }}>
                Masukkan kode pesanan (contoh: <span className="mono">HC-1001</span>) atau buka halaman riwayat akunmu.
              </p>
            </div>
            <form onSubmit={handleQuickTrack} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                type="text"
                placeholder="Kode Pesanan (HC-xxxx)"
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                style={{ width: 210 }}
              />
              <button type="submit" className="btn btn-primary">
                <Search size={14} /> Lacak
              </button>
              <Link to="/pesanan" className="btn btn-ghost">
                Riwayat Saya
              </Link>
            </form>
          </div>
        </div>
      </section>
    </>
  );
};
