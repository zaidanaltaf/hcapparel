import React, { createContext, useContext, useEffect, useState } from "react";
import { CartItem } from "../types";

const CART_STORAGE_KEY = "hc_apparel_cart_v1";

interface CartContextValue {
  items: CartItem[];
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addItem: (item: CartItem) => void;
  removeItem: (cid: string) => void;
  updateQty: (cid: string, qty: number) => void;
  clearCart: () => void;
  totalCount: number;
  subtotal: number;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors on oversized snapshots
    }
  }, [items]);

  const addItem = (item: CartItem) => {
    setItems((prev) => [...prev, item]);
    setDrawerOpen(true);
  };

  const removeItem = (cid: string) => {
    setItems((prev) => prev.filter((it) => it.cid !== cid));
  };

  const updateQty = (cid: string, qty: number) => {
    const safeQty = Math.max(1, Math.min(99, qty));
    setItems((prev) =>
      prev.map((it) =>
        it.cid === cid
          ? { ...it, qty: safeQty, lineTotal: it.unitPrice * safeQty }
          : it
      )
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalCount = items.reduce((s, it) => s + it.qty, 0);
  const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        drawerOpen,
        setDrawerOpen,
        addItem,
        removeItem,
        updateQty,
        clearCart,
        totalCount,
        subtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
