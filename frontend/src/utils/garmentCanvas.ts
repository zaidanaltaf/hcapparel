import { CanvasElement, GarmentSide, ProductType } from "../types";
import { shadeColor } from "./format";

export const BASE_W = 400;
export const BASE_H = 520;

export interface PrintArea {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GarmentDrawConfig {
  productType: ProductType;
  side: GarmentSide;
  color: string;
  materialCode: string;
  fit: number;
  W: number;
  H: number;
}

export function canvasToDesignCoords(
  px: number,
  py: number,
  fit: number
): { x: number; y: number } {
  const fitScale = fit > 1.03 ? 1.03 : 0.95;
  return {
    x: (px - BASE_W / 2) / fitScale + BASE_W / 2,
    y: (py - BASE_H / 2) / fitScale + BASE_H / 2,
  };
}

export function getPrintArea(productType: ProductType, side: GarmentSide): PrintArea {
  if (productType === "hoodie") {
    return side === "front"
      ? { x: 125, y: 175, w: 150, h: 138 }
      : { x: 120, y: 178, w: 160, h: 215 };
  }
  return side === "front"
    ? { x: 118, y: 155, w: 164, h: 245 }
    : { x: 118, y: 138, w: 164, h: 255 };
}

function defineGarmentBodyPath(ctx: CanvasRenderingContext2D, productType: ProductType, side: GarmentSide) {
  ctx.beginPath();
  if (side === "front") {
    ctx.moveTo(170, 62);
    ctx.lineTo(150, 52);
    ctx.lineTo(90, 74);
    ctx.lineTo(58, 152);
    ctx.lineTo(112, 172);
    ctx.lineTo(96, 476);
    ctx.quadraticCurveTo(200, 496, 304, 476);
    ctx.lineTo(288, 172);
    ctx.lineTo(342, 152);
    ctx.lineTo(310, 74);
    ctx.lineTo(250, 52);
    ctx.lineTo(230, 62);
    ctx.quadraticCurveTo(200, productType === "hoodie" ? 84 : 88, 170, 62);
  } else {
    ctx.moveTo(166, 56);
    ctx.lineTo(150, 52);
    ctx.lineTo(90, 74);
    ctx.lineTo(58, 152);
    ctx.lineTo(112, 172);
    ctx.lineTo(96, 476);
    ctx.quadraticCurveTo(200, 496, 304, 476);
    ctx.lineTo(288, 172);
    ctx.lineTo(342, 152);
    ctx.lineTo(310, 74);
    ctx.lineTo(250, 52);
    ctx.lineTo(234, 56);
    ctx.quadraticCurveTo(200, 66, 166, 56);
  }
  ctx.closePath();
}

export function drawGarment(ctx: CanvasRenderingContext2D, cfg: GarmentDrawConfig): void {
  const { productType, side, color, materialCode, fit, W, H } = cfg;
  const scaleX = W / BASE_W;
  const scaleY = H / BASE_H;
  const fitScale = fit > 1.03 ? 1.03 : 0.95;

  ctx.save();
  ctx.scale(scaleX, scaleY);
  ctx.translate(BASE_W / 2, BASE_H / 2);
  ctx.scale(fitScale, fitScale);
  ctx.translate(-BASE_W / 2, -BASE_H / 2);

  const dark = shadeColor(color, -34);
  const mid = shadeColor(color, -14);

  // Back-side hood (drawn behind body on front view, over upper back on back view)
  if (productType === "hoodie" && side === "front") {
    ctx.beginPath();
    ctx.moveTo(150, 54);
    ctx.quadraticCurveTo(128, 18, 168, 10);
    ctx.quadraticCurveTo(200, 3, 232, 10);
    ctx.quadraticCurveTo(272, 18, 250, 54);
    ctx.quadraticCurveTo(200, 68, 150, 54);
    ctx.closePath();
    ctx.fillStyle = mid;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.stroke();
  }

  // Body + sleeves
  defineGarmentBodyPath(ctx, productType, side);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.stroke();

  // Deterministic fleece texture clipped inside garment silhouette
  if (materialCode === "fleece") {
    ctx.save();
    defineGarmentBodyPath(ctx, productType, side);
    ctx.clip();
    ctx.fillStyle = "rgba(255,255,255,0.065)";
    for (let i = 0; i < 160; i++) {
      const rx = 58 + ((i * 73 + 19) % 284);
      const ry = 52 + ((i * 137 + 43) % 440);
      ctx.beginPath();
      ctx.arc(rx, ry, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Sleeve seam lines
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(90, 74);
  ctx.lineTo(112, 172);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(310, 74);
  ctx.lineTo(288, 172);
  ctx.stroke();

  // Sleeve rib cuffs
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath();
  ctx.moveTo(58, 152);
  ctx.lineTo(112, 172);
  ctx.lineTo(107, 184);
  ctx.lineTo(62, 166);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(342, 152);
  ctx.lineTo(288, 172);
  ctx.lineTo(293, 184);
  ctx.lineTo(338, 166);
  ctx.closePath();
  ctx.fill();

  // Bottom hem rib
  ctx.fillStyle = "rgba(0,0,0,0.14)";
  ctx.beginPath();
  ctx.moveTo(96, 456);
  ctx.lineTo(304, 456);
  ctx.lineTo(304, 476);
  ctx.quadraticCurveTo(200, 496, 96, 476);
  ctx.closePath();
  ctx.fill();

  if (side === "front") {
    // Neckline rib (front)
    ctx.beginPath();
    ctx.moveTo(170, 62);
    ctx.lineTo(150, 52);
    ctx.lineTo(155, 46);
    ctx.lineTo(175, 55);
    ctx.quadraticCurveTo(200, 66, 225, 55);
    ctx.lineTo(245, 46);
    ctx.lineTo(250, 52);
    ctx.lineTo(230, 62);
    ctx.quadraticCurveTo(200, 82, 170, 62);
    ctx.closePath();
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fill();

    if (productType === "hoodie") {
      // Drawstrings
      ctx.strokeStyle = dark;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(185, 74);
      ctx.lineTo(180, 122);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(215, 74);
      ctx.lineTo(220, 122);
      ctx.stroke();

      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(180, 124, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(220, 124, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Kangaroo pocket
      const px = 140;
      const py = 330;
      const pw = 120;
      const ph = 78;
      const r = 14;
      ctx.beginPath();
      ctx.moveTo(px + r, py);
      ctx.lineTo(px + pw - r, py);
      ctx.quadraticCurveTo(px + pw, py, px + pw, py + r);
      ctx.lineTo(px + pw, py + ph - r);
      ctx.quadraticCurveTo(px + pw, py + ph, px + pw - r, py + ph);
      ctx.lineTo(px + r, py + ph);
      ctx.quadraticCurveTo(px, py + ph, px, py + ph - r);
      ctx.lineTo(px, py + r);
      ctx.quadraticCurveTo(px, py, px + r, py);
      ctx.closePath();
      ctx.fillStyle = mid;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(px + 16, py + 18);
      ctx.lineTo(px + pw - 16, py + 18);
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  } else {
    // Back neckline rib + shoulder yoke
    ctx.beginPath();
    ctx.moveTo(166, 56);
    ctx.lineTo(150, 52);
    ctx.lineTo(156, 46);
    ctx.lineTo(171, 50);
    ctx.quadraticCurveTo(200, 59, 229, 50);
    ctx.lineTo(244, 46);
    ctx.lineTo(250, 52);
    ctx.lineTo(234, 56);
    ctx.quadraticCurveTo(200, 68, 166, 56);
    ctx.closePath();
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fill();

    if (productType === "hoodie") {
      // Draped hood over upper back
      ctx.beginPath();
      ctx.moveTo(150, 52);
      ctx.quadraticCurveTo(138, 128, 200, 146);
      ctx.quadraticCurveTo(262, 128, 250, 52);
      ctx.quadraticCurveTo(200, 38, 150, 52);
      ctx.closePath();
      ctx.fillStyle = mid;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.stroke();

      // Hood center seam
      ctx.beginPath();
      ctx.moveTo(200, 44);
      ctx.lineTo(200, 144);
      ctx.strokeStyle = "rgba(0,0,0,0.22)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      // Back shoulder yoke stitch line
      ctx.beginPath();
      ctx.moveTo(106, 92);
      ctx.quadraticCurveTo(200, 104, 294, 92);
      ctx.strokeStyle = "rgba(0,0,0,0.16)";
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  ctx.restore();
}

export function getElementBounds(
  ctx: CanvasRenderingContext2D,
  el: CanvasElement
): { x: number; y: number; w: number; h: number } {
  if (el.type === "text") {
    ctx.save();
    ctx.font = `${el.weight} ${el.size}px ${el.font}`;
    const m = ctx.measureText(el.content || " ");
    ctx.restore();
    return {
      x: el.x,
      y: el.y,
      w: Math.max(m.width, 16),
      h: el.size * 1.15,
    };
  }
  return { x: el.x, y: el.y, w: el.w, h: el.h };
}

export function drawCanvasElement(
  ctx: CanvasRenderingContext2D,
  el: CanvasElement,
  imageCache: Map<string, HTMLImageElement>
): void {
  const bounds = getElementBounds(ctx, el);
  const cx = bounds.x + bounds.w / 2;
  const cy = bounds.y + bounds.h / 2;
  const rad = ((el.rotation || 0) * Math.PI) / 180;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rad);
  ctx.translate(-cx, -cy);

  if (el.type === "text") {
    ctx.font = `${el.weight} ${el.size}px ${el.font}`;
    ctx.fillStyle = el.color;
    ctx.textBaseline = "top";
    ctx.fillText(el.content || "", el.x, el.y);
  } else if (el.type === "image") {
    const img = imageCache.get(el.imgSrc);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, el.x, el.y, el.w, el.h);
    } else {
      ctx.fillStyle = "rgba(47,75,143,0.15)";
      ctx.fillRect(el.x, el.y, el.w, el.h);
    }
  }

  ctx.restore();
}

export async function preloadImages(elements: CanvasElement[]): Promise<Map<string, HTMLImageElement>> {
  const cache = new Map<string, HTMLImageElement>();
  const srcs = Array.from(
    new Set(elements.filter((e) => e.type === "image").map((e) => (e as { imgSrc: string }).imgSrc))
  );

  await Promise.all(
    srcs.map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            cache.set(src, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = src;
        })
    )
  );
  return cache;
}

export async function renderGarmentSnapshot(
  cfg: Omit<GarmentDrawConfig, "W" | "H">,
  elements: CanvasElement[],
  width = 300,
  height = 390
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const cache = await preloadImages(elements);
  drawGarment(ctx, { ...cfg, W: width, H: height });

  const area = getPrintArea(cfg.productType, cfg.side);
  const scaleX = width / BASE_W;
  const scaleY = height / BASE_H;
  const fitScale = cfg.fit > 1.03 ? 1.03 : 0.95;

  ctx.save();
  ctx.scale(scaleX, scaleY);
  ctx.translate(BASE_W / 2, BASE_H / 2);
  ctx.scale(fitScale, fitScale);
  ctx.translate(-BASE_W / 2, -BASE_H / 2);
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.w, area.h);
  ctx.clip();
  for (const el of elements) {
    drawCanvasElement(ctx, el, cache);
  }
  ctx.restore();

  return canvas.toDataURL("image/png");
}

export async function renderPrintOnlySheet(
  productType: ProductType,
  side: GarmentSide,
  elements: CanvasElement[]
): Promise<string | undefined> {
  if (elements.length === 0) return undefined;

  const area = getPrintArea(productType, side);
  const scale = 4; // High-res print sheet (~640x980px)
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(area.w * scale);
  canvas.height = Math.round(area.h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  const cache = await preloadImages(elements);
  ctx.scale(scale, scale);
  ctx.translate(-area.x, -area.y);
  for (const el of elements) {
    drawCanvasElement(ctx, el, cache);
  }
  return canvas.toDataURL("image/png");
}
