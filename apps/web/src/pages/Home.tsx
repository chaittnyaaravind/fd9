import { HandshakeSection } from "../components/HandshakeSection.js";
import type { MouseEvent, ReactNode } from "react";
import { motion } from "motion/react";
import { Reveal } from "../components/Reveal.js";
import { ProductWindow } from "../components/ProductWindow.js";
import { IconDownload, IconUpload } from "../components/icons.js";
import { FD9_SPEED } from "../lib/speedFacts.js";
import { GITHUB_URL } from "../lib/creatorLinks.js";
import "../styles/home.css";

interface Props {
  onSend: () => void;
  onReceive: () => void;
}

const STACK = ["WebRTC data channels", "DTLS encryption", "SHA-256 per file", "Self-hosted TURN", "TypeScript end to end", "Public on GitHub"];

const STEPS = [
  {
    n: "01",
    title: "Open a room",
    body: "The sender picks files and gets a QR code and a six-character code. No account, no install."
  },
  {
    n: "02",
    title: "Introduce, then step aside",
    body: "Our signaling server relays only the connection handshake: SDP offers and ICE candidates. Then it is out of the path."
  },
  {
    n: "03",
    title: "Stream, verify, done",
    body: "Bytes flow browser to browser over an encrypted channel, in 4–256 KiB chunks sized to the link, hashed on both ends."
  }
];

const FEATURES: { title: string; body: string; size?: "wide"; meta?: string }[] = [
  {
    title: "Streams straight to disk",
    body: "In Chrome and Edge, large files write to storage as they arrive instead of filling memory, so file size is bounded by your disk.",
    size: "wide",
    meta: "File System Access API"
  },
  { title: "Byte-verified", body: "An incremental SHA-256 runs on both sides. One wrong bit and you are told.", meta: "per-file hash" },
  { title: "Survives a network drop", body: "Lose Wi-Fi mid-transfer and it reconnects and resumes, not restarts.", meta: "e2e: 3 s blackout" },
  {
    title: "Nothing lingers",
    body: "Rooms are random and expire 10 minutes after creation if nobody joins. Sessions end within 30 minutes.",
    size: "wide",
    meta: "ephemeral by design"
  },
  {
    title: "Honest status",
    body: "Direct or relayed, queued or confirmed. You see what the connection is really doing, not a spinner that hopes.",
    size: "wide",
    meta: "no fake progress"
  },
  { title: "Pause, resume, cancel", body: "Control each file from either side without losing what already landed.", meta: "per-file control" }
];

const FAQ = [
  {
    q: "Is anything uploaded to a server?",
    a: "No file bytes ever touch our server. It only passes the short handshake two browsers need to find each other. If a direct path is blocked, traffic falls back to a TURN relay that forwards encrypted packets it cannot read."
  },
  {
    q: "How big can a file be?",
    a: "Fd9 sets no limit. Chrome and Edge stream to disk, so multi-gigabyte files work; Firefox and Safari hold the file in memory, which is comfortable up to a few hundred MB."
  },
  {
    q: "Do both devices need to be online at once?",
    a: "Yes. It is a live, device-to-device transfer, so the receiver joins while the sender's tab is open."
  },
  {
    q: "Does it work across networks?",
    a: "Yes: same Wi-Fi, different networks, or mobile data. Some campus and corporate networks block direct WebRTC, which is what the relay is for."
  },
  {
    q: "Can I read the code?",
    a: "Yes. The web app, the signaling server and the wire protocol are all public on GitHub."
  }
];

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

function EntryCard({ onClick, icon, title, body }: { onClick: () => void; icon: ReactNode; title: string; body: string }) {
  function handleMove(e: MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }
  return (
    <motion.button className="entry-card" onClick={onClick} onMouseMove={handleMove} whileTap={{ scale: 0.98 }} transition={SPRING}>
      <span className="icon" aria-hidden="true">
        {icon}
      </span>
      <h3>{title}</h3>
      <p>{body}</p>
    </motion.button>
  );
}

