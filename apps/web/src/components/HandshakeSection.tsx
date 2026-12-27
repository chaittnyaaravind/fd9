import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";

const HandshakeScene = lazy(() => import("./three/HandshakeScene.js"));

const POSTER = "/models/handshake-poster.webp";

const STEPS = [
  {
    n: "01",
    title: "Two devices. Nothing between them.",
    body: "Your browser and theirs are the only machines that touch the file. Brass sends, steel receives."
  },
  {
    n: "02",
    title: "A six-character code lines them up.",
    body: "Our server passes the handshake so the two can find each other, then steps out of the way."
  },
  {
    n: "03",
    title: "Then they turn as one.",
    body: "Bytes flow directly over an encrypted channel, hashed on both ends. Every turn is matched."
  }
];

function supportsWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** If the model or WebGL fails, fall back to the still render instead of an empty stage. */
class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Poster() {
  return <img className="hs-poster" src={POSTER} alt="" width={1200} height={750} loading="lazy" decoding="async" />;
}

export function HandshakeSection() {
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useRef(0);
  const [step, setStep] = useState(0);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [webgl] = useState(supportsWebGL);
  const live = !reduceMotion && webgl;

  // Mount the canvas only once the section is close, so the model never competes with the hero.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !live) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [live]);

  useEffect(() => {
    if (!live) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = sectionRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      progressRef.current = p;
      setStep(p < 0.3 ? 0 : p < 0.6 ? 1 : 2);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [live]);

  if (!live) {
    return (
      <section className="hs hs-static" aria-labelledby="hs-title">
        <div className="h-wrap hs-static-inner">
          <div className="hs-static-head">
            <div className="h-eyebrow micro">
              <span className="h-index">00</span> The handshake
            </div>
            <h2 id="hs-title" className="h-title">
              Two peers, one locked channel.
            </h2>
          </div>
          <Poster />
          <ol className="hs-static-steps">
            {STEPS.map((s) => (
              <li key={s.n}>
                <span className="micro h-index">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section ref={sectionRef} className="hs" aria-labelledby="hs-title">
      <div className="hs-stage">
        <div className={`hs-canvas${ready ? " is-ready" : ""}`} aria-hidden="true">
          {near ? (
            <SceneBoundary fallback={<Poster />}>
              <Suspense fallback={null}>
                <HandshakeScene progressRef={progressRef} onReady={() => setReady(true)} />
              </Suspense>
            </SceneBoundary>
          ) : null}
        </div>

        <div className="h-wrap hs-overlay">
          <div className="hs-top">
            <div className="h-eyebrow micro">
              <span className="h-index">00</span> The handshake
            </div>
            <h2 id="hs-title" className="hs-title">
              Two peers, one locked channel.
            </h2>
          </div>

          <div className={`hs-labels micro${step === 0 ? "" : " is-hidden"}`} aria-hidden="true">
            <span>Sender · brass</span>
            <span>Receiver · steel</span>
          </div>

          <div className="hs-caption" aria-live="polite">
            <div className="hs-ticks" aria-hidden="true">
              {STEPS.map((s, i) => (
                <span key={s.n} className={i <= step ? "is-on" : undefined} />
              ))}
            </div>
            {STEPS.map((s, i) => (
              <div key={s.n} className={`hs-step${i === step ? " is-active" : ""}`} aria-hidden={i !== step}>
                <span className="micro h-index">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>

          <div className="hs-spec micro" aria-hidden="true">
            z 28 · m 2.0 · 20° · modeled in Sculta, rigged in BoneDry
          </div>
        </div>
      </div>
    </section>
  );
}
