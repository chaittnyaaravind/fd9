import { lazy, Suspense, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { createIntroTimelineState, type IntroTimelineState } from "../lib/introTimelineState.js";

const LazyIntroEagleScene = lazy(() => import("./three/IntroEagleScene.js"));

/**
 * The full six-act cinematic intro: DARKNESS -> EYES_REVEAL -> EAGLE_REVEAL
 * -> TAKEOFF -> FLIGHT -> LANDING -> HOMEPAGE_REVEAL. Runs once on a fresh
 * visit, is always skippable, and unmounts for good afterward — the eagle
 * never appears on the normal homepage (see HeroScene.tsx, which no longer
 * renders one at all).
 *
 * The asset is procedural, not a downloaded rigged model — Sketchfab's two
 * free candidates both require a login to download (verified by actually
 * clicking through to a login modal, not assumed), and the CGTrader
 * candidate returns HTTP 410 Gone. Per explicit instruction, no account
 * was created and no purchase was made. Acts 3-5's wing flap, leg
 * extension, and banking are real parametric articulation on the existing
 * rig (continuous sine-driven flap, leg pivot rotation, root yaw/bank) —
 * not the whole mesh being scaled or translated as a stand-in for flight.
 *
 * One authoritative timeline: every camera, eagle-position/orientation,
 * wing, leg, lighting, and environment value lives in ONE
 * IntroTimelineState object, tweened by ONE GSAP timeline below and read
 * every R3F frame inside IntroEagleScene.tsx — never written there (the
 * one documented exception, the wing flap's oscillation phase, still only
 * ever has one writer of each individual field — see that file's module
 * doc).
 */

const SESSION_KEY = "fd9-intro-seen";

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Decides whether the intro should play at all — reduced motion, a repeat visit this session, or no WebGL all skip straight to the homepage. Exported so App.tsx can check this BEFORE deciding whether to mount IntroSequence (and its lazy three.js chunk) at all. */
export function shouldPlayIntro(reduceMotion: boolean): boolean {
  if (reduceMotion) return false;
  if (sessionStorage.getItem(SESSION_KEY)) return false;
  if (!supportsWebGL()) return false;
  return true;
}

interface Props {
  onComplete: () => void;
}

export function IntroSequence({ onComplete }: Props) {
  const stateRef = useRef<IntroTimelineState>(createIntroTimelineState());
  const overlayRef = useRef<HTMLDivElement>(null);
  const [skipped, setSkipped] = useState(false);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const finishedRef = useRef(false);

  function finish() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    sessionStorage.setItem(SESSION_KEY, "1");
    onComplete();
  }

  useEffect(() => {
    const state = stateRef.current;
    const tl = gsap.timeline({ onComplete: finish });
    timelineRef.current = tl;
    if (import.meta.env.DEV) {
      (window as unknown as { __introTl?: gsap.core.Timeline }).__introTl = tl;
      (window as unknown as { __introState?: IntroTimelineState }).__introState = state;
    }

    // --- ACT 1: DARKNESS -> EYES_REVEAL ---
    tl.to(state, { duration: 0.7 });
    tl.to(state, {
      lightIntensity: 0.55,
      eyesOpen: 1,
      camOffX: -0.6,
      camOffZ: 1.9,
      // The rebuilt eagle's brow is above its shoulder centre; aim into the
      // orbital plane for the eye activation rather than below the chest.
      camOffY: 0.22,
      lookOffY: 0.26,
      lookOffZ: 0.1,
      duration: 1.6,
      ease: "power2.out"
    });

    // --- ACT 2: EAGLE_REVEAL --- camera pulls back, wings unfold to a settled pose.
    // camOffX was 0 throughout Acts 1-2 until this pass -- a straight-on nose camera, not
    // the "three-quarter portrait" the scene is supposed to be (confirmed via screenshot:
    // the rebuilt asset's head/body foreshortened into a near-circular blob with the legs
    // appearing to dangle right next to the head, since the camera was looking almost
    // exactly down the body's own head-to-tail axis). Giving the camera a real sideways
    // offset while leaving lookOffX near zero (the classic three-quarter-shot technique --
    // move the camera, not the look target) is what actually produces the angled portrait;
    // the previous camOffZ/camOffY/lookOffY/lookOffZ values already center the model
    // correctly post asset-rebuild (see IntroEagleScene.tsx) and are kept as-is.
    tl.to(state, {
      camOffX: -1.4,
      camOffZ: 1.5,
      camOffY: 0.22,
      camFov: 44,
      lookOffX: -0.05,
      lookOffY: 0.26,
      lookOffZ: 0.1,
      wingSpread: 1,
      lightIntensity: 1,
      bodyRise: 1,
      duration: 3.7,
      ease: "power2.inOut"
    });
    tl.to(state, { duration: 0.8 });

    // --- ACT 3: TAKEOFF --- a crouch dip, then wings drive down as the body accelerates up and away.
    tl.to(state, { bodyRise: 0.75, duration: 0.35, ease: "power2.in" });
    tl.to(state, {
      bodyRise: 1,
      eagleY: 0.5,
      eagleZ: -1.2,
      flapEnvelope: 1,
      camOffY: 0.9,
      camOffZ: 4.2,
      lookOffY: 0.3,
      lookOffZ: -0.8,
      duration: 1.7,
      ease: "power2.out"
    });

    // --- ACT 4: FLIGHT --- two legs through a real environment (mountains/clouds/golden sky),
    // each with its own camera offset so the shot actually changes rather than just following
    // from the same fixed angle the whole time.
    tl.to(state, {
      skyWarmth: 1,
      eagleX: 1.3,
      eagleY: 1.2,
      eagleZ: -5.5,
      eagleYaw: 0.35,
      eagleBank: 0.22,
      camOffX: -1.8,
      camOffY: 0.8,
      camOffZ: 4.6,
      lookOffX: 0.4,
      lookOffY: 0.15,
      lookOffZ: -1.1,
      duration: 3.6,
      ease: "sine.inOut"
    });
    tl.to(state, {
      eagleX: -0.7,
      eagleY: 0.95,
      eagleZ: -9.5,
      eagleYaw: -0.3,
      eagleBank: -0.28,
      camOffX: 3.2,
      camOffY: 0.6,
      camOffZ: 1.5,
      lookOffX: -0.5,
      lookOffY: 0.05,
      lookOffZ: 0,
      duration: 3.2,
      ease: "sine.inOut"
    });

    // --- ACT 5: LANDING --- platform fades in ahead of the approach (never teleported in), legs
    // extend, flap settles toward a glide, then a quick fold/settle on contact.
    tl.to(state, {
      platformReveal: 1,
      eagleX: 0,
      eagleY: 0.25,
      eagleZ: -10.3,
      eagleYaw: 0,
      eagleBank: 0,
      legExtend: 1,
      flapEnvelope: 0.35,
      camOffX: 0,
      camOffY: 1.3,
      camOffZ: 4.3,
      lookOffX: 0,
      lookOffY: 0,
      lookOffZ: -1,
      duration: 2.8,
      ease: "power2.in"
    });
    tl.to(state, {
      eagleY: 0,
      eagleZ: -10.5,
      wingSpread: 0.15,
      flapEnvelope: 0,
      legExtend: 0.65,
      // Both earlier attempts (camOffX 1.6/2.6 and 4.0/0.3) were validated against screenshots
      // taken at the WRONG point in the timeline — wall-clock `wait_for` calls drift against the
      // real GSAP clock once MCP/tool round-trip latency is added in, so those screenshots were
      // actually sampling Act 6's camera-settle values, not this tween's. Confirmed properly this
      // time by pausing the live gsap.timeline() at tl.time() inside this tween's hold (18.9-19.5)
      // and reading the real THREE.PerspectiveCamera position/matrixWorld directly, then iterating
      // live against the running scene via direct state mutation before writing values back here.
      // An elevated three-quarter view (camOffY 0.9, both X and Z offsets present rather than one
      // axis dominating) reads far better than a pure side-on shot for this specific beat: it keeps
      // the eagle, the platform surface, the perch stakes, and the mountains all legible in one
      // frame, which is what "communicates landing destination" actually requires here.
      camOffX: 2.0,
      camOffY: 0.9,
      camOffZ: 2.0,
      lookOffX: -0.3,
      lookOffY: 0.05,
      lookOffZ: 0.1,
      duration: 0.45,
      ease: "power3.out"
    });
    tl.to(state, { duration: 0.6 });

    // --- ACT 6: HOMEPAGE_REVEAL --- camera settles, then the whole overlay fades to reveal the real homepage.
    // This tween carries over touchdown's camOffX (2.0) and lookOffX (-0.3) unless it sets its
    // own — the old values here (camOffZ 3.4 with camOffX untouched at 2.0) put Z far enough
    // ahead of X that the camera ended up looking almost straight down the platform's long axis
    // again, the same "steep, platform-dominated" composition chased (and fixed) in the touchdown
    // tween above, just one tween later — confirmed via the same paused-timeline screenshot
    // technique. Pulling camOffX back toward center and keeping camOffZ/camOffY modest gives a
    // calmer, more centered pull-back for the fade instead of re-introducing that angle.
    tl.to(state, { camOffX: 0.6, camOffY: 0.55, camOffZ: 2.4, lookOffX: 0, lookOffY: 0.1, lookOffZ: -0.5, duration: 1.1, ease: "power2.inOut" });
    tl.to(overlayRef.current, { opacity: 0, duration: 0.8, ease: "power1.inOut" });

    return () => {
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSkip() {
    timelineRef.current?.kill();
    setSkipped(true);
    finish();
  }

  if (skipped) return null;

  return (
    <div
      ref={overlayRef}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "#000",
        display: "flex",
        alignItems: "center",
        justifyContent: "center"
      }}
    >
      {/* aria-hidden on the decorative 3D canvas only — NOT on the whole overlay, which would
          also hide the functional Skip button below from the accessibility tree (caught by a
          Playwright getByRole query that couldn't find the button at all, despite it being
          physically present per document.querySelector — an aria-hidden ancestor removes it
          from the a11y tree even though it's still in the DOM and visually clickable). */}
      {/* width/height:100% — without an explicit size, this flex child shrinks to whatever
          intrinsic size the Canvas renders at instead of filling the viewport (confirmed via a
          screenshot showing the whole 3D scene confined to a small centered rectangle, not a
          camera/scale problem at all despite earlier assuming it was one). */}
      <div aria-hidden="true" style={{ width: "100%", height: "100%" }}>
        <Suspense fallback={null}>
          <LazyIntroEagleScene stateRef={stateRef} />
        </Suspense>
      </div>
      <button
        type="button"
        onClick={handleSkip}
        aria-label="Skip intro"
        style={{
          position: "fixed",
          top: "var(--space-5, 20px)",
          right: "var(--space-5, 20px)",
          zIndex: 1001,
          background: "rgba(255,255,255,0.08)",
          border: "1px solid rgba(255,255,255,0.18)",
          borderRadius: "999px",
          color: "#f2ede0",
          padding: "10px 18px",
          fontSize: 14,
          cursor: "pointer"
        }}
      >
        Skip intro
      </button>
    </div>
  );
}
