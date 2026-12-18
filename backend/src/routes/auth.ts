import { Router, Response } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import { AuthRequest, requireAuth, signToken } from "../middleware/auth";

const router = Router();

function sanitizeUser(user: {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: string;
  defaultAddress: string | null;
  createdAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    defaultAddress: user.defaultAddress,
    createdAt: user.createdAt,
  };
}

router.post("/register", async (req, res: Response) => {
  try {
    const { name, email, phone, password, defaultAddress } = req.body ?? {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanName = String(name || "").trim();
    const cleanPhone = String(phone || "").trim();
    const cleanPass = String(password || "");

    if (!cleanName || !cleanEmail || !cleanPhone || cleanPass.length < 6) {
      res.status(400).json({
        message: "Nama, email, no. HP wajib diisi dan password minimal 6 karakter.",
      });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      res.status(409).json({ message: "Email sudah terdaftar. Silakan login." });
      return;
    }

    const passwordHash = await bcrypt.hash(cleanPass, 10);
    const user = await prisma.user.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        passwordHash,
        role: "CUSTOMER",
        defaultAddress: defaultAddress ? String(defaultAddress).trim() : null,
      },
    });

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: "CUSTOMER",
      name: user.name,
    });

    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ message: "Gagal mendaftarkan akun." });
  }
});

router.post("/login", async (req, res: Response) => {
  try {
    const { email, password } = req.body ?? {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPass = String(password || "");

    if (!cleanEmail || !cleanPass) {
      res.status(400).json({ message: "Email dan password wajib diisi." });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user) {
      res.status(401).json({ message: "Email atau password salah." });
      return;
    }

    const valid = await bcrypt.compare(cleanPass, user.passwordHash);
    if (!valid) {
      res.status(401).json({ message: "Email atau password salah." });
      return;
    }

    const role = user.role === "ADMIN" ? "ADMIN" : "CUSTOMER";
    const token = signToken({
      userId: user.id,
      email: user.email,
      role,
      name: user.name,
    });

    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Gagal melakukan login." });
  }
});

router.get("/me", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
    if (!user) {
      res.status(404).json({ message: "Akun tidak ditemukan." });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  } catch {
    res.status(500).json({ message: "Gagal memuat profil." });
  }
});

router.patch("/profile", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { name, phone, defaultAddress } = req.body ?? {};
    const updated = await prisma.user.update({
      where: { id: req.user!.userId },
      data: {
        ...(name ? { name: String(name).trim() } : {}),
        ...(phone ? { phone: String(phone).trim() } : {}),
        ...(defaultAddress !== undefined ? { defaultAddress: String(defaultAddress).trim() || null } : {}),
      },
    });
    res.json({ user: sanitizeUser(updated) });
  } catch {
    res.status(500).json({ message: "Gagal memperbarui profil." });
  }
});

export default router;
