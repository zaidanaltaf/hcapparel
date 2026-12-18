import { Router } from "express";
import { createImageUploader } from "../utils/storage";

const router = Router();
const uploadDesign = createImageUploader("designs");

router.post("/design-image", uploadDesign.single("file"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ message: "File gambar tidak ditemukan." });
    return;
  }
  res.status(201).json({
    url: `/uploads/designs/${req.file.filename}`,
    originalName: req.file.originalname,
    size: req.file.size,
  });
});

export default router;
