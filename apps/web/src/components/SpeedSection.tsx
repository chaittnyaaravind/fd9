import { Reveal } from "./Reveal.js";
import { FD9_SPEED, EAGLE_SPEED } from "../lib/speedFacts.js";

/**
 * Replaces the removed Performance page's real table with something that
 * belongs on the homepage: the same verified FD9 numbers, placed next to a
 * real eagle speed fact — two different real things, in their own units,
 * not converted into a false equivalence.
 */
export function SpeedSection() {
  return (
    <section className="section" id="speed">
      <div className="container container-wide">
        <Reveal>
          <div className="eyebrow">Real speed</div>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="register-title">Two fast things, honestly measured.</h2>
        </Reveal>
        <Reveal delay={100}>
          <div className="speed-env-label">Environment: Azure self-hosted TURN relay · physical Mac ↔ iPhone · real institutional/cellular networks</div>
        </Reveal>

        <div className="speed-grid">
          <Reveal delay={140} direction="left">
            <div className="speed-card is-fd9">
              <div className="speed-card-label">{FD9_SPEED.label}</div>
              <div className="speed-card-figure">{FD9_SPEED.peak}</div>
              <p className="speed-card-sub">{FD9_SPEED.peakNote}</p>
              <div className="speed-card-figure" style={{ fontSize: "1.1rem" }}>
                {FD9_SPEED.sustained}
              </div>
              <p className="speed-card-sub">{FD9_SPEED.sustainedNote}</p>
              <p className="speed-card-source">{FD9_SPEED.source}</p>
            </div>
          </Reveal>
          <Reveal delay={180} direction="right">
            <div className="speed-card">
              <div className="speed-card-label">{EAGLE_SPEED.label}</div>
              <div className="speed-card-figure">{EAGLE_SPEED.peak}</div>
              <p className="speed-card-sub">{EAGLE_SPEED.peakNote}</p>
              <div className="speed-card-figure" style={{ fontSize: "1.1rem" }}>
                {EAGLE_SPEED.sustained}
              </div>
              <p className="speed-card-sub">{EAGLE_SPEED.sustainedNote}</p>
              <p className="speed-card-source">{EAGLE_SPEED.source}</p>
            </div>
          </Reveal>
        </div>

        <Reveal delay={220}>
          <div className="speed-note">
            <p>
              <strong>These aren't the same unit, and we're not pretending they are.</strong> A data-transfer rate
              and a flight speed measure different things — this isn't "FD9 is faster than an eagle," it's two
              real, independently verified numbers placed side by side. Adding more independent connections
              increased FD9's peak throughput substantially (3.4 → 19.2 MiB/s) but not its sustained average,
              which held around 1.4–1.5 MiB/s regardless of lane count — real evidence the relay server itself
              wasn't the bottleneck on this network and device pair.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
