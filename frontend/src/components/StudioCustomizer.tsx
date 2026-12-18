import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  ArrowDown,
  ArrowUp,
  Bookmark,
  Download,
  Eye,
  FolderOpen,
  ImagePlus,
  Pencil,
  Redo2,
  RotateCcw,
  Ruler,
  ShoppingBag,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import {
  CanvasElement,
  CatalogResponse,
  DesignDraft,
  GarmentDesign,
  GarmentSide,
  ImageElement,
  Product,
  ProductType,
  TextElement,
} from "../types";
import {
  BASE_H,
  BASE_W,
  canvasToDesignCoords,
  drawCanvasElement,
  drawGarment,
  getElementBounds,
  getPrintArea,
  preloadImages,
  renderGarmentSnapshot,
  renderPrintOnlySheet,
} from "../utils/garmentCanvas";
import {
  DEFAULT_PRINT_SIZE_FEES,
  PRINT_SIZE_SPECS,
  PrintSizeSpec,
  canTierFitArea,
  computeTargetElementSizeForTier,
  detectElementPrintSize,
  detectSidePrintSize,
  formatCm,
  getElementPrintFee,
  getMaxPrintTierForArea,
  getPrintTierFee,
  serializeElementWithBounds,
} from "../utils/printSize";
import { contrastText, formatRupiah } from "../utils/format";
import { apiRequest } from "../utils/api";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { SizeChartModal } from "./SizeChartModal";

export interface StudioPreset {
  productType: ProductType;
  fit: number;
  color: string;
  materialCode: string;
  key: number;
}

interface StudioCustomizerProps {
  catalog: CatalogResponse;
  preset: StudioPreset | null;
}

interface DragState {
  mode: "move" | "resize";
  elId: string;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  origSize?: number;
  origW?: number;
  origH?: number;
}