function SectionHead({ index, label, title, sub }: { index: string; label: string; title: ReactNode; sub?: string }) {
  return (
    <div className="h-head">
      <Reveal>
        <div className="micro h-eyebrow">
          <span className="h-index">{index}</span>
          {label}
        </div>
      </Reveal>
      <Reveal delay={60}>
        <h2 className="h-title">{title}</h2>
      </Reveal>
      {sub ? (
        <Reveal delay={110}>
          <p className="h-sub">{sub}</p>
        </Reveal>
      ) : null}
    </div>
  );
}

export function HomePage({ onSend, onReceive }: Props) {
  return (
    <div className="home">
      <section className="h-hero">
        <div className="h-hero-glow" aria-hidden="true" />
        <div className="h-wrap">
          <Reveal>
            <a className="h-pill" href={GITHUB_URL} target="_blank" rel="noreferrer">
              <span className="h-pill-tag">Code on GitHub</span>
              Peer-to-peer, verified, no upload
              <span aria-hidden="true">→</span>
            </a>
          </Reveal>
          <Reveal delay={60}>
            <h1 className="h-hero-title">
              Send files.
              <br />
              <span className="h-hero-serif">Skip</span> the cloud.
            </h1>
          </Reveal>
          <Reveal delay={120}>
            <p className="h-hero-sub">
              Fd9 moves files straight from one browser to another, then proves every byte arrived with SHA-256.
              Nothing is stored on our server, ever.
            </p>
          </Reveal>
          <Reveal delay={170}>
            <div className="h-hero-ctas">
              <button className="btn btn-primary btn-lg" onClick={onSend}>
                Send files
              </button>
              <button className="btn btn-ghost btn-lg" onClick={onReceive}>
                I have a code
              </button>
            </div>
          </Reveal>
          <Reveal delay={210}>
            <div className="h-hero-meta micro">
              <span>No account</span>
              <span>No install</span>
              <span>No size cap</span>
            </div>
          </Reveal>
        </div>

        <Reveal delay={260} className="h-hero-product">
          <ProductWindow />
        </Reveal>
      </section>

      <section className="h-stack" aria-label="Built with">
        <div className="h-wrap h-stack-row">
          {STACK.map((s) => (
            <span key={s} className="h-stack-item">
              {s}
            </span>
          ))}
        </div>
      </section>

      <HandshakeSection />

      <section className="h-section" id="how">
        <div className="h-wrap">
          <SectionHead
            index="01"
            label="How it works"
            title="An introduction, not a delivery."
            sub="The server helps two browsers find each other. After that, it isn't in the conversation."
          />

          <Reveal delay={120}>
            <div className="h-diagram" aria-hidden="true">
              <div className="h-node">
                <span className="micro">Sender</span>
                <strong>Your browser</strong>
              </div>
              <div className="h-edge">
                <span className="h-edge-top">
                  <span className="micro">signaling · handshake only</span>
                </span>
                <span className="h-edge-mid">
                  <span className="h-edge-pulse" />
                  <span className="micro h-edge-label">your files · encrypted · direct</span>
                </span>
              </div>
              <div className="h-node">
                <span className="micro">Receiver</span>
                <strong>Their browser</strong>
              </div>
              <div className="h-node h-node-server">
                <span className="micro">Fd9 server</span>
                <strong>Never sees a byte</strong>
              </div>
            </div>
          </Reveal>

          <div className="h-steps">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 70} className="h-step">
                <div className="micro h-step-n">{s.n}</div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="h-section">
        <div className="h-wrap">
          <SectionHead index="02" label="Capabilities" title="Built for the big file." />
          <div className="h-bento">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 60} className={`h-cell${f.size === "wide" ? " is-wide" : ""}`}>
                {f.meta ? <div className="micro h-cell-meta">{f.meta}</div> : null}
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="h-section h-register">
        <div className="h-wrap h-register-inner">
          <Reveal>
            <div className="micro h-eyebrow">
              <span className="h-index">03</span>Privacy
            </div>
          </Reveal>
          <Reveal delay={60}>
            <blockquote className="h-register-quote">
              If our server vanished the moment your transfer started, the transfer would keep going.
            </blockquote>
          </Reveal>
          <Reveal delay={120}>
            <p className="h-sub">
              Most share links upload your file first and hand out a download. Fd9 never holds the file, so there is
              nothing to leak, retain, or scan.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="h-section">
        <div className="h-wrap">
          <SectionHead
            index="04"
            label="Proof"
            title="Measured, not promised."
            sub="Numbers from real devices on real networks, and the test suite that guards them."
          />
          <div className="h-stats">
            <Reveal className="h-stat">
              <div className="h-stat-value">{FD9_SPEED.peak}</div>
              <div className="micro">peak, Mac ↔ iPhone via relay</div>
            </Reveal>
            <Reveal delay={60} className="h-stat">
              <div className="h-stat-value">3 s</div>
              <div className="micro">network blackout survived mid-transfer</div>
            </Reveal>
            <Reveal delay={120} className="h-stat">
              <div className="h-stat-value">66</div>
              <div className="micro">unit tests across 3 packages</div>
            </Reveal>
            <Reveal delay={180} className="h-stat">
              <div className="h-stat-value">0</div>
              <div className="micro">bytes of your files on our server</div>
            </Reveal>
          </div>
          <Reveal delay={200}>
            <p className="h-footnote">
              Peak measured over 8 parallel connections through a self-hosted TURN relay; sustained was{" "}
              {FD9_SPEED.sustained}. Direct peer-to-peer links, when a network allows them, skip the relay entirely.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="h-section">
        <div className="h-wrap h-split">
          <SectionHead
            index="05"
            label="Under the hood"
            title="A small, typed protocol."
            sub="Every message is validated with a schema on both ends. Files are offered, approved, streamed, then sealed with a hash."
          />
          <Reveal delay={120} className="h-code">
            <div className="h-code-bar">
              <span className="micro">packages/protocol · transfer.ts</span>
            </div>
            <pre>
              <code>
                <span className="c-dim">{"// sender → receiver"}</span>
                {"\n"}
                {"{ "}
                <span className="c-key">type</span>: <span className="c-str">"file-offer"</span>, <span className="c-key">files</span>: [ … ] {"}"}
                {"\n\n"}
                <span className="c-dim">{"// receiver → sender, per file"}</span>
                {"\n"}
                {"{ "}
                <span className="c-key">type</span>: <span className="c-str">"file-offer-response"</span>, … {"}"}
                {"\n\n"}
                <span className="c-dim">{"// bytes written, not just received"}</span>
                {"\n"}
                {"{ "}
                <span className="c-key">type</span>: <span className="c-str">"chunk-ack"</span>, <span className="c-key">confirmedBytes</span> {"}"}
                {"\n\n"}
                <span className="c-dim">{"// the seal"}</span>
                {"\n"}
                {"{ "}
                <span className="c-key">type</span>: <span className="c-str">"file-trailer"</span>, <span className="c-key">sha256Hex</span> {"}"}
              </code>
            </pre>
          </Reveal>
        </div>
      </section>

      <section className="h-section">
        <div className="h-wrap h-split">
          <SectionHead index="06" label="FAQ" title="Questions, answered plainly." />
          <div className="h-faq">
            {FAQ.map((f, i) => (
              <Reveal key={f.q} delay={i * 50}>
                <details className="h-faq-item">
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="h-section h-cta">
        <div className="h-wrap">
          <SectionHead index="07" label="Start" title="Start a transfer" />
          <Reveal delay={120}>
            <div className="entry-grid">
              <EntryCard
                onClick={onSend}
                icon={<IconUpload />}
                title="Send files"
                body="Pick files, share a code, and start sending the moment the other device joins."
              />
              <EntryCard
                onClick={onReceive}
                icon={<IconDownload />}
                title="Receive files"
                body="Enter a code or scan a QR code to connect and approve what comes in."
              />
            </div>
          </Reveal>
          <p className="h-footnote">
            Works in current Chrome, Edge, Firefox and Safari. Large files stream to disk in Chrome and Edge.
          </p>
        </div>
      </section>
    </div>
  );
}
