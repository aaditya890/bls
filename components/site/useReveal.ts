import { useEffect, useRef } from "react";

// Reveal once on entry, leaving SSR content visible without JavaScript.
export function useReveal() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = root.current;
    if (!section || !window.IntersectionObserver || !Element.prototype.animate)
      return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const running = new Set<Animation>();
    const observer = new IntersectionObserver(
      (entries) => {
        let delay = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          observer.unobserve(el);
          if (entry.boundingClientRect.top < 0 || section.closest(".freeze"))
            continue;
          const picture = el.dataset.reveal === "photo";
          const card = el.dataset.reveal === "card";
          const animation = el.animate(
            [
              {
                opacity: picture ? 0.55 : 0.12,
                translate: picture ? "-3% 20px" : card ? "0 48px" : "0 26px",
                scale: card || picture ? 0.965 : 1,
              },
              { opacity: 1, translate: "0 0", scale: 1 },
            ],
            {
              duration: picture || card ? 1050 : 800,
              delay,
              fill: "backwards",
              easing: "cubic-bezier(.2,.75,.2,1)",
            },
          );
          delay = Math.min(210, delay + (card ? 105 : 60));
          running.add(animation);
          animation.onfinish = () => running.delete(animation);
        }
      },
      { rootMargin: "0px 0px -4% 0px" },
    );
    section
      .querySelectorAll("[data-reveal]")
      .forEach((el) => observer.observe(el));
    function stop() {
      observer.disconnect();
      running.forEach((animation) => animation.cancel());
      running.clear();
    }
    reduced.addEventListener("change", stop);
    return () => {
      stop();
      reduced.removeEventListener("change", stop);
    };
  }, []);
  return root;
}
