import { CanvasElement, GarmentSide, ProductType } from "../types";
import { getElementBounds, getPrintArea, PrintArea } from "./garmentCanvas";

/**
 * Conversion scale from canvas design coordinates (BASE_W=400, BASE_H=520)
 * to physical print centimeters (cm).
 * At 3.8 px/cm, T-shirt print area (164x245 px) equals ~43.2x64.5 cm,
 * allowing ISO sizes A6 through A2 (42.0x59.4 cm) to map naturally across the canvas.
 */
export const PX_PER_CM = 3.8;

export type PrintSizeCode = "A6" | "A5" | "A4" | "A3" | "A2";
export type DetectedPrintTier = PrintSizeCode | "OVER_A2";

export const DEFAULT_PRINT_SIZE_FEES: Record<DetectedPrintTier, number> = {
  A6: 5000,
  A5: 10000,
  A4: 15000,
  A3: 20000,
  A2: 25000,
  OVER_A2: 25000,
};

export function getPrintTierFee(
  tier: DetectedPrintTier,
  fees?: Record<string, number>
): number {
  const source = fees || DEFAULT_PRINT_SIZE_FEES;
  return source[tier] ?? DEFAULT_PRINT_SIZE_FEES[tier] ?? 25000;
}

export function getElementPrintFee(
  el: CanvasElement,
  fees?: Record<string, number>,
  ctx?: CanvasRenderingContext2D | null
): number {
  const info = detectElementPrintSize(el, ctx);
  return getPrintTierFee(info.tier, fees);
}

export function serializeElementWithBounds(
  el: CanvasElement,
  ctx?: CanvasRenderingContext2D | null
): CanvasElement {
  if (el.type !== "text") return el;
  const activeCtx = ctx ?? getMeasureContext();
  if (!activeCtx) return el;
  const b = getElementBounds(activeCtx, el);
  return {
    ...el,
    w: Math.round(b.w * 10) / 10,
    h: Math.round(b.h * 10) / 10,
  };
}

export interface PrintSizeSpec {
  code: PrintSizeCode;
  shortCm: number;
  longCm: number;
  dimensionsLabel: string;
  usageHint: string;
}

export const PRINT_SIZE_SPECS: PrintSizeSpec[] = [
  {
    code: "A6",
    shortCm: 10.5,
    longCm: 14.8,
    dimensionsLabel: "10,5 × 14,8 cm",
    usageHint: "Logo dada / saku",
  },
  {
    code: "A5",
    shortCm: 14.8,
    longCm: 21.0,
    dimensionsLabel: "14,8 × 21 cm",
    usageHint: "Grafis sedang",
  },
  {
    code: "A4",
    shortCm: 21.0,
    longCm: 29.7,
    dimensionsLabel: "21 × 29,7 cm",
    usageHint: "Standar dada",
  },
  {
    code: "A3",
    shortCm: 29.7,
    longCm: 42.0,
    dimensionsLabel: "29,7 × 42 cm",
    usageHint: "Grafis besar",
  },
  {
    code: "A2",
    shortCm: 42.0,
    longCm: 59.4,
    dimensionsLabel: "42 × 59,4 cm",
    usageHint: "Full / Oversize",
  },
];

export interface DetectedPrintInfo {
  tier: DetectedPrintTier;
  tierLabel: string;
  widthCm: number;
  heightCm: number;
  spec: PrintSizeSpec | null;
  boundsPx: { x: number; y: number; w: number; h: number };
}

let measureCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!measureCtx) {
    const canvas = document.createElement("canvas");
    measureCtx = canvas.getContext("2d");
  }
  return measureCtx;
}

export function roundCm(val: number): number {
  return Math.round(val * 10) / 10;
}

export function formatCm(val: number): string {
  return roundCm(val).toFixed(1).replace(".", ",");
}

/**
 * Computes the axis-aligned bounding box of an element accounting for rotation.
 */
export function getRotatedElementBounds(
  el: CanvasElement,
  ctx?: CanvasRenderingContext2D | null
): { x: number; y: number; w: number; h: number } {
  const activeCtx = ctx ?? getMeasureContext();
  const base = activeCtx
    ? getElementBounds(activeCtx, el)
    : el.type === "image"
    ? { x: el.x, y: el.y, w: el.w, h: el.h }
    : { x: el.x, y: el.y, w: Math.max((el.content || " ").length * el.size * 0.55, 16), h: el.size * 1.15 };

  const rad = ((el.rotation || 0) * Math.PI) / 180;
  if (Math.abs(rad) < 0.0001) return base;

  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const rotW = base.w * cos + base.h * sin;
  const rotH = base.w * sin + base.h * cos;
  const cx = base.x + base.w / 2;
  const cy = base.y + base.h / 2;

  return {
    x: cx - rotW / 2,
    y: cy - rotH / 2,
    w: rotW,
    h: rotH,
  };
}

/**
 * Classifies physical width & height (in cm) into ISO print tiers A6..A2
 * regardless of portrait/landscape orientation.
 */
export function classifyDimensionsCm(
  widthCm: number,
  heightCm: number
): { tier: DetectedPrintTier; tierLabel: string; spec: PrintSizeSpec | null } {
  const minDim = Math.min(widthCm, heightCm);
  const maxDim = Math.max(widthCm, heightCm);
  const tolerance = 0.05;

  const matched = PRINT_SIZE_SPECS.find(
    (s) => minDim <= s.shortCm + tolerance && maxDim <= s.longCm + tolerance
  );

  if (matched) {
    return { tier: matched.code, tierLabel: matched.code, spec: matched };
  }
  return { tier: "OVER_A2", tierLabel: "> A2", spec: null };
}

