export interface MidtransTokenResponse {
  token: string;
  redirectUrl: string;
  midtransOrderId: string;
  clientKey: string;
  snapScriptUrl: string;
}

declare global {
  interface Window {
    snap?: {
      pay: (
        snapToken: string,
        options?: {
          onSuccess?: (result: unknown) => void;
          onPending?: (result: unknown) => void;
          onError?: (result: unknown) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

export function ensureSnapLoaded(clientKey: string, snapScriptUrl: string): Promise<boolean> {
  if (window.snap) return Promise.resolve(true);
  if (!clientKey) return Promise.resolve(false);

  const existing = document.getElementById("midtrans-snap-js") as HTMLScriptElement | null;
  if (existing) {
    return new Promise((resolve) => {
      if (window.snap) {
        resolve(true);
        return;
      }
      existing.addEventListener("load", () => resolve(Boolean(window.snap)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
    });
  }

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.id = "midtrans-snap-js";
    script.src = snapScriptUrl || "https://app.sandbox.midtrans.com/snap/snap.js";
    script.setAttribute("data-client-key", clientKey);
    script.async = true;
    script.onload = () => resolve(Boolean(window.snap));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export async function openMidtransPayment(
  tokenData: MidtransTokenResponse,
  callbacks: {
    onSuccess?: (result: unknown) => void;
    onPending?: (result: unknown) => void;
    onError?: (result: unknown) => void;
    onClose?: () => void;
  }
): Promise<"popup" | "redirect"> {
  const snapReady = await ensureSnapLoaded(tokenData.clientKey, tokenData.snapScriptUrl);
  if (snapReady && window.snap) {
    window.snap.pay(tokenData.token, callbacks);
    return "popup";
  }

  window.open(tokenData.redirectUrl, "_blank", "noopener");
  return "redirect";
}
