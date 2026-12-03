"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

export const APP_VERSION = "v1.2";

export function PwaRegister() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        if (reg.waiting) {
          setWaitingWorker(reg.waiting);
        }

        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              setWaitingWorker(newWorker);
            }
          });
        });

        const checkUpdate = () => reg.update().catch(() => {});
        const onVisibility = () => {
          if (document.visibilityState === "visible") checkUpdate();
        };
        document.addEventListener("visibilitychange", onVisibility);
        const timer = window.setInterval(checkUpdate, 10 * 60 * 1000);

        return () => {
          document.removeEventListener("visibilitychange", onVisibility);
          window.clearInterval(timer);
        };
      })
      .catch(() => {});

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  const handleUpdateNow = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  };

  if (!waitingWorker) return null;

  return (
    <div className="sticky top-0 z-50 border-b-2 border-emerald-700 bg-emerald-600 px-4 py-2.5 text-white shadow-md">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
        <div className="text-xs font-bold leading-snug sm:text-sm">
          มีแอพเวอร์ชันใหม่พร้อมใช้งาน — ส่งงานที่ค้างให้เสร็จแล้วค่อยกดอัปเดต (ไม่ต้องลบแอพ)
        </div>
        <button
          type="button"
          onClick={handleUpdateNow}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-emerald-800 shadow active:bg-slate-100"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          อัปเดตเลย
        </button>
      </div>
    </div>
  );
}
