import { afterEach, describe, expect, it } from "vitest";
import { env } from "../src/env.js";
import { buildIceServers, cloudflareTurnServers, resetCloudflareTurnCache } from "../src/turn.js";

const original = {
  turnUrls: env.turnUrls,
  turnSecret: env.turnSecret,
  turnStaticUsername: env.turnStaticUsername,
  turnStaticCredential: env.turnStaticCredential,
  fallbackTurnUrls: env.fallbackTurnUrls,
  fallbackTurnStaticUsername: env.fallbackTurnStaticUsername,
  fallbackTurnStaticCredential: env.fallbackTurnStaticCredential
};

function reset() {
  env.turnUrls = original.turnUrls;
  env.turnSecret = original.turnSecret;
  env.turnStaticUsername = original.turnStaticUsername;
  env.turnStaticCredential = original.turnStaticCredential;
  env.fallbackTurnUrls = original.fallbackTurnUrls;
  env.fallbackTurnStaticUsername = original.fallbackTurnStaticUsername;
  env.fallbackTurnStaticCredential = original.fallbackTurnStaticCredential;
}

describe("buildIceServers", () => {
  afterEach(reset);

  it("returns only STUN servers when no TURN provider is configured", () => {
    env.turnUrls = [];
    env.fallbackTurnUrls = [];
    const { servers, ttlSeconds } = buildIceServers("peer1");
    expect(servers.every((s) => !JSON.stringify(s.urls).includes("turn:"))).toBe(true);
    expect(ttlSeconds).toBe(0);
  });

  it("mints an HMAC-secret credential for the primary provider when TURN_SECRET is set", () => {
    env.turnUrls = ["turn:primary.example.com:3478"];
    env.turnSecret = "shh";
    env.turnStaticUsername = undefined;
    env.turnStaticCredential = undefined;
    env.fallbackTurnUrls = [];
    const { servers, ttlSeconds } = buildIceServers("peer1");
    const primary = servers.find((s) => JSON.stringify(s.urls).includes("primary.example.com"));
    expect(primary).toBeDefined();
    expect(primary!.username).toContain("peer1");
    expect(primary!.credential).toBeTruthy();
    expect(ttlSeconds).toBeGreaterThan(0);
  });

  it("adds the fallback provider ALONGSIDE the primary — neither replaces the other", () => {
    env.turnUrls = ["turn:primary.example.com:3478"];
    env.turnSecret = "shh";
    env.fallbackTurnUrls = ["turn:fallback.example.com:80", "turn:fallback.example.com:443?transport=tcp"];
    env.fallbackTurnStaticUsername = "openrelayproject";
    env.fallbackTurnStaticCredential = "openrelayproject";

    const { servers } = buildIceServers("peer1");
    const primary = servers.find((s) => JSON.stringify(s.urls).includes("primary.example.com"));
    const fallback = servers.find((s) => JSON.stringify(s.urls).includes("fallback.example.com"));
    expect(primary, "primary provider missing").toBeDefined();
    expect(fallback, "fallback provider missing").toBeDefined();
    expect(fallback!.username).toBe("openrelayproject");
  });

  it("serves the fallback alone when only it is configured (primary TURN down/unconfigured)", () => {
    env.turnUrls = [];
    env.turnSecret = undefined;
    env.fallbackTurnUrls = ["turn:fallback.example.com:80"];
    env.fallbackTurnStaticUsername = "openrelayproject";
    env.fallbackTurnStaticCredential = "openrelayproject";

    const { servers, ttlSeconds } = buildIceServers("peer1");
    const fallback = servers.find((s) => JSON.stringify(s.urls).includes("fallback.example.com"));
    expect(fallback).toBeDefined();
    expect(ttlSeconds).toBeGreaterThan(0);
  });
});

describe("cloudflareTurnServers", () => {
  afterEach(() => {
    env.cloudflareTurnKeyId = undefined;
    env.cloudflareTurnApiToken = undefined;
    resetCloudflareTurnCache();
  });

  const reply = (status: number, body: unknown) =>
    (async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

  it("returns nothing (and never calls out) when not configured", async () => {
    let called = false;
    const servers = await cloudflareTurnServers((async () => { called = true; return new Response("{}"); }) as unknown as typeof fetch);
    expect(servers).toEqual([]);
    expect(called).toBe(false);
  });

  it("keeps only the credentialed TURN entries and reuses them", async () => {
    env.cloudflareTurnKeyId = "key";
    env.cloudflareTurnApiToken = "tok";
    let calls = 0;
    const f = (async (url: string, init: RequestInit) => {
      calls++;
      expect(url).toContain("/v1/turn/keys/key/credentials/generate-ice-servers");
      expect((init.headers as Record<string, string>).authorization).toBe("Bearer tok");
      return new Response(JSON.stringify({ iceServers: [{ urls: ["stun:stun.cloudflare.com:3478"] }, { urls: ["turn:turn.cloudflare.com:3478?transport=udp", "turns:turn.cloudflare.com:443?transport=tcp"], username: "u", credential: "c" }] }), { status: 201 });
    }) as unknown as typeof fetch;
    const first = await cloudflareTurnServers(f, 1000);
    expect(first).toEqual([{ urls: ["turn:turn.cloudflare.com:3478?transport=udp", "turns:turn.cloudflare.com:443?transport=tcp"], username: "u", credential: "c" }]);
    await cloudflareTurnServers(f, 2000);
    expect(calls).toBe(1);
  });

  it("degrades to no TURN when Cloudflare errors", async () => {
    env.cloudflareTurnKeyId = "key";
    env.cloudflareTurnApiToken = "bad";
    expect(await cloudflareTurnServers(reply(401, { error: "unauthorized" }))).toEqual([]);
  });
});
