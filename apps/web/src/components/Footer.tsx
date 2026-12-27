import { useEffect, useState } from "react";
import { GITHUB_URL, LINKEDIN_URL, CREATOR_NAME } from "../lib/creatorLinks.js";
import { signalingHealth } from "../state/session.js";
import type { RoutePath } from "./Nav.js";

interface Props {
  onNavigate: (path: RoutePath) => void;
}

const REPO_URL = `${GITHUB_URL}/fd9`;

type Status = "checking" | "waking" | "up" | "down";

const STATUS_TEXT: Record<Status, string> = {
  checking: "Checking signaling…",
  waking: "Signaling waking up",
  up: "Signaling operational",
  down: "Signaling offline"
};

/** Live status of the signaling server, from the same /healthz request that wakes it on page load. */
function useSignalingStatus(): Status {
  const [status, setStatus] = useState<Status>("checking");
  useEffect(() => {
    let settled = false;
    const slow = window.setTimeout(() => {
      if (!settled) setStatus("waking");
    }, 2500);
    signalingHealth().then((ok) => {
      settled = true;
      window.clearTimeout(slow);
      setStatus(ok ? "up" : "down");
    });
    return () => window.clearTimeout(slow);
  }, []);
  return status;
}

export function Footer({ onNavigate }: Props) {
  const status = useSignalingStatus();
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <div className="wordmark">Fd9</div>
          <p>Files from one browser to another, verified, never stored.</p>
          <div className={`footer-status is-${status}`} role="status">
            <span className="footer-status-dot" aria-hidden="true" />
            {STATUS_TEXT[status]}
          </div>
        </div>
        <div className="footer-col">
          <div className="footer-col-title">Product</div>
          <button className="footer-link footer-link-button" onClick={() => onNavigate("/send")}>
            Send files
          </button>
          <button className="footer-link footer-link-button" onClick={() => onNavigate("/receive")}>
            Receive files
          </button>
          <button className="footer-link footer-link-button" onClick={() => onNavigate("/how-it-works")}>
            How it works
          </button>
        </div>
        <div className="footer-col">
          <div className="footer-col-title">Project</div>
          <a className="footer-link" href={REPO_URL} target="_blank" rel="noreferrer">
            Source code
          </a>
          <a className="footer-link" href={`${REPO_URL}#readme`} target="_blank" rel="noreferrer">
            Architecture notes
          </a>
          <button className="footer-link footer-link-button" onClick={() => onNavigate("/creator")}>
            Creator
          </button>
        </div>
        <div className="footer-col">
          <div className="footer-col-title">Connect</div>
          <a className="footer-link" href={GITHUB_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a className="footer-link" href={LINKEDIN_URL} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>
          © {year} {CREATOR_NAME}
        </span>
        <span>Your files never touch our server.</span>
      </div>
    </footer>
  );
}
