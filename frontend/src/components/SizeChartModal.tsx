import React from "react";
import { X } from "lucide-react";

interface SizeChartModalProps {
  open: boolean;
  onClose: () => void;
}

export const SizeChartModal: React.FC<SizeChartModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div>
            <h3 style={{ fontSize: 22 }}>Panduan Ukuran (Size Chart)</h3>
            <p className="empty-note" style={{ marginTop: 4 }}>
              Toleransi jahitan ±1–2 cm. Satuan dalam sentimeter (cm).
            </p>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Tutup panduan ukuran">
            <X size={20} />
          </button>
        </div>

        <h4 className="mono" style={{ fontSize: 11, margin: "14px 0 8px", color: "var(--cobalt)" }}>
          KAOS REGULER &amp; OVERSIZE
        </h4>
        <div style={{ overflowX: "auto" }}>
          <table className="orders">
            <thead>
              <tr>
                <th>Ukuran</th>
                <th>Reguler (L × P)</th>
                <th>Oversize (L × P)</th>
                <th>Biaya Tambahan</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className="mono">S</td><td>48 × 68 cm</td><td>53 × 70 cm</td><td>Rp0</td></tr>
              <tr><td className="mono">M</td><td>50 × 70 cm</td><td>56 × 72 cm</td><td>Rp0</td></tr>
              <tr><td className="mono">L</td><td>53 × 73 cm</td><td>59 × 75 cm</td><td>Rp0</td></tr>
              <tr><td className="mono">XL</td><td>56 × 76 cm</td><td>62 × 78 cm</td><td>+Rp5.000</td></tr>
              <tr><td className="mono">XXL</td><td>59 × 79 cm</td><td>65 × 81 cm</td><td>+Rp10.000</td></tr>
            </tbody>
          </table>
        </div>

        <h4 className="mono" style={{ fontSize: 11, margin: "18px 0 8px", color: "var(--cobalt)" }}>
          HOODIE REGULER &amp; BOXY OVERSIZE
        </h4>
        <div style={{ overflowX: "auto" }}>
          <table className="orders">
            <thead>
              <tr>
                <th>Ukuran</th>
                <th>Reguler (L × P)</th>
                <th>Oversize (L × P)</th>
                <th>Biaya Tambahan</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className="mono">S</td><td>52 × 65 cm</td><td>58 × 66 cm</td><td>Rp0</td></tr>
              <tr><td className="mono">M</td><td>55 × 68 cm</td><td>61 × 69 cm</td><td>Rp0</td></tr>
              <tr><td className="mono">L</td><td>58 × 71 cm</td><td>64 × 72 cm</td><td>Rp0</td></tr>
              <tr><td className="mono">XL</td><td>61 × 74 cm</td><td>67 × 75 cm</td><td>+Rp5.000</td></tr>
              <tr><td className="mono">XXL</td><td>64 × 77 cm</td><td>70 × 78 cm</td><td>+Rp10.000</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