export const StudioCustomizer: React.FC<StudioCustomizerProps> = ({ catalog, preset }) => {
  const { addItem } = useCart();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [productType, setProductType] = useState<ProductType>("tshirt");
  const [fit, setFit] = useState<number>(1.0);
  const [color, setColor] = useState<string>("#19170F");
  const [materialCode, setMaterialCode] = useState<string>("combed30s");
  const [size, setSize] = useState<string>("M");
  const [qty, setQty] = useState<number>(1);
  const [activeSide, setActiveSide] = useState<GarmentSide>("front");
  const [mode, setMode] = useState<"edit" | "preview">("edit");

  const [design, setDesign] = useState<GarmentDesign>({ front: [], back: [] });
  const [history, setHistory] = useState<GarmentDesign[]>([]);
  const [future, setFuture] = useState<GarmentDesign[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [drafts, setDrafts] = useState<DesignDraft[]>([]);
  const [savingCart, setSavingCart] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const dragRef = useRef<DragState | null>(null);
  const preDragSnapshotRef = useRef<GarmentDesign | null>(null);

  // Filter compatible materials for the active productType
  const compatibleMaterials = useMemo(() => {
    const filtered = catalog.materials.filter((m) =>
      m.supportedTypes.split(",").includes(productType)
    );
    return filtered.length > 0 ? filtered : catalog.materials;
  }, [catalog.materials, productType]);

  // Apply preset from Catalog click
  useEffect(() => {
    if (!preset) return;
    setProductType(preset.productType);
    setFit(preset.fit);
    setColor(preset.color);
    setMaterialCode(preset.materialCode);
    setSelectedId(null);
  }, [preset]);

  // Ensure materialCode stays valid when switching between Kaos and Hoodie
  useEffect(() => {
    if (!compatibleMaterials.some((m) => m.code === materialCode)) {
      if (compatibleMaterials[0]) {
        setMaterialCode(compatibleMaterials[0].code);
      }
    }
  }, [compatibleMaterials, materialCode]);

  const activeElements = design[activeSide];
  const selectedEl = useMemo(
    () => activeElements.find((e) => e.id === selectedId) || null,
    [activeElements, selectedId]
  );

  const frontPrintDetection = useMemo(
    () => detectSidePrintSize(design.front, productType, "front"),
    [design.front, productType]
  );
  const backPrintDetection = useMemo(
    () => detectSidePrintSize(design.back, productType, "back"),
    [design.back, productType]
  );
  const activePrintDetection =
    activeSide === "front" ? frontPrintDetection : backPrintDetection;
  const maxAreaTier = useMemo(
    () => getMaxPrintTierForArea(productType, activeSide),
    [productType, activeSide]
  );
  const selectedElDetection = useMemo(
    () => (selectedEl ? detectElementPrintSize(selectedEl) : null),
    [selectedEl]
  );

  // Load saved drafts for logged-in user
  const fetchDrafts = useCallback(async () => {
    if (!user) {
      setDrafts([]);
      return;
    }
    try {
      const res = await apiRequest<{ drafts: DesignDraft[] }>("/drafts");
      setDrafts(res.drafts);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    fetchDrafts();
  }, [fetchDrafts]);

  // Helper to commit design change with undo history
  const commitDesign = useCallback(
    (updater: (prev: GarmentDesign) => GarmentDesign, recordHistory = true) => {
      setDesign((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setHistory((h) => [...h.slice(-24), prev]);
          setFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = () => {
    if (history.length === 0) return;
    const prevDesign = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [design, ...f]);
    setDesign(prevDesign);
    setSelectedId(null);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const nextDesign = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, design]);
    setDesign(nextDesign);
    setSelectedId(null);
  };

  // Preload image elements into cache & render canvas
  const drawStage = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, cv.width, cv.height);
    drawGarment(ctx, {
      productType,
      side: activeSide,
      color,
      materialCode,
      fit,
      W: cv.width,
      H: cv.height,
    });

    const area = getPrintArea(productType, activeSide);
    const fitScale = fit > 1.03 ? 1.03 : 0.95;

    ctx.save();
    ctx.translate(BASE_W / 2, BASE_H / 2);
    ctx.scale(fitScale, fitScale);
    ctx.translate(-BASE_W / 2, -BASE_H / 2);

    // Clipped elements inside print area
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.x, area.y, area.w, area.h);
    ctx.clip();
    for (const el of activeElements) {
      drawCanvasElement(ctx, el, imageCacheRef.current);
    }
    ctx.restore();

    // Dashed print area guide in edit mode
    if (mode === "edit") {
      const sideDetection = detectSidePrintSize(activeElements, productType, activeSide, ctx);
      ctx.save();
      ctx.strokeStyle = "rgba(47,75,143,0.6)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(area.x, area.y, area.w, area.h);
      ctx.fillStyle = "rgba(47,75,143,0.85)";
      ctx.font = "bold 9px 'Space Mono', monospace";
      const sideLabel = activeSide === "front" ? "DEPAN" : "BELAKANG";
      const areaLabel = sideDetection
        ? `AREA CETAK (${sideLabel}) · ${sideDetection.tierLabel} (${formatCm(sideDetection.widthCm)}×${formatCm(sideDetection.heightCm)} cm)`
        : `AREA CETAK (${sideLabel})`;
      ctx.fillText(areaLabel, area.x + 4, area.y - 6);

      if (sideDetection && activeElements.length > 1) {
        const b = sideDetection.boundsPx;
        ctx.strokeStyle = "rgba(217, 164, 65, 0.85)";
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.25;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
      }
      ctx.restore();
    }

    // Selection bounding box & handles
    if (mode === "edit" && selectedId) {
      const sel = activeElements.find((e) => e.id === selectedId);
      if (sel) {
        const b = getElementBounds(ctx, sel);
        ctx.save();
        ctx.strokeStyle = "#2F4B8F";
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
        ctx.setLineDash([]);

        // Resize handle (bottom-right)
        ctx.fillStyle = "#2F4B8F";
        ctx.fillRect(b.x + b.w - 3, b.y + b.h - 3, 12, 12);

        // Delete handle (top-right)
        ctx.beginPath();
        ctx.arc(b.x + b.w + 4, b.y - 4, 9, 0, Math.PI * 2);
        ctx.fillStyle = "#B23A2E";
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "bold 11px 'Space Grotesk'";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("×", b.x + b.w + 4, b.y - 4);
        ctx.restore();
      }
    }

    ctx.restore();
  }, [activeElements, activeSide, color, fit, materialCode, mode, productType, selectedId]);

  useEffect(() => {
    let cancelled = false;
    const allEls = [...design.front, ...design.back];
    preloadImages(allEls).then((cache) => {
      if (cancelled) return;
      imageCacheRef.current = cache;
      drawStage();
    });
    return () => {
      cancelled = true;
    };
  }, [design, drawStage]);

  useEffect(() => {
    drawStage();
  }, [drawStage]);

  // Pointer helpers
  const getDesignPointer = (evt: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current!;
    const rect = cv.getBoundingClientRect();
    const px = ((evt.clientX - rect.left) * cv.width) / rect.width;
    const py = ((evt.clientY - rect.top) * cv.height) / rect.height;
    return canvasToDesignCoords(px, py, fit);
  };

  const handlePointerDown = (evt: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== "edit") return;
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;

    cv.setPointerCapture(evt.pointerId);
    const pos = getDesignPointer(evt);

    // Check selected element handles first
    if (selectedEl) {
      const b = getElementBounds(ctx, selectedEl);
      const dxDel = pos.x - (b.x + b.w + 4);
      const dyDel = pos.y - (b.y - 4);
      if (Math.hypot(dxDel, dyDel) <= 12) {
        commitDesign((prev) => ({
          ...prev,
          [activeSide]: prev[activeSide].filter((e) => e.id !== selectedEl.id),
        }));
        setSelectedId(null);
        return;
      }

      if (
        pos.x >= b.x + b.w - 6 &&
        pos.x <= b.x + b.w + 14 &&
        pos.y >= b.y + b.h - 6 &&
        pos.y <= b.y + b.h + 14
      ) {
        preDragSnapshotRef.current = design;
        dragRef.current = {
          mode: "resize",
          elId: selectedEl.id,
          startX: pos.x,
          startY: pos.y,
          origX: selectedEl.x,
          origY: selectedEl.y,
          origSize: selectedEl.type === "text" ? selectedEl.size : undefined,
          origW: selectedEl.type === "image" ? selectedEl.w : undefined,
          origH: selectedEl.type === "image" ? selectedEl.h : undefined,
        };
        return;
      }
    }

    // Hit test elements top-to-bottom
    for (let i = activeElements.length - 1; i >= 0; i--) {
      const el = activeElements[i];
      const b = getElementBounds(ctx, el);
      if (pos.x >= b.x - 4 && pos.x <= b.x + b.w + 4 && pos.y >= b.y - 4 && pos.y <= b.y + b.h + 4) {
        setSelectedId(el.id);
        preDragSnapshotRef.current = design;
        dragRef.current = {
          mode: "move",
          elId: el.id,
          startX: pos.x,
          startY: pos.y,
          origX: el.x,
          origY: el.y,
        };
        return;
      }
    }

    setSelectedId(null);
  };

  const handlePointerMove = (evt: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const pos = getDesignPointer(evt);
    const dx = pos.x - d.startX;
    const dy = pos.y - d.startY;
    const area = getPrintArea(productType, activeSide);

    setDesign((prev) => ({
      ...prev,
      [activeSide]: prev[activeSide].map((el) => {
        if (el.id !== d.elId) return el;
        if (d.mode === "move") {
          const clampedX = Math.max(area.x - 40, Math.min(area.x + area.w - 10, d.origX + dx));
          const clampedY = Math.max(area.y - 25, Math.min(area.y + area.h - 10, d.origY + dy));
          return { ...el, x: Math.round(clampedX), y: Math.round(clampedY) };
        }
        if (el.type === "text" && d.origSize !== undefined) {
          const delta = Math.abs(dx) > Math.abs(dy) ? dx * 0.5 : dy;
          const nextSize = Math.max(12, Math.min(96, Math.round(d.origSize + delta)));
          return { ...el, size: nextSize };
        }
        if (el.type === "image" && d.origW !== undefined && d.origH !== undefined) {
          // Lock aspect ratio during corner drag
          const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy * el.aspectRatio;
          const nextW = Math.max(24, Math.min(area.w + 20, Math.round(d.origW + delta)));
          const nextH = Math.max(20, Math.round(nextW / (el.aspectRatio || 1)));
          return { ...el, w: nextW, h: nextH };
        }
        return el;
      }),
    }));
  };

  const handlePointerUp = () => {
    if (dragRef.current && preDragSnapshotRef.current) {
      const before = preDragSnapshotRef.current;
      if (JSON.stringify(before) !== JSON.stringify(design)) {
        setHistory((h) => [...h.slice(-24), before]);
        setFuture([]);
      }
    }
    dragRef.current = null;
    preDragSnapshotRef.current = null;
  };

  // Element creation & modification
  const addTextElement = () => {
    const area = getPrintArea(productType, activeSide);
    const id = `el-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newEl: TextElement = {
      id,
      type: "text",
      content: "HC STUDIO",
      font: "'Anton', sans-serif",
      size: 32,
      weight: "400",
      color: contrastText(color),
      x: Math.round(area.x + 18),
      y: Math.round(area.y + area.h / 2 - 20),
      rotation: 0,
    };
    commitDesign((prev) => ({
      ...prev,
      [activeSide]: [...prev[activeSide], newEl],
    }));
    setSelectedId(id);
    setMode("edit");
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      let finalUrl = dataUrl;

      // Upload image to backend for persistent URL if reachable
      try {
        const fd = new FormData();
        fd.append("file", file);
        const uploaded = await apiRequest<{ url: string }>("/upload/design-image", {
          method: "POST",
          body: fd,
        });
        finalUrl = uploaded.url;
      } catch {
        // Fallback to local DataURL
      }

      const img = new Image();
      img.onload = () => {
        const area = getPrintArea(productType, activeSide);
        const ratio = img.naturalWidth / (img.naturalHeight || 1);
        let w = Math.min(115, area.w * 0.72);
        let h = w / ratio;
        if (h > area.h * 0.72) {
          h = area.h * 0.72;
          w = h * ratio;
        }
        const id = `el-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const newEl: ImageElement = {
          id,
          type: "image",
          imgSrc: finalUrl,
          x: Math.round(area.x + (area.w - w) / 2),
          y: Math.round(area.y + (area.h - h) / 2),
          w: Math.round(w),
          h: Math.round(h),
          aspectRatio: ratio,
          rotation: 0,
        };
        commitDesign((prev) => ({
          ...prev,
          [activeSide]: [...prev[activeSide], newEl],
        }));
        setSelectedId(id);
        setMode("edit");
        showToast("Gambar berhasil ditambahkan ke area cetak.");
      };
      img.src = finalUrl;
    };
    reader.readAsDataURL(file);
  };

  const updateSelected = (patch: Partial<TextElement> | Partial<ImageElement>) => {
    if (!selectedId) return;
    setDesign((prev) => ({
      ...prev,
      [activeSide]: prev[activeSide].map((el) =>
        el.id === selectedId ? ({ ...el, ...patch } as CanvasElement) : el
      ),
    }));
  };

  const centerSelected = (axis: "horizontal" | "both") => {
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d");
    if (!selectedEl || !ctx) return;
    const b = getElementBounds(ctx, selectedEl);
    const area = getPrintArea(productType, activeSide);
    const nextX = Math.round(area.x + (area.w - b.w) / 2);
    const nextY = axis === "both" ? Math.round(area.y + (area.h - b.h) / 2) : selectedEl.y;
    commitDesign((prev) => ({
      ...prev,
      [activeSide]: prev[activeSide].map((el) =>
        el.id === selectedEl.id ? { ...el, x: nextX, y: nextY } : el
      ),
    }));
  };

  const applyTierPresetToSelected = (spec: PrintSizeSpec) => {
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d") ?? null;
    if (!selectedEl) return;
    const area = getPrintArea(productType, activeSide);
    if (!canTierFitArea(spec, area)) return;

    const patch = computeTargetElementSizeForTier(selectedEl, spec, area, ctx);
    commitDesign((prev) => ({
      ...prev,
      [activeSide]: prev[activeSide].map((el) => {
        if (el.id !== selectedEl.id) return el;
        const updated = { ...el, ...patch } as CanvasElement;
        const bounds = ctx ? getElementBounds(ctx, updated) : null;
        const elW = updated.type === "image" ? updated.w : bounds?.w ?? 40;
        const elH = updated.type === "image" ? updated.h : bounds?.h ?? 24;
        const clampedX = Math.max(area.x, Math.min(area.x + area.w - elW, updated.x));
        const clampedY = Math.max(area.y, Math.min(area.y + area.h - elH, updated.y));
        return { ...updated, x: Math.round(clampedX), y: Math.round(clampedY) };
      }),
    }));
  };

  const moveLayerOrder = (id: string, dir: "up" | "down") => {
    commitDesign((prev) => {
      const list = [...prev[activeSide]];
      const idx = list.findIndex((e) => e.id === id);
      if (idx === -1) return prev;
      const target = dir === "up" ? idx + 1 : idx - 1;
      if (target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, [activeSide]: list };
    });
  };

  const deleteLayer = (id: string) => {
    commitDesign((prev) => ({
      ...prev,
      [activeSide]: prev[activeSide].filter((e) => e.id !== id),
    }));
    if (selectedId === id) setSelectedId(null);
  };

  // Pricing computation matching backend formula
  const pricing = useMemo(() => {
    const matchedProd: Product | undefined =
      catalog.products.find(
        (p) => p.productType === productType && Math.abs(p.fit - fit) < 0.02
      ) || catalog.products.find((p) => p.productType === productType);
    const prodBase = matchedProd
      ? matchedProd.basePrice
      : productType === "hoodie"
      ? 185000
      : 95000;

    const matchedMat =
      catalog.materials.find((m) => m.code === materialCode) || catalog.materials[0];
    const matFee = matchedMat ? matchedMat.extraPrice : 0;
    const base = prodBase + matFee;
    const sizeFee = catalog.sizeFees[size] || 0;
    const printSizeFees = catalog.printSizeFees || DEFAULT_PRINT_SIZE_FEES;

    let elFee = 0;
    for (const el of [...design.front, ...design.back]) {
      elFee += getElementPrintFee(el, printSizeFees);
    }

    const unitPrice = base + sizeFee + elFee;
    return {
      productName: matchedProd
        ? matchedProd.name
        : `${productType === "hoodie" ? "Hoodie" : "Kaos"} ${fit > 1.03 ? "Oversize" : "Reguler"}`,
      materialLabel: matchedMat ? matchedMat.label : materialCode,
      base,
      sizeFee,
      elFee,
      unitPrice,
      total: unitPrice * qty,
    };
  }, [catalog, design, fit, materialCode, productType, qty, size]);

  const handleDownloadPreview = async () => {
    const dataUrl = await renderGarmentSnapshot(
      { productType, side: activeSide, color, materialCode, fit },
      design[activeSide],
      600,
      780
    );
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `HC-Apparel-${productType}-${activeSide}.png`;
    a.click();
    showToast("Pratinjau desain berhasil diunduh.");
  };

  const handleAddToCart = async () => {
    setSavingCart(true);
    try {
      const [frontPreviewDataUrl, backPreviewDataUrl, frontPrintDataUrl, backPrintDataUrl] =
        await Promise.all([
          renderGarmentSnapshot(
            { productType, side: "front", color, materialCode, fit },
            design.front,
            320,
            416
          ),
          renderGarmentSnapshot(
            { productType, side: "back", color, materialCode, fit },
            design.back,
            320,
            416
          ),
          renderPrintOnlySheet(productType, "front", design.front),
          renderPrintOnlySheet(productType, "back", design.back),
        ]);

      const colorName =
        catalog.colors.find((c) => c.hex.toUpperCase() === color.toUpperCase())?.name || color;

      const ctx = canvasRef.current?.getContext("2d") ?? null;
      const serializedDesign: GarmentDesign = {
        front: design.front.map((el) => serializeElementWithBounds(el, ctx)),
        back: design.back.map((el) => serializeElementWithBounds(el, ctx)),
      };

      addItem({
        cid: `cart-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        productType,
        productName: pricing.productName,
        fit,
        fitLabel: fit > 1.03 ? "Oversize" : "Reguler",
        color,
        colorName,
        materialCode,
        materialLabel: pricing.materialLabel,
        size,
        qty,
        unitPrice: pricing.unitPrice,
        lineTotal: pricing.total,
        design: serializedDesign,
        frontPreviewDataUrl,
        backPreviewDataUrl,
        frontPrintDataUrl,
        backPrintDataUrl,
      });
      showToast("Desain ditambahkan ke keranjang.");
    } finally {
      setSavingCart(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!user) {
      showToast("Masuk akun terlebih dahulu untuk menyimpan draft desain.");
      return;
    }
    const title = window.prompt("Beri nama draft desain ini:", `${pricing.productName} Custom`);
    if (!title) return;

    setSavingDraft(true);
    try {
      const [frontPreviewDataUrl, backPreviewDataUrl] = await Promise.all([
        renderGarmentSnapshot(
          { productType, side: "front", color, materialCode, fit },
          design.front,
          280,
          364
        ),
        renderGarmentSnapshot(
          { productType, side: "back", color, materialCode, fit },
          design.back,
          280,
          364
        ),
      ]);
      await apiRequest("/drafts", {
        method: "POST",
        body: JSON.stringify({
          title,
          productType,
          fit,
          color,
          materialCode,
          size,
          design,
          frontPreviewDataUrl,
          backPreviewDataUrl,
        }),
      });
      await fetchDrafts();
      showToast("Draft desain tersimpan ke akunmu.");
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSavingDraft(false);
    }
  };

  const loadDraft = (draft: DesignDraft) => {
    try {
      const parsed = JSON.parse(draft.designJson) as GarmentDesign;
      setProductType(draft.productType);
      setFit(draft.fit);
      setColor(draft.color);
      setMaterialCode(draft.materialCode);
      setSize(draft.size);
      setDesign({
        front: Array.isArray(parsed.front) ? parsed.front : [],
        back: Array.isArray(parsed.back) ? parsed.back : [],
      });
      setSelectedId(null);
      setDraftsOpen(false);
      showToast(`Draft "${draft.title}" dimuat.`);
    } catch {
      showToast("Gagal membaca data draft.");
    }
  };

  const deleteDraft = async (id: number) => {
    try {
      await apiRequest(`/drafts/${id}`, { method: "DELETE" });
      setDrafts((prev) => prev.filter((d) => d.id !== id));
      showToast("Draft dihapus.");
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  return (
    <section id="studio" className="studio">
      <div className="wrap">
        <div className="sec-head">
          <h2>Ruang Kustomisasi</h2>
          <p className="desc">
            Atur model, potongan, warna &amp; bahan, lalu desain sisi depan maupun belakang secara real-time.
          </p>
        </div>

        <div className="studio-grid">
          {/* LEFT PANEL: Product & Layers */}
          <div>
            <div className="panel">
              <h4>
                Produk Dasar
                <button
                  type="button"
                  className="btn small btn-ghost"
                  onClick={() => setSizeChartOpen(true)}
                  style={{ padding: "4px 8px" }}
                >
                  <Ruler size={12} /> Size Chart
                </button>
              </h4>

              <div className="field">
                <div className="seg">
                  <button
                    type="button"
                    className={productType === "tshirt" ? "active" : ""}
                    onClick={() => setProductType("tshirt")}
                  >
                    Kaos
                  </button>
                  <button
                    type="button"
                    className={productType === "hoodie" ? "active" : ""}
                    onClick={() => setProductType("hoodie")}
                  >
                    Hoodie
                  </button>
                </div>
              </div>

              <div className="field">
                <label htmlFor="fitSelect">Potongan</label>
                <select
                  id="fitSelect"
                  value={fit > 1.03 ? "1.08" : "1"}
                  onChange={(e) => setFit(parseFloat(e.target.value))}
                >
                  <option value="1">Reguler</option>
                  <option value="1.08">Oversize</option>
                </select>
              </div>

              <div className="field">
                <label>
                  <span>Warna Dasar</span>
                  <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)" }}>
                    {catalog.colors.find((c) => c.hex.toUpperCase() === color.toUpperCase())?.name || color}
                  </span>
                </label>
                <div className="swatch-row">
                  {catalog.colors.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      className={`swatch-dot${c.hex.toUpperCase() === color.toUpperCase() ? " active" : ""}`}
                      style={{ background: c.hex }}
                      aria-label={c.name}
                      title={c.name}
                      onClick={() => setColor(c.hex)}
                    />
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="materialSelect">Jenis Bahan</label>
                <select
                  id="materialSelect"
                  value={materialCode}
                  onChange={(e) => setMaterialCode(e.target.value)}
                >
                  {compatibleMaterials.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.label} {m.extraPrice > 0 ? `(+${formatRupiah(m.extraPrice)})` : "(Standar)"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>Ukuran</label>
                <div className="size-row">
                  {catalog.sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`size-btn${size === s ? " active" : ""}`}
                      onClick={() => setSize(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Jumlah</label>
                <div className="qty-row">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>
                    −
                  </button>
                  <span className="val">{qty}</span>
                  <button type="button" onClick={() => setQty((q) => Math.min(99, q + 1))}>
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="panel">
              <h4>
                Elemen ({activeSide === "front" ? "Depan" : "Belakang"})
                <span className="mono">{activeElements.length}</span>
              </h4>
              {activeElements.length === 0 ? (
                <p className="empty-note">Belum ada teks atau gambar di sisi ini.</p>
              ) : (
                <div className="layer-list">
                  {[...activeElements].reverse().map((el) => (
                    <div
                      key={el.id}
                      className={`layer-item${el.id === selectedId ? " selected" : ""}`}
                      onClick={() => setSelectedId(el.id)}
                    >
                      <span className="lname">
                        {el.type === "text" ? `🅣 ${el.content || "(kosong)"}` : "🖼 Gambar/Logo"}
                      </span>
                      <div className="lactions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          title="Naikkan layer"
                          onClick={() => moveLayerOrder(el.id, "up")}
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          title="Turunkan layer"
                          onClick={() => moveLayerOrder(el.id, "down")}
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          className="del"
                          title="Hapus layer"
                          onClick={() => deleteLayer(el.id)}
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* CENTER STAGE: Canvas & Toolbar */}
          <div className="stage-wrap">
            <div className="side-tabs" role="tablist" aria-label="Pilih sisi pakaian">
              <button
                type="button"
                className={activeSide === "front" ? "active" : ""}
                onClick={() => {
                  setActiveSide("front");
                  setSelectedId(null);
                }}
              >
                Sisi Depan ({design.front.length})
              </button>
              <button
                type="button"
                className={activeSide === "back" ? "active" : ""}
                onClick={() => {
                  setActiveSide("back");
                  setSelectedId(null);
                }}
              >
                Sisi Belakang ({design.back.length})
              </button>
            </div>

            <div className="stage-toolbar">
              <button type="button" onClick={addTextElement}>
                <Type size={14} /> Tambah Teks
              </button>
              <button type="button" onClick={() => fileInputRef.current?.click()}>
                <ImagePlus size={14} /> Unggah Gambar
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleImageFile}
              />
              <button type="button" disabled={history.length === 0} onClick={handleUndo} title="Undo">
                <Undo2 size={14} />
              </button>
              <button type="button" disabled={future.length === 0} onClick={handleRedo} title="Redo">
                <Redo2 size={14} />
              </button>
              <button
                type="button"
                className={mode === "preview" ? "mode-active" : ""}
                onClick={() => setMode((m) => (m === "edit" ? "preview" : "edit"))}
              >
                {mode === "preview" ? <Pencil size={14} /> : <Eye size={14} />}
                {mode === "preview" ? "Mode Edit" : "Pratinjau"}
              </button>
              <button type="button" onClick={handleDownloadPreview} title="Unduh gambar pratinjau">
                <Download size={14} />
              </button>
            </div>

            <div className="stage-canvas-holder">
              <canvas
                ref={canvasRef}
                width={BASE_W}
                height={BASE_H}
                className="design-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              />
            </div>

            <div className="print-detector" aria-live="polite">
              <div className="print-detector-head">
                <span>Deteksi Ukuran Desain ({activeSide === "front" ? "Depan" : "Belakang"})</span>
                <span className="mono">
                  {activePrintDetection
                    ? `${formatCm(activePrintDetection.widthCm)} × ${formatCm(activePrintDetection.heightCm)} cm`
                    : `Maks. ${maxAreaTier.code}`}
                </span>
              </div>
              <div className="print-tier-row">
                {PRINT_SIZE_SPECS.map((spec) => {
                  const area = getPrintArea(productType, activeSide);
                  const fitsArea = canTierFitArea(spec, area);
                  const isDetected = activePrintDetection?.tier === spec.code;
                  const tierFee = getPrintTierFee(spec.code, catalog.printSizeFees);
                  return (
                    <div
                      key={spec.code}
                      className={`print-tier-pill${isDetected ? " active" : ""}${!fitsArea ? " unavailable" : ""}`}
                      title={`${spec.code}: ${spec.dimensionsLabel} (${spec.usageHint}) · +${formatRupiah(tierFee)}${
                        !fitsArea ? " — melebihi area cetak sisi ini" : ""
                      }`}
                    >
                      <strong>{spec.code}</strong>
                      <span>{spec.dimensionsLabel}</span>
                      <span className="tier-fee">+{formatRupiah(tierFee)}</span>
                    </div>
                  );
                })}
              </div>
              <div className="print-detector-foot">
                {activePrintDetection ? (
                  activePrintDetection.spec ? (
                    <>
                      Terdeteksi: <strong>{activePrintDetection.tierLabel}</strong> ({activePrintDetection.spec.usageHint} · maks. {activePrintDetection.spec.dimensionsLabel})
                    </>
                  ) : (
                    <>
                      Terdeteksi: <strong>&gt; A2</strong> (melebihi batas standar A2 42 × 59,4 cm)
                    </>
                  )
                ) : (
                  <>
                    Tambahkan teks atau gambar untuk mendeteksi ukuran desain (A6–A2). Maks. area ini:{" "}
                    <strong>{maxAreaTier.code}</strong>.
                  </>
                )}
              </div>
            </div>

            <p className="stage-hint">
              Klik elemen untuk memilih, seret untuk memindahkan, tarik kotak biru untuk memperbesar (rasio terjaga). Area putus-putus = area cetak DTF.
            </p>
          </div>

          {/* RIGHT PANEL: Element Editor & Price */}
          <div>
            <div className="panel">
              <h4>
                Pengaturan Elemen
                {selectedEl && (
                  <button
                    type="button"
                    className="btn small btn-ghost"
                    style={{ padding: "4px 8px", color: "var(--stitch)", borderColor: "var(--stitch)" }}
                    onClick={() => deleteLayer(selectedEl.id)}
                  >
                    <Trash2 size={12} /> Hapus
                  </button>
                )}
              </h4>

              {!selectedEl ? (
                <p className="empty-note">
                  Pilih atau tambahkan teks/gambar di kanvas untuk mengatur gaya, posisi, dan rotasi.
                </p>
              ) : (
                <div className="text-editor">
                  {selectedElDetection && (
                    <div className="el-size-detect">
                      <span>
                        Ukuran Elemen:{" "}
                        <strong className="mono">
                          {formatCm(selectedElDetection.widthCm)} × {formatCm(selectedElDetection.heightCm)} cm
                        </strong>
                      </span>
                      <span className="tier-badge mono">
                        {selectedElDetection.tierLabel} · +{formatRupiah(
                          getPrintTierFee(selectedElDetection.tier, catalog.printSizeFees)
                        )}
                      </span>
                    </div>
                  )}

                  {selectedEl.type === "text" ? (
                    <>
                      <div className="field">
                        <label htmlFor="textContent">Isi Teks</label>
                        <input
                          id="textContent"
                          type="text"
                          maxLength={60}
                          value={selectedEl.content}
                          onChange={(e) => updateSelected({ content: e.target.value })}
                          placeholder="Tulis teks desain..."
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="fontSelect">Jenis Huruf</label>
                        <select
                          id="fontSelect"
                          value={selectedEl.font}
                          onChange={(e) => updateSelected({ font: e.target.value })}
                        >
                          <option value="'Anton', sans-serif">Anton — Poster</option>
                          <option value="'Space Grotesk', sans-serif">Space Grotesk — Modern</option>
                          <option value="'Space Mono', monospace">Space Mono — Mono</option>
                        </select>
                      </div>
                      <div className="field">
                        <label>
                          <span>Ukuran Teks</span>
                          <span className="mono">{selectedEl.size}px</span>
                        </label>
                        <input
                          type="range"
                          min={12}
                          max={96}
                          value={selectedEl.size}
                          onChange={(e) => updateSelected({ size: Number(e.target.value) })}
                        />
                      </div>
                      <div className="field">
                        <label>Warna Teks</label>
                        <div className="color-input-row">
                          <input
                            type="color"
                            value={selectedEl.color}
                            onChange={(e) => updateSelected({ color: e.target.value })}
                          />
                          <span className="mono">{selectedEl.color.toUpperCase()}</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="field">
                      <label>
                        <span>Lebar Gambar</span>
                        <span className="mono">{selectedEl.w}px</span>
                      </label>
                      <input
                        type="range"
                        min={24}
                        max={175}
                        value={selectedEl.w}
                        onChange={(e) => {
                          const w = Number(e.target.value);
                          const h = Math.max(20, Math.round(w / (selectedEl.aspectRatio || 1)));
                          updateSelected({ w, h });
                        }}
                      />
                    </div>
                  )}

                  <div className="field">
                    <label>
                      <span>Preset Ukuran Cetak</span>
                      <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)" }}>
                        A6 – A2
                      </span>
                    </label>
                    <div className="tier-preset-row">
                      {PRINT_SIZE_SPECS.map((spec) => {
                        const area = getPrintArea(productType, activeSide);
                        const fitsArea = canTierFitArea(spec, area);
                        const isCurrent = selectedElDetection?.tier === spec.code;
                        const tierFee = getPrintTierFee(spec.code, catalog.printSizeFees);
                        return (
                          <button
                            key={spec.code}
                            type="button"
                            disabled={!fitsArea}
                            className={`tier-preset-btn${isCurrent ? " active" : ""}`}
                            title={
                              fitsArea
                                ? `Skalakan ke ${spec.code} (${spec.dimensionsLabel} · +${formatRupiah(tierFee)})`
                                : `${spec.code} melebihi area cetak sisi ini`
                            }
                            onClick={() => applyTierPresetToSelected(spec)}
                          >
                            {spec.code}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="field">
                    <label>
                      <span>Rotasi</span>
                      <span className="mono">{selectedEl.rotation || 0}°</span>
                    </label>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={selectedEl.rotation || 0}
                      onChange={(e) => updateSelected({ rotation: Number(e.target.value) })}
                    />
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn small btn-ghost"
                      style={{ flex: 1 }}
                      onClick={() => centerSelected("horizontal")}
                    >
                      <AlignCenter size={13} /> Tengah X
                    </button>
                    <button
                      type="button"
                      className="btn small btn-ghost"
                      style={{ flex: 1 }}
                      onClick={() => centerSelected("both")}
                    >
                      <AlignCenter size={13} /> Tengah Penuh
                    </button>
                    <button
                      type="button"
                      className="btn small btn-ghost"
                      onClick={() => updateSelected({ rotation: 0 })}
                      title="Reset rotasi"
                    >
                      <RotateCcw size={13} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="price-box">
              <div className="price-row">
                <span>
                  {pricing.productName} · {pricing.materialLabel}
                </span>
                <span className="mono">{formatRupiah(pricing.base)}</span>
              </div>
              <div className="price-row">
                <span>Ukuran ({size})</span>
                <span className="mono">{formatRupiah(pricing.sizeFee)}</span>
              </div>
              <div className="price-row">
                <span>
                  Sablon ({design.front.length} Dpn + {design.back.length} Blk)
                </span>
                <span className="mono">{formatRupiah(pricing.elFee)}</span>
              </div>
              <div className="price-row">
                <span>Ukuran Desain</span>
                <span className="mono">
                  Dpn: {frontPrintDetection ? frontPrintDetection.tierLabel : "—"} · Blk:{" "}
                  {backPrintDetection ? backPrintDetection.tierLabel : "—"}
                </span>
              </div>
              <div className="price-row">
                <span>Jumlah</span>
                <span className="mono">×{qty}</span>
              </div>
              <div className="price-row total">
                <span>Total</span>
                <span>{formatRupiah(pricing.total)}</span>
              </div>

              <button
                className="btn btn-primary wide"
                type="button"
                disabled={savingCart}
                onClick={handleAddToCart}
                style={{ marginTop: 14 }}
              >
                <ShoppingBag size={15} />
                {savingCart ? "Memproses Preview..." : "Tambahkan ke Keranjang"}
              </button>

              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button
                  type="button"
                  className="btn small btn-ghost"
                  style={{ flex: 1 }}
                  disabled={savingDraft}
                  onClick={handleSaveDraft}
                >
                  <Bookmark size={13} /> {savingDraft ? "Menyimpan..." : "Simpan Draft"}
                </button>
                {user && (
                  <button
                    type="button"
                    className="btn small btn-ghost"
                    style={{ flex: 1 }}
                    onClick={() => setDraftsOpen(true)}
                  >
                    <FolderOpen size={13} /> Draft ({drafts.length})
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <SizeChartModal open={sizeChartOpen} onClose={() => setSizeChartOpen(false)} />

      {draftsOpen && (
        <div className="overlay" onClick={() => setDraftsOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ fontSize: 20 }}>Draft Desain Tersimpan</h3>
              <button type="button" className="drawer-close" onClick={() => setDraftsOpen(false)}>
                ✕
              </button>
            </div>
            {drafts.length === 0 ? (
              <p className="empty-note">Belum ada draft tersimpan di akunmu.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: 10,
                      border: "1.5px solid var(--ink)",
                      background: "var(--canvas-bg)",
                    }}
                  >
                    {d.frontPreviewUrl && (
                      <img
                        src={d.frontPreviewUrl}
                        alt={d.title}
                        style={{ width: 52, height: 68, objectFit: "contain", border: "1px solid var(--ink)", background: "#fff" }}
                      />
                    )}
                    <div style={{ flex: 1 }}>
                      <strong style={{ fontSize: 13.5 }}>{d.title}</strong>
                      <div className="mono" style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                        {d.productType === "hoodie" ? "Hoodie" : "Kaos"} · {d.size} · {d.materialCode}
                      </div>
                    </div>
                    <button type="button" className="btn small btn-primary" onClick={() => loadDraft(d)}>
                      Muat
                    </button>
                    <button
                      type="button"
                      className="btn small btn-ghost"
                      style={{ color: "var(--stitch)", borderColor: "var(--stitch)" }}
                      onClick={() => deleteDraft(d.id)}
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
