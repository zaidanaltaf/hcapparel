import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { CONFIG } from "../config";

export interface AuthPayload {
  userId: number;
  email: string;
  role: "CUSTOMER" | "ADMIN";
  name: string;
}

export interface AuthRequest extends Request {
  user?: AuthPayload;
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, CONFIG.JWT_SECRET, { expiresIn: "7d" });
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ message: "Silakan login terlebih dahulu." });
    return;
  }

  const token = header.slice(7).trim();
  try {
    const decoded = jwt.verify(token, CONFIG.JWT_SECRET) as AuthPayload;
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ message: "Sesi login tidak valid atau sudah berakhir." });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ message: "Silakan login terlebih dahulu." });
    return;
  }
  if (req.user.role !== "ADMIN") {
    res.status(403).json({ message: "Akses khusus Administrator HC Apparel." });
    return;
  }
  next();
}
