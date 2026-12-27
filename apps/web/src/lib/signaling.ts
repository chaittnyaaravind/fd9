/**
 * Signaling address and health check, kept apart from state/session.ts so the
 * homepage and footer can wake the server and show its status without
 * pulling the whole transfer engine (WebRTC, hashing, schemas) into the entry
 * bundle.
 */
export function resolveSignalingUrl(): string {
  const configured = import.meta.env.VITE_SIGNALING_URL as string | undefined;
  if (configured) return configured;
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.hostname}:8787`;
}

let signalingHealthPromise: Promise<boolean> | null = null;

/**
 * One GET of the signaling server's /healthz per page load, shared by every caller: it wakes a host that
 * sleeps when idle (Render free tier) before the user picks a file, and its result drives the footer's
 * status dot. Resolves false on any failure; the real connection attempt reports its own errors.
 */
export function signalingHealth(): Promise<boolean> {
  if (!signalingHealthPromise) {
    const url = resolveSignalingUrl().replace(/^ws/, "http").replace(/\/?$/, "/healthz");
    signalingHealthPromise = fetch(url, { cache: "no-store" })
      .then((res) => res.ok)
      .catch(() => false);
  }
  return signalingHealthPromise;
}

export function warmUpSignaling(): void {
  void signalingHealth();
}
