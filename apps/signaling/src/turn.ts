import { createHmac } from "node:crypto";
import type { TurnServer } from "@fd9/protocol";
import { env } from "./env.js";

/**
 * Mints credentials for whatever TURN service TURN_URLS points at — this is
 * deliberately provider-agnostic, not tied to any one vendor:
 *   - TURN_SECRET: coturn-style shared secret (use-auth-secret), works with
 *     any self-hosted or hosted coturn instance that shares the same secret.
 *   - TURN_STATIC_USERNAME/TURN_STATIC_CREDENTIAL: a fixed credential pair,
 *     for a TURN service that hands those out directly instead of a secret.
 * Swapping TURN providers later only ever means changing env vars here —
 * no code in this file or the client needs to know which provider it is.
 * If TURN_URLS/credentials aren't configured, only STUN is returned and the
 * client surfaces that honestly instead of pretending relay is available.
 */
/**
 * Builds the FULL ice server list: STUN, the primary TURN provider (if
 * configured), and a fallback TURN provider (if configured) — all three
 * categories are independent and additive, never mutually exclusive. ICE
 * itself already prefers host/srflx pairs over any relay pair by priority,
 * and tries every relay entry it's given, so simply including both TURN
 * providers here (rather than picking one) is what makes neither of them a
 * single point of failure: if the primary (e.g. self-hosted coturn) has an
 * outage, ICE still has the fallback's candidates to fall back to, with no
 * client-side retry logic required.
 */
export function buildIceServers(peerId: string): { servers: TurnServer[]; ttlSeconds: number } {
  const servers: TurnServer[] = env.stunUrls.map((url) => ({ urls: [url] }));
  let ttlSeconds = 0;

  if (env.turnUrls.length > 0) {
    if (env.turnSecret) {
      const ttl = env.turnCredentialTtlSeconds;
      const username = `${Math.floor(Date.now() / 1000) + ttl}:${peerId}`;
      const credential = createHmac("sha1", env.turnSecret).update(username).digest("base64");
      servers.push({ urls: env.turnUrls, username, credential });
      ttlSeconds = Math.max(ttlSeconds, ttl);
    } else if (env.turnStaticUsername && env.turnStaticCredential) {
      servers.push({ urls: env.turnUrls, username: env.turnStaticUsername, credential: env.turnStaticCredential });
      ttlSeconds = Math.max(ttlSeconds, env.turnCredentialTtlSeconds);
    }
  }

  if (env.fallbackTurnUrls.length > 0 && env.fallbackTurnStaticUsername && env.fallbackTurnStaticCredential) {
    servers.push({
      urls: env.fallbackTurnUrls,
      username: env.fallbackTurnStaticUsername,
      credential: env.fallbackTurnStaticCredential
    });
    ttlSeconds = Math.max(ttlSeconds, env.turnCredentialTtlSeconds);
  }

  return { servers, ttlSeconds };
}

/** Cloudflare credentials live 24 h; reuse one set for 12 h so each visitor doesn't cost an API call. */
const CLOUDFLARE_TTL_SECONDS = 86400;
const CLOUDFLARE_REUSE_MS = 12 * 3600 * 1000;
let cloudflareCache: { servers: TurnServer[]; expiresAt: number } | null = null;
let cloudflareInFlight: Promise<TurnServer[]> | null = null;

/** Fetches (or reuses) Cloudflare TURN servers. Returns [] when not configured or Cloudflare is unreachable, so signaling never fails because of TURN. */
export async function cloudflareTurnServers(fetchImpl: typeof fetch = fetch, now = Date.now()): Promise<TurnServer[]> {
  if (!env.cloudflareTurnKeyId || !env.cloudflareTurnApiToken) return [];
  if (cloudflareCache && cloudflareCache.expiresAt > now) return cloudflareCache.servers;
  if (cloudflareInFlight) return cloudflareInFlight;

  cloudflareInFlight = (async () => {
    try {
      const res = await fetchImpl(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.cloudflareTurnKeyId!)}/credentials/generate-ice-servers`,
        {
          method: "POST",
          headers: { authorization: `Bearer ${env.cloudflareTurnApiToken}`, "content-type": "application/json" },
          body: JSON.stringify({ ttl: CLOUDFLARE_TTL_SECONDS }),
          signal: AbortSignal.timeout(5000)
        }
      );
      if (!res.ok) throw new Error(`Cloudflare TURN returned ${res.status}`);
      const body = (await res.json()) as { iceServers?: Array<{ urls: string | string[]; username?: string; credential?: string }> };
      const servers: TurnServer[] = (body.iceServers ?? [])
        .filter((s) => s.username && s.credential)
        .map((s) => ({ urls: Array.isArray(s.urls) ? s.urls : [s.urls], username: s.username, credential: s.credential }))
        .filter((s) => s.urls.length > 0);
      cloudflareCache = { servers, expiresAt: now + CLOUDFLARE_REUSE_MS };
      return servers;
    } catch {
      return cloudflareCache?.servers ?? [];
    } finally {
      cloudflareInFlight = null;
    }
  })();
  return cloudflareInFlight;
}

/** Test hook. */
export function resetCloudflareTurnCache(): void {
  cloudflareCache = null;
  cloudflareInFlight = null;
}

/** buildIceServers plus Cloudflare TURN (when configured) — what the server actually hands to browsers. */
export async function iceServersFor(peerId: string): Promise<{ servers: TurnServer[]; ttlSeconds: number }> {
  const base = buildIceServers(peerId);
  const cloudflare = await cloudflareTurnServers();
  if (cloudflare.length === 0) return base;
  return { servers: [...base.servers, ...cloudflare], ttlSeconds: Math.max(base.ttlSeconds, 3600) };
}
