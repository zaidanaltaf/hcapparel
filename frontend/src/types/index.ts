export type ProductType = "tshirt" | "hoodie";
export type GarmentSide = "front" | "back";

export interface Product {
  id: number;
  slug: string;
  name: string;
  kind: string;
  productType: ProductType;
  fit: number;
  defaultColor: string;
  defaultMaterial: string;
  basePrice: number;
  description: string;
  isActive: boolean;
}

export interface Material {
  id: number;
  code: string;
  label: string;
  extraPrice: number;
  supportedTypes: string;
  description: string;
  isActive: boolean;
}

export interface ColorOption {
  hex: string;
  name: string;
}

export interface ShippingMethod {
  code: string;
  label: string;
  cost: number;
}

export interface CatalogResponse {
  products: Product[];
  materials: Material[];
  colors: ColorOption[];
  sizes: string[];
  sizeFees: Record<string, number>;
  elementFees: { text: number; image: number };
  printSizeFees?: Record<string, number>;
  shippingMethods: ShippingMethod[];
  statusSteps: string[];
}

export interface TextElement {
  id: string;
  type: "text";
  content: string;
  font: string;
  size: number;
  weight: string;
  color: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  rotation: number;
}

export interface ImageElement {
  id: string;
  type: "image";
  imgSrc: string;
  x: number;
  y: number;
  w: number;
  h: number;
  aspectRatio: number;
  rotation: number;
}

export type CanvasElement = TextElement | ImageElement;

export interface GarmentDesign {
  front: CanvasElement[];
  back: CanvasElement[];
}

export interface CartItem {
  cid: string;
  productType: ProductType;
  productName: string;
  fit: number;
  fitLabel: string;
  color: string;
  colorName: string;
  materialCode: string;
  materialLabel: string;
  size: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  design: GarmentDesign;
  frontPreviewDataUrl: string;
  backPreviewDataUrl: string;
  frontPrintDataUrl?: string;
  backPrintDataUrl?: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: "CUSTOMER" | "ADMIN";
  defaultAddress?: string | null;
  createdAt?: string;
}

export interface OrderItem {
  id: number;
  productType: ProductType;
  productName: string;
  fit: number;
  fitLabel: string;
  color: string;
  colorName: string;
  materialCode: string;
  materialLabel: string;
  size: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  frontElementsCount: number;
  backElementsCount: number;
  designJson: string;
  frontPreviewUrl: string | null;
  backPreviewUrl: string | null;
  frontPrintUrl: string | null;
  backPrintUrl: string | null;
}

export interface OrderStatusLog {
  id: number;
  status: string;
  note: string | null;
  changedBy: string;
  createdAt: string;
}

export interface Order {
  id: number;
  orderCode: string;
  userId: number;
  user?: { id: number; name: string; email: string; phone: string };
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  shippingMethod: string;
  shippingCost: number;
  subtotal: number;
  totalAmount: number;
  paymentMethod: "TRANSFER_BANK" | "PAYMENT_GATEWAY";
  paymentStatus: "UNPAID" | "PENDING_VERIFICATION" | "PAID" | "REJECTED";
  paymentProofUrl: string | null;
  gatewayRef: string | null;
  paidAt: string | null;
  status: string;
  trackingNumber: string | null;
  notes: string | null;
  createdAt: string;
  items: OrderItem[];
  statusLogs: OrderStatusLog[];
}

export interface DesignDraft {
  id: number;
  title: string;
  productType: ProductType;
  fit: number;
  color: string;
  materialCode: string;
  size: string;
  designJson: string;
  frontPreviewUrl: string | null;
  backPreviewUrl: string | null;
  updatedAt: string;
}

export interface AdminStats {
  totalOrders: number;
  totalRevenue: number;
  pendingVerification: number;
  inProduction: number;
  completed: number;
}
