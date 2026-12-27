import { useEffect, useRef } from "react";
import type { MouseEvent, ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Reveal } from "../components/Reveal.js";
import { TransferVisual } from "../components/TransferVisual.js";
import { HeroCanvas } from "../components/HeroCanvas.js";
import { QuoteSection } from "../components/QuoteSection.js";
import { SpeedSection } from "../components/SpeedSection.js";
import { IconDownload, IconUpload } from "../components/icons.js";

gsap.registerPlugin(ScrollTrigger);

interface Props {
  onSend: () => void;
  onReceive: () => void;
}

const STEPS = [
  {
    n: "01",
    title: "Pair instantly",
    body: "One device opens a room and shows a QR code and a short code. The other scans or types it — no accounts, no app install."
  },
  {
    n: "02",
    title: "Connect directly",
    body: "Browsers negotiate a WebRTC link straight to each other. Our server only ever helps two browsers find each other — it never sees your files."
  },
  {
    n: "03",
    title: "Move at full speed",
    body: "Chunk size is sized to what this exact connection actually supports, with deep pipelining and backpressure — tuned to go as fast as your network and browser allow."
  }
];

const FEATURES = [
  { title: "Any file, untouched", body: "No conversion, no re-encoding, no arbitrary size cap from Fd9 itself." },
  { title: "Byte-verified", body: "An incremental SHA-256 runs on both ends. If one bit is wrong, you're told — not left guessing." },
  { title: "Pause, resume, cancel", body: "Control a transfer mid-flight from either side, without losing what's already landed." },
  { title: "Visible, not hidden", body: "You always see direct vs. relayed, queued vs. confirmed — never a spinner hiding what's really happening." },
  { title: "Streams to disk", body: "Large files write straight to storage in Chrome and Edge instead of filling up memory." },
  { title: "Nothing lingers", body: "Rooms are random, temporary, and gone the moment a session ends or goes unused." }
];

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

function SpotlightCard({
  onClick,
  icon,
  title,
  body,
  variant = "blue"
}: {
  onClick: () => void;
  icon: ReactNode;
  title: string;
  body: string;
  variant?: "blue" | "sand";
}) {
  function handleMove(e: MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const style = e.currentTarget.style;
    style.setProperty("--mx", `${e.clientX - rect.left}px`);
    style.setProperty("--my", `${e.clientY - rect.top}px`);
  }

  return (
    <motion.button
      className="entry-card"
      onClick={onClick}
      onMouseMove={handleMove}
      whileHover={{ y: -4, borderColor: "var(--hairline-strong)" }}
      whileTap={{ scale: 0.98 }}
      transition={SPRING}
    >
      <span className={`icon${variant === "sand" ? " icon-sand" : ""}`} aria-hidden="true">
        {icon}
      </span>
      <h3>{title}</h3>
      <p>{body}</p>
    </motion.button>
  );
}

/**
 * How far into the pinned scroll range (0..1) the hero text/cue/section
 * fade reaches each beat. Used to drive the eagle's scroll-wipe choreography
 * too, back when the eagle lived in this hero — it's been removed from the
 * homepage entirely (now intro-only, see IntroSequence.tsx), but this pin +
 * text-fade mechanic stays: it's a clean, eagle-independent scroll
 * transition (fade the headline out, hand off to "How it works" with zero
 * dead scroll) that's still worth keeping on its own merits.
 */
const HERO_TEXT_FADE_END = 0.35;
const HERO_CUE_FADE_END = 0.12;
const HERO_SECTION_FADE_START = 0.86;

