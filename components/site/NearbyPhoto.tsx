"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// Native lazy loading can fetch several screens of tall cards on fast connections.
// Their containers keep the aspect ratio and the menu text stays server-rendered.
export function NearbyPhoto({ children }: { children: ReactNode }) {
  const marker = useRef<HTMLSpanElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    if (!("IntersectionObserver" in window)) {
      setNearby(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNearby(true);
          observer.disconnect();
        }
      },
      { rootMargin: "340px 0px" },
    );
    observer.observe(marker.current!.parentElement!);
    return () => observer.disconnect();
  }, []);
  return nearby ? (
    children
  ) : (
    <>
      <span ref={marker} hidden />
      <noscript>{children}</noscript>
    </>
  );
}
