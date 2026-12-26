"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { adminPath } from "./path";

export function SessionGuard() {
  useEffect(() => {
    let checking = false;
    let disposed = false;
    const check = async () => {
      if (document.hidden || checking || disposed) return;
      checking = true;
      try {
        const res = await fetch(adminPath + "/session", {
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        if (!disposed && res.status === 401)
          window.location.replace(adminPath + "?error=expired");
      } catch {
        // Temporary network loss. Every data request still checks the session.
      } finally {
        checking = false;
      }
    };
    const interval = window.setInterval(check, 60000);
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

// Keep Active sessions current while the tab is open, so a sign-in or a removal
// on another device appears without a manual refresh.
export function LiveSessions() {
  const router = useRouter();
  useEffect(() => {
    let disposed = false;
    const refresh = () => {
      if (!disposed) router.refresh();
    };
    // Focus means the window is in front. Only the clock and a tab coming back
    // need the visibility check.
    const whenVisible = () => {
      if (!document.hidden) refresh();
    };
    const interval = window.setInterval(whenVisible, 30000);
    document.addEventListener("visibilitychange", whenVisible);
    window.addEventListener("focus", refresh);
    return () => {
      disposed = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", whenVisible);
      window.removeEventListener("focus", refresh);
    };
  }, [router]);
  return null;
}
