import { Component, lazy, Suspense, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import gsap from "gsap";
import type { OpeningCameraState } from "./three/OpeningEagleScene.js";

const LazyOpeningEagleScene = lazy(() => import("./three/OpeningEagleScene.js"));

/**
 * The opening scene: fade up on the eagle's head and shoulders, ease back to the full standing
 * portrait, then dissolve into the homepage — about 5s, autoplaying once the model has loaded.
 * Plays once per browser session; Skip or Esc ends it at any point, and a model that fails or
 * takes too long to load skips it rather than holding the visitor on a black screen.
 */
const SESSION_KEY = "fd9-intro-seen";
const LOAD_TIMEOUT_MS = 6000;

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function seenThisSession(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

/** Checked by App.tsx before mounting the scene, so skipped visits never fetch the three.js chunk. */
export function shouldPlayIntro(reduceMotion: boolean): boolean {
  return !reduceMotion && !seenThisSession() && supportsWebGL();
}

/** A GLB or chunk load error must end the intro, not take the whole app down with it. */
class SkipOnError extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

interface Props {
  onComplete: () => void;
}

export function OpeningScene({ onComplete }: Props) {
  const stateRef = useRef<OpeningCameraState>({ reveal: 0 });
  const overlayRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const finishedRef = useRef(false);
  const [loaded, setLoaded] = useState(false);

  function finish() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    timelineRef.current?.kill();
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Private mode: the intro may replay next visit, which is harmless.
    }
    onComplete();
  }

  // Esc skips; a stalled model load skips too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    const timeout = window.setTimeout(() => {
      if (!loaded) finish();
    }, LOAD_TIMEOUT_MS);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  useEffect(() => {
    if (!loaded) return;
    const tl = gsap.timeline();
    tl.fromTo(sceneRef.current, { opacity: 0 }, { opacity: 1, duration: 1.1, ease: "power1.out" });
    tl.to(stateRef.current, { reveal: 1, duration: 2.6, ease: "power2.inOut" }, 0.5);
    tl.to(overlayRef.current, { opacity: 0, duration: 0.9, ease: "power1.inOut", onComplete: finish }, "+=0.4");
    timelineRef.current = tl;
    return () => {
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  return (
    <div ref={overlayRef} className="opening-scene">
      <div ref={sceneRef} className="opening-scene-canvas" aria-hidden="true">
        <SkipOnError onError={finish}>
          <Suspense fallback={null}>
            <LazyOpeningEagleScene stateRef={stateRef} onLoaded={() => setLoaded(true)} />
          </Suspense>
        </SkipOnError>
      </div>
      <button type="button" className="opening-scene-skip" onClick={finish}>
        Skip intro
      </button>
    </div>
  );
}
