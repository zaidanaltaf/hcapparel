import { Router, Response } from "express";
import { prisma } from "../lib/prisma";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { saveBase64Image } from "../utils/storage";

const router = Router();

router.use(requireAuth);

router.get("/", async (req: AuthRequest, res: Response) => {
  try {
    const drafts = await prisma.designDraft.findMany({
      where: { userId: req.user!.userId },
      orderBy: { updatedAt: "desc" },
    });
    res.json({ drafts });
  } catch {
    res.status(500).json({ message: "Gagal memuat daftar draft desain." });
  }
});

router.post("/", async (req: AuthRequest, res: Response) => {
  try {
    const {
      id,
      title,
      productType,
      fit,
      color,
      materialCode,
      size,
      design,
      frontPreviewDataUrl,
      backPreviewDataUrl,
    } = req.body ?? {};

    if (!productType || !color || !materialCode || !design) {
      res.status(400).json({ message: "Data desain tidak lengkap." });
      return;
    }

    const frontElements = Array.isArray(design.front) ? design.front : [];
    const backElements = Array.isArray(design.back) ? design.back : [];

    const sanitizeSide = (els: Record<string, unknown>[]) =>
      els.map((el) => {
        if (el.type === "image" && typeof el.imgSrc === "string" && el.imgSrc.startsWith("data:")) {
          const saved = saveBase64Image(el.imgSrc, "designs", "draft-asset");
          return { ...el, imgSrc: saved || el.imgSrc };
        }
        return el;
      });

    const cleanDesign = {
      front: sanitizeSide(frontElements),
      back: sanitizeSide(backElements),
    };

    const frontPreviewUrl = saveBase64Image(frontPreviewDataUrl, "previews", "draft-front");
    const backPreviewUrl = saveBase64Image(backPreviewDataUrl, "previews", "draft-back");

    const payload = {
      title: String(title || "Desain Tanpa Judul").trim().slice(0, 60),
      productType: String(productType),
      fit: Number(fit) || 1.0,
      color: String(color),
      materialCode: String(materialCode),
      size: String(size || "M"),
      designJson: JSON.stringify(cleanDesign),
      ...(frontPreviewUrl ? { frontPreviewUrl } : {}),
      ...(backPreviewUrl ? { backPreviewUrl } : {}),
    };

    if (id) {
      const existing = await prisma.designDraft.findFirst({
        where: { id: Number(id), userId: req.user!.userId },
      });
      if (existing) {
        const updated = await prisma.designDraft.update({
          where: { id: existing.id },
          data: payload,
        });
        res.json({ draft: updated });
        return;
      }
    }

    const draft = await prisma.designDraft.create({
      data: {
        ...payload,
        userId: req.user!.userId,
      },
    });
    res.status(201).json({ draft });
  } catch (err) {
    console.error("Save draft error:", err);
    res.status(500).json({ message: "Gagal menyimpan draft desain." });
  }
});

router.delete("/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.designDraft.findFirst({
      where: { id, userId: req.user!.userId },
    });
    if (!existing) {
      res.status(404).json({ message: "Draft tidak ditemukan." });
      return;
    }
    await prisma.designDraft.delete({ where: { id } });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ message: "Gagal menghapus draft." });
  }
});

export default router;
