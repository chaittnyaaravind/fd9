import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Hero illustration: the real Fd9 transfer screen, idealised. Three files stream from the sender
 * pane to the receiver pane; each one's SHA-256 resolves to "match" when it lands. It loops while
 * on screen, pauses off screen, and shows the finished state under reduced motion.
 */
const FILES = [
  { name: "thesis-final.pdf", size: 18.4, unit: "MB", hash: "9f2c41d0", start: 0 },
  { name: "fest-aftermovie-4k.mov", size: 1.2, unit: "GB", hash: "e41a7b93", start: 0.12 },
  { name: "lab-dataset.zip", size: 640, unit: "MB", hash: "03bd8c5e", start: 0.3 }
];
const LOOP_MS = 9000;
const FILL_SHARE = 0.62; // each file fills over this share of the loop, then holds

function progressAt(t: number, start: number) {
  return Math.min(1, Math.max(0, (t - start) / FILL_SHARE));
}

export function ProductWindow() {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const tRef = useRef(0);
  const [t, setT] = useState(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      setT(1);
      return;
    }
    const el = rootRef.current;
    let raf = 0;
    let visible = true;
    let origin = performance.now();
    function tick(now: number) {
      if (!visible) return;
      tRef.current = ((now - origin) % LOOP_MS) / LOOP_MS;
      setT(tRef.current);
      raf = requestAnimationFrame(tick);
    }
    const io = new IntersectionObserver(([entry]) => {
      const wasVisible = visible;
      visible = entry.isIntersecting;
      if (visible && !wasVisible) {
        origin = performance.now() - tRef.current * LOOP_MS;
        raf = requestAnimationFrame(tick);
      }
    });
    if (el) io.observe(el);
    raf = requestAnimationFrame(tick);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [reduceMotion]);

  const done = FILES.filter((f) => progressAt(t, f.start) >= 1).length;
  const sent = FILES.reduce((sum, f) => sum + progressAt(t, f.start), 0) / FILES.length;

  return (
    <div
      className="pw"
      ref={rootRef}
      role="img"
      aria-label="Illustration: three files transferring directly between two browsers, each verified by SHA-256."
    >
      <div className="pw-bar" aria-hidden="true">
        <span className="pw-dots">
          <i />
          <i />
          <i />
        </span>
        <span className="pw-url">fd9.tech/send</span>
        <span className="pw-chip">
          <span className="pw-chip-dot" />
          Connected · end-to-end encrypted
        </span>
      </div>

      <div className="pw-body" aria-hidden="true">
        <div className="pw-pane">
          <div className="pw-pane-head">
            <span className="micro">Sender · MacBook</span>
            <span className="micro pw-code">K7Q2MX</span>
          </div>
          <ul className="pw-files">
            {FILES.map((f) => {
              const p = progressAt(t, f.start);
              return (
                <li key={f.name} className="pw-file">
                  <div className="pw-file-row">
                    <span className="pw-file-name">{f.name}</span>
                    <span className="pw-file-size">
                      {f.size} {f.unit}
                    </span>
                  </div>
                  <div className="pw-track">
                    <div className="pw-fill" style={{ transform: `scaleX(${p})` }} />
                  </div>
                  <div className="pw-file-meta">
                    <span>{p >= 1 ? "sent" : p > 0 ? `${Math.round(p * 100)}%` : "queued"}</span>
                    <span className={p >= 1 ? "pw-hash is-ok" : "pw-hash"}>
                      sha-256 {p >= 1 ? `${f.hash}… match` : "hashing…"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="pw-link">
          <span className="pw-link-line" />
          <span className="pw-link-label">encrypted channel</span>
        </div>

        <div className="pw-pane pw-pane-receive">
          <div className="pw-pane-head">
            <span className="micro">Receiver · iPhone</span>
            <span className="micro">{done}/3</span>
          </div>
          <div className="pw-ring" style={{ ["--p" as string]: sent }}>
            <span className="pw-ring-value">{Math.round(sent * 100)}%</span>
            <span className="micro">verified on arrival</span>
          </div>
          <div className="pw-server">
            <span className="micro">Our server saw</span>
            <span className="pw-server-value">0 bytes of your files</span>
          </div>
        </div>
      </div>
    </div>
  );
}
