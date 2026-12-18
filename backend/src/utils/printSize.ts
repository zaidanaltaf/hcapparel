import { PRINT_SIZE_FEES } from "../config";

export const PX_PER_CM = 3.8;

export type DetectedPrintTier = "A6" | "A5" | "A4" | "A3" | "A2" | "OVER_A2";

const PRINT_SIZE_SPECS: Array<{ code: DetectedPrintTier; shortCm: number; longCm: number }> = [
  { code: "A6", shortCm: 10.5, longCm: 14.8 },
  { code: "A5", shortCm: 14.8, longCm: 21.0 },
  { code: "A4", shortCm: 21.0, longCm: 29.7 },
  { code: "A3", shortCm: 29.7, longCm: 42.0 },
  { code: "A2", shortCm: 42.0, longCm: 59.4 },
];

export interface PrintableElementInput {
  type: "text" | "image";
  content?: string;
  size?: number;
  w?: number;
  h?: number;
  rotation?: number;
}

function roundCm(val: number): number {
  return Math.round(val * 10) / 10;
}

export function classifyDimensionsCm(widthCm: number, heightCm: number): DetectedPrintTier {
  const minDim = Math.min(widthCm, heightCm);
  const maxDim = Math.max(widthCm, heightCm);
  const tolerance = 0.05;

  const matched = PRINT_SIZE_SPECS.find(
    (s) => minDim <= s.shortCm + tolerance && maxDim <= s.longCm + tolerance
  );
  return matched ? matched.code : "OVER_A2";
}

export function detectElementPrintTier(el: PrintableElementInput): DetectedPrintTier {
  let baseW = 24;
  let baseH = 20;

  if (el.type === "image") {
    baseW = Math.max(Number(el.w) || 24, 1);
    baseH = Math.max(Number(el.h) || 20, 1);
  } else {
    const fontSize = Math.max(12, Math.min(96, Number(el.size) || 32));
    const charCount = Math.max((el.content || " ").length, 1);
    baseH = fontSize * 1.15;

    const minPlausibleW = fontSize * 0.3;
    const maxPlausibleW = charCount * fontSize * 1.25;
    if (typeof el.w === "number" && Number.isFinite(el.w) && el.w >= minPlausibleW) {
      baseW = Math.min(el.w, maxPlausibleW);
    } else {
      baseW = Math.max(charCount * fontSize * 0.55, 16);
    }
  }

  const rad = ((Number(el.rotation) || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const rotW = Math.abs(rad) < 0.0001 ? baseW : baseW * cos + baseH * sin;
  const rotH = Math.abs(rad) < 0.0001 ? baseH : baseW * sin + baseH * cos;

  const widthCm = roundCm(rotW / PX_PER_CM);
  const heightCm = roundCm(rotH / PX_PER_CM);
  return classifyDimensionsCm(widthCm, heightCm);
}

export function getElementPrintFee(
  el: PrintableElementInput,
  fees: Record<string, number> = PRINT_SIZE_FEES
): number {
  const tier = detectElementPrintTier(el);
  return fees[tier] ?? fees.A2 ?? 25000;
}
