import express from "express";
import cors from "cors";
import { CONFIG } from "./config";
import { UPLOADS_ROOT } from "./utils/storage";
import authRoutes from "./routes/auth";
import catalogRoutes from "./routes/catalog";
import uploadRoutes from "./routes/upload";
import draftsRoutes from "./routes/drafts";
import ordersRoutes from "./routes/orders";
import adminRoutes from "./routes/admin";
import paymentRoutes from "./routes/payment";

const app = express();

app.use(
  cors({
    origin: [CONFIG.CLIENT_ORIGIN, "http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true,
  })
);
app.use(express.json({ limit: "25mb" }));
app.use("/uploads", express.static(UPLOADS_ROOT));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "hc-apparel-api", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/catalog", catalogRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/drafts", draftsRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/payment", paymentRoutes);

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error("Unhandled API error:", err.message);
    res.status(400).json({ message: err.message || "Terjadi kesalahan pada server." });
  }
);

app.listen(CONFIG.PORT, () => {
  console.log(`HC Apparel API running on http://localhost:${CONFIG.PORT}`);
});
