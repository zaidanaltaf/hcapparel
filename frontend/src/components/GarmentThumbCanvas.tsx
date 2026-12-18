import React, { useEffect, useRef } from "react";
import { GarmentSide, ProductType } from "../types";
import { drawGarment } from "../utils/garmentCanvas";

interface GarmentThumbCanvasProps {
  productType: ProductType;
  side?: GarmentSide;
  color: string;
  materialCode: string;
  fit: number;
  width?: number;
  height?: number;
  className?: string;
}

export const GarmentThumbCanvas: React.FC<GarmentThumbCanvasProps> = ({
  productType,
  side = "front",
  color,
  materialCode,
  fit,
  width = 220,
  height = 286,
  className,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    drawGarment(ctx, {
      productType,
      side,
      color,
      materialCode,
      fit,
      W: cv.width,
      H: cv.height,
    });
  }, [productType, side, color, materialCode, fit, width, height]);

  return <canvas ref={ref} width={width} height={height} className={className} />;
};