function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLSpanElement>(null);
  const reduceMotion = useReducedMotion();

  // The ONE authoritative scroll-progress timeline for this section: pins
  // the hero for exactly its own natural height's worth of scroll (NOT an
  // extra "+=" on top of that — an earlier version added one extra
  // viewport-height, which left a dead, fully-invisible ~900px scroll gap
  // after unpinning, since the hero's own 100vh-tall box still occupies
  // that much layout space regardless of pin state; verified by walking
  // getBoundingClientRect() across the handoff in Playwright). Using
  // "bottom top" as the end means the pin releases at the EXACT scroll
  // position where the hero's own box would naturally finish anyway, so
  // "how it works" is immediately adjacent with zero leftover gap.
  //
  // Also drives the DOM text fade/exit directly (replacing the old Framer
  // Motion useScroll/useTransform, which tracked this same element's edges
  // and would have frozen mid-fade for the whole pinned duration if left in
  // place alongside a pin).
  useEffect(() => {
    if (reduceMotion) return;
    const section = sectionRef.current;
    const content = contentRef.current;
    const cue = cueRef.current;
    if (!section || !content) return;

    const st = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom top",
      pin: true,
      pinSpacing: true,
      scrub: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const progress = self.progress;

        const textProgress = Math.min(1, progress / HERO_TEXT_FADE_END);
        content.style.opacity = String(1 - textProgress);
        content.style.transform = `translateY(${-textProgress * 50}px) scale(${1 - textProgress * 0.08})`;

        if (cue) cue.style.opacity = String(1 - Math.min(1, progress / HERO_CUE_FADE_END));

        // A brief fade-to-black in the LAST slice of the pin's own budget
        // (not extra scroll distance — see the end: "bottom top" note above)
        // — the eagle is already huge/close by here, so this reads as the
        // wing sweeping all the way through rather than a hard cut straight
        // into "How it works".
        const sectionFade = 1 - Math.max(0, (progress - HERO_SECTION_FADE_START) / (1 - HERO_SECTION_FADE_START));
        section.style.opacity = String(Math.max(0, sectionFade));
      }
    });

    return () => {
      st.kill();
      section.style.opacity = "";
      content.style.opacity = "";
      content.style.transform = "";
      if (cue) cue.style.opacity = "";
    };
  }, [reduceMotion]);

  return (
    <section className="hero-section" ref={sectionRef}>
      <HeroCanvas />
      <div className="container" ref={contentRef} style={{ position: "relative", zIndex: 1 }}>
        <Reveal>
          <div className="eyebrow">Device to device</div>
        </Reveal>
        <Reveal delay={60}>
          <h1 className="hero-title">Send files, wherever to whomever.</h1>
        </Reveal>
        <Reveal delay={120}>
          <p className="hero-sub">
            Pair two browsers with a QR code or a short code, then transfer directly between them — no upload to a
            server in between.
          </p>
        </Reveal>
        <Reveal delay={160}>
          <div className="stat-line">SHA-256 verified · WebRTC peer-to-peer · 4–256 KiB adaptive chunks</div>
        </Reveal>
        <Reveal delay={200}>
          <TransferVisual />
        </Reveal>
      </div>
      <div className="scroll-cue" aria-hidden="true">
        <span ref={cueRef} />
      </div>
    </section>
  );
}

export function HomePage({ onSend, onReceive }: Props) {
  return (
    <>
      <Hero />

      <section className="section">
        <div className="container">
          <Reveal>
            <h2 className="eyebrow">How it works</h2>
          </Reveal>
          <div className="steps">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 90} className="step" direction={i % 2 ? "right" : "left"}>
                <div className="step-n">{s.n}</div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-register">
        <div className="container">
          <Reveal>
            <div className="eyebrow">Why Fd9</div>
          </Reveal>
          <Reveal delay={60}>
            <h2 className="register-title">Your files are yours. Even in transit.</h2>
          </Reveal>
          <Reveal delay={120}>
            <p className="register-body">
              Most "share a file" tools quietly upload your file to a server first. Fd9 doesn't — the signaling
              server only helps two browsers describe a connection to each other (think: an introduction, not a
              delivery). Once that handshake is done, bytes move directly between the two devices over an
              encrypted WebRTC channel. If the server disappeared the instant your transfer started, your
              transfer would keep going.
            </p>
          </Reveal>
        </div>
      </section>

      <QuoteSection quote="The fastest way to send a file is to never upload it at all." />

      <SpeedSection />

      <section className="section">
        <div className="container container-wide">
          <Reveal>
            <div className="eyebrow">What it can do</div>
          </Reveal>
          <div className="feature-grid">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 70} className="feature-card" direction={i % 2 ? "right" : "left"}>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section cta-section">
        <div className="container">
          <Reveal>
            <div className="eyebrow">Ready when you are</div>
          </Reveal>
          <Reveal delay={60}>
            <h2 className="register-title" style={{ marginBottom: "var(--space-6)" }}>
              Start a transfer
            </h2>
          </Reveal>
          <Reveal delay={120}>
            <div className="entry-grid">
              <SpotlightCard
                onClick={onSend}
                icon={<IconUpload />}
                title="Send files"
                body="Pick files, share a code, and start sending the moment the other device joins."
              />
              <SpotlightCard
                onClick={onReceive}
                icon={<IconDownload />}
                variant="sand"
                title="Receive files"
                body="Enter a code or scan a QR code to connect and approve what comes in."
              />
            </div>
          </Reveal>
          <p className="footnote">
            Works in modern Chrome, Edge, Firefox, and Safari. Large transfers stream straight to disk in
            Chrome/Edge; other browsers hold the file in memory up to a few hundred MB.
          </p>
        </div>
      </section>
    </>
  );
}
