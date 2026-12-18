import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";

export const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");

for (const sub of ["designs", "proofs", "previews"]) {
  fs.mkdirSync(path.join(UPLOADS_ROOT, sub), { recursive: true });
}

const IMAGE_MIME_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
};

export function createImageUploader(subdir: "designs" | "proofs") {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, path.join(UPLOADS_ROOT, subdir));
    },
    filename: (_req, file, cb) => {
      const ext = IMAGE_MIME_EXT[file.mimetype] || path.extname(file.originalname) || ".png";
      const safeExt = [".png", ".jpg", ".jpeg", ".webp", ".svg"].includes(ext.toLowerCase())
        ? ext.toLowerCase()
        : ".png";
      const unique = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${safeExt}`;
      cb(null, unique);
    },
  });

  return multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!file.mimetype.startsWith("image/")) {
        cb(new Error("Hanya file gambar (PNG, JPG, WEBP, SVG) yang diperbolehkan."));
        return;
      }
      cb(null, true);
    },
  });
}

export function saveBase64Image(
  dataUrl: string | undefined | null,
  subdir: "designs" | "previews",
  prefix: string
): string | null {
  if (!dataUrl || typeof dataUrl !== "string") return null;

  // Already a stored server path
  if (dataUrl.startsWith("/uploads/")) {
    return dataUrl;
  }

  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;

  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 6 * 1024 * 1024) {
    throw new Error("Ukuran gambar desain melebihi batas 6MB.");
  }

  const filename = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const targetPath = path.join(UPLOADS_ROOT, subdir, filename);
  fs.writeFileSync(targetPath, buffer);
  return `/uploads/${subdir}/${filename}`;
}
