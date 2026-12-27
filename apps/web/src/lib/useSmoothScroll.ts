import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Lenis smooth scrolling, driving its own requestAnimationFrame loop
 * (autoRaf). Nothing on the site uses GSAP ScrollTrigger any more, so GSAP
 * is no longer needed just to tick Lenis; scroll-linked scenes such as the
 * handshake gears read the scroll position directly.
 *
 * Skipped entirely under prefers-reduced-motion: a smoothed/lagged scroll
 * is itself a motion effect, and the plain native scroll it replaces is
 * the accessible default.
 */
export function useSmoothScroll(): void {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ autoRaf: true });
    return () => lenis.destroy();
  }, []);
}