function intersectWithArea(
  box: { x: number; y: number; w: number; h: number },
  area: PrintArea
): { x: number; y: number; w: number; h: number } | null {
  const left = Math.max(area.x, box.x);
  const top = Math.max(area.y, box.y);
  const right = Math.min(area.x + area.w, box.x + box.w);
  const bottom = Math.min(area.y + area.h, box.y + box.h);
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/**
 * Detects the print size (A6..A2) of a single selected element.
 */
export function detectElementPrintSize(
  el: CanvasElement,
  ctx?: CanvasRenderingContext2D | null
): DetectedPrintInfo {
  const box = getRotatedElementBounds(el, ctx);
  const widthCm = roundCm(box.w / PX_PER_CM);
  const heightCm = roundCm(box.h / PX_PER_CM);
  const classified = classifyDimensionsCm(widthCm, heightCm);

  return {
    ...classified,
    widthCm,
    heightCm,
    boundsPx: box,
  };
}

/**
 * Detects the combined print size (A6..A2) of all elements on a garment side,
 * clipped to the active print area. Returns null when no element is visible inside the area.
 */
export function detectSidePrintSize(
  elements: CanvasElement[],
  productType: ProductType,
  side: GarmentSide,
  ctx?: CanvasRenderingContext2D | null
): DetectedPrintInfo | null {
  if (elements.length === 0) return null;

  const area = getPrintArea(productType, side);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    const rotBox = getRotatedElementBounds(el, ctx);
    const visible = intersectWithArea(rotBox, area);
    if (!visible) continue;
    minX = Math.min(minX, visible.x);
    minY = Math.min(minY, visible.y);
    maxX = Math.max(maxX, visible.x + visible.w);
    maxY = Math.max(maxY, visible.y + visible.h);
  }

  if (!Number.isFinite(minX)) return null;

  const boundsPx = {
    x: minX,
    y: minY,
    w: maxX - minX,
    h: maxY - minY,
  };
  const widthCm = roundCm(boundsPx.w / PX_PER_CM);
  const heightCm = roundCm(boundsPx.h / PX_PER_CM);
  const classified = classifyDimensionsCm(widthCm, heightCm);

  return {
    ...classified,
    widthCm,
    heightCm,
    boundsPx,
  };
}

/**
 * Returns the maximum ISO tier (A6..A2) that fits inside a given print area.
 */
export function getMaxPrintTierForArea(productType: ProductType, side: GarmentSide): PrintSizeSpec {
  const area = getPrintArea(productType, side);
  const areaShortCm = Math.min(area.w, area.h) / PX_PER_CM;
  const areaLongCm = Math.max(area.w, area.h) / PX_PER_CM;

  let best = PRINT_SIZE_SPECS[0];
  for (const spec of PRINT_SIZE_SPECS) {
    if (spec.shortCm <= areaShortCm + 0.05 && spec.longCm <= areaLongCm + 0.05) {
      best = spec;
    }
  }
  return best;
}

/**
 * Checks whether a given ISO tier can physically fit in the current print area
 * (in either portrait or landscape orientation).
 */
export function canTierFitArea(spec: PrintSizeSpec, area: PrintArea): boolean {
  const areaWcm = area.w / PX_PER_CM;
  const areaHcm = area.h / PX_PER_CM;
  const fitsPortrait = spec.shortCm <= areaWcm + 0.05 && spec.longCm <= areaHcm + 0.05;
  const fitsLandscape = spec.longCm <= areaWcm + 0.05 && spec.shortCm <= areaHcm + 0.05;
  return fitsPortrait || fitsLandscape;
}

/**
 * Computes scaled dimensions (in px) for an element so it fits nicely inside
 * the chosen ISO tier (A6..A2) as well as the active print area.
 */
export function computeTargetElementSizeForTier(
  el: CanvasElement,
  spec: PrintSizeSpec,
  area: PrintArea,
  ctx?: CanvasRenderingContext2D | null
): { w?: number; h?: number; size?: number } {
  const activeCtx = ctx ?? getMeasureContext();
  const base = activeCtx
    ? getElementBounds(activeCtx, el)
    : el.type === "image"
    ? { x: el.x, y: el.y, w: el.w, h: el.h }
    : { x: el.x, y: el.y, w: 100, h: el.size * 1.15 };

  const isLandscape = base.w >= base.h;
  const tierMaxW = (isLandscape ? spec.longCm : spec.shortCm) * PX_PER_CM;
  const tierMaxH = (isLandscape ? spec.shortCm : spec.longCm) * PX_PER_CM;

  // Fill ~92% of the target ISO tier so rounding stays strictly inside that tier,
  // and clamp to the garment's printable area.
  const targetMaxW = Math.min(tierMaxW * 0.92, area.w);
  const targetMaxH = Math.min(tierMaxH * 0.92, area.h);

  if (el.type === "image") {
    const ratio = el.aspectRatio || base.w / (base.h || 1) || 1;
    let w = targetMaxW;
    let h = w / ratio;
    if (h > targetMaxH) {
      h = targetMaxH;
      w = h * ratio;
    }
    return {
      w: Math.max(24, Math.round(w)),
      h: Math.max(20, Math.round(h)),
    };
  }

  // Text element: scale font size proportionally
  const currentW = Math.max(base.w, 1);
  const currentH = Math.max(base.h, 1);
  const scaleFactor = Math.min(targetMaxW / currentW, targetMaxH / currentH);
  const nextSize = Math.max(12, Math.min(96, Math.round(el.size * scaleFactor)));
  return { size: nextSize };
}
