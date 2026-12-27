import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

/**
 * Mounted once at the app root. Wires Lenis's smooth scroll into
 * ScrollTrigger exactly as Lenis's own README documents: ScrollTrigger
 * re-measures on every Lenis scroll tick, and Lenis's own raf is driven by
 * gsap.ticker instead of requestAnimationFrame directly, so both stay on
 * the same clock. gsap.ticker.lagSmoothing(0) stops GSAP from trying to
 * "catch up" after a long tab-backgrounded gap, which would otherwise
 * fling scroll-linked scenes such as the handshake gears.
 *
 * Skipped entirely under prefers-reduced-motion: a smoothed/lagged scroll
 * is itself a motion effect, and the plain native scroll it replaces is
 * already accessible.
 */
export function useSmoothScroll(): void {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({ autoRaf: false });
    lenis.on("scroll", ScrollTrigger.update);

    function raf(time: number) {
      lenis.raf(time * 1000);
    }
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);
}
