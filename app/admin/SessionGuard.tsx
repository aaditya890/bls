"use client";
import { useEffect } from "react";

export function SessionGuard() {
  useEffect(() => {
    let checking = false;
    let disposed = false;
    const check = async () => {
      if (document.hidden || checking || disposed) return;
      checking = true;
      try {
        const res = await fetch("/admin/session", {
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        if (!disposed && res.status === 401)
          window.location.replace("/admin?error=expired");
      } catch {
        // Temporary network loss. Every data request still checks the session.
      } finally {
        checking = false;
      }
    };
    const interval = window.setInterval(check, 10000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    return () => {
      disposed = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
    };
  }, []);
  return null;
}
