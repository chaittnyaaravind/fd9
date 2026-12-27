import { chromium, expect, test } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/**
 * Phase 5 of the throughput audit, real-browser half: drives the EXACT
 * production send/receive path (SenderEngine/ReceiverEngine, real
 * RTCDataChannel, real OPFS writes) against the local dev server, using
 * benchmark mode's SyntheticChunkSource instead of a real file on disk —
 * so this can actually run 1-4 GiB "files" without the test itself paying
 * real disk I/O to create fixtures, and without the sandbox-network
 * limitations that make STUN/TURN unusable here (see connection-smoke.spec.ts):
 * this is two browser contexts on localhost, both using host candidates
 * only, which doesn't touch STUN/TURN at all.
 *
 * This measures the DATA PLANE correctly (real DataChannel, real OPFS
 * storage, real WASM hashing, real backpressure) — it does NOT measure
 * real cross-network conditions (that needs Test matrix step 8: real
 * Mac<->Android on the same LAN, which this sandbox cannot do). Treat the
 * numbers here as "is the pipeline itself correct and not pathologically
 * slow", not as a production throughput guarantee.
 */
const WEB_URL = process.env.FD9_BENCH_WEB_URL ?? "/";
const SIZES_MIB = (process.env.FD9_BENCH_SIZES_MIB ?? "10,256,1024,2048").split(",").map((s) => parseInt(s.trim(), 10));

interface BenchResult {
  sizeMiB: number;
  result: "PASS" | "FAIL";
  timeSec: number;
  avgMBs: number;
  peakInFlightBytes: number;
  peakPendingWrites: number;
  errorLocation: string;
}

const results: BenchResult[] = [];

test.afterAll(() => {
  console.log("\nSIZE(MiB)\tRESULT\tTIME(s)\tAVG MB/s\tMAX inFlight\tMAX pendingWrites\tERROR");
  for (const r of results) {
    console.log(`${r.sizeMiB}\t${r.result}\t${r.timeSec.toFixed(1)}\t${r.avgMBs.toFixed(1)}\t${r.peakInFlightBytes}\t${r.peakPendingWrites}\t${r.errorLocation}`);
  }
});

for (const sizeMiB of SIZES_MIB) {
  test(`benchmark mode: ${sizeMiB} MiB synthetic transfer completes correctly with bounded memory`, async ({ browser }) => {
    test.setTimeout(600_000);
    const sizeBytes = sizeMiB * 1024 * 1024;

    const senderCtx = await browser.newContext();
    // Fresh Playwright contexts are incognito-like, and Chromium caps their
    // storage quota (a 1 GiB OPFS write fails there). FD9_BENCH_PERSISTENT=1
    // gives the receiver a real on-disk profile, i.e. a normal visitor's quota.
    const profileDir = process.env.FD9_BENCH_PERSISTENT ? mkdtempSync(path.join(tmpdir(), "fd9-bench-")) : null;
    const receiverCtx = profileDir
      ? await chromium.launchPersistentContext(profileDir, { baseURL: test.info().project.use.baseURL, reducedMotion: "reduce" })
      : await browser.newContext();
    const sender = await senderCtx.newPage();
    const receiver = await receiverCtx.newPage();
    if (process.env.FD9_BENCH_DEBUG) {
      // Counts how many RTCPeerConnections are connected at once (primary + independent lanes).
      await receiver.addInitScript(() => {
        const w = window as unknown as { __benchMaxConnected: number };
        w.__benchMaxConnected = 0;
        let connected = 0;
        const Orig = window.RTCPeerConnection;
        window.RTCPeerConnection = class extends Orig {
          constructor(...args: ConstructorParameters<typeof RTCPeerConnection>) {
            super(...args);
            let counted = false;
            this.addEventListener("connectionstatechange", () => {
              if (this.connectionState === "connected" && !counted) { counted = true; connected++; w.__benchMaxConnected = Math.max(w.__benchMaxConnected, connected); }
              else if (counted && (this.connectionState === "closed" || this.connectionState === "failed")) { counted = false; connected--; }
            });
          }
        } as typeof RTCPeerConnection;
      });
      for (const [who, p] of [["sender", sender], ["receiver", receiver]] as const) {
        p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log(`[${who}] ${m.type()}: ${m.text().slice(0, 300)}`); });
        p.on("pageerror", (e) => console.log(`[${who}] pageerror: ${e.message}`));
        p.on("crash", () => console.log(`[${who}] CRASHED`));
        p.on("close", () => console.log(`[${who}] closed`));
      }
    }

    let errorLocation = "";
    let peakInFlightBytes = 0;
    let peakPendingWrites = 0;
    let polling = true;

    async function poll() {
      while (polling) {
        try {
          const d = await receiver.evaluate(() => (window as unknown as { __fd9ReceiveDiagnostics?: { inFlightBytes: number; pendingWrites: number } }).__fd9ReceiveDiagnostics);
          if (d) {
            peakInFlightBytes = Math.max(peakInFlightBytes, d.inFlightBytes ?? 0);
            peakPendingWrites = Math.max(peakPendingWrites, d.pendingWrites ?? 0);
          }
        } catch {
          /* page mid-navigation — skip this tick */
        }
        await new Promise((r) => setTimeout(r, 300));
      }
    }
    const pollDone = poll();

    const t0 = Date.now();
    let result: BenchResult["result"] = "FAIL";
    try {
      await sender.goto(WEB_URL);
      await sender.getByRole("button", { name: /^send files pick/i }).click();
      // The Send route (and the store it owns) is a lazy chunk.
      await sender.waitForFunction(() => Boolean((window as unknown as { __fd9Store?: unknown }).__fd9Store));
      await sender.evaluate((bytes) => {
        const store = (window as unknown as { __fd9Store: { getState(): { startSendingBenchmark(n: number): Promise<void> } } }).__fd9Store;
        void store.getState().startSendingBenchmark(bytes);
      }, sizeBytes);

      const code = await sender.locator(".room-code").innerText({ timeout: 15_000 });

      await receiver.goto(WEB_URL);
      await receiver.getByRole("button", { name: /^receive files enter/i }).click();
      await receiver.getByLabel("Room code").fill(code);
      await receiver.getByRole("button", { name: /join session/i }).click();
      await expect(receiver.getByText("Incoming files")).toBeVisible({ timeout: 10_000 });
      if (process.env.FD9_BENCH_DISCARD) {
        // Network + pipeline only: chunks are decoded and hashed but never written to storage.
        await receiver.evaluate(() => (window as unknown as { __fd9Store: { getState(): { acceptIncomingBenchmarkDiscard(): void } } }).__fd9Store.getState().acceptIncomingBenchmarkDiscard());
      } else {
        await receiver.getByRole("button", { name: /^accept( anyway)?$/i }).click();
      }

      const failedLocator = receiver.locator(".error-text, .banner.is-failed");
      const outcome = await Promise.race([
        receiver.getByText("Files received").waitFor({ timeout: 580_000 }).then(() => "received" as const),
        failedLocator.first().waitFor({ timeout: 580_000 }).then(() => "failed" as const)
      ]).catch((e) => { if (process.env.FD9_BENCH_DEBUG) console.log("race rejected:", String(e).slice(0, 300)); return "timeout" as const; });

      if (process.env.FD9_BENCH_DEBUG) {
        // Independent peer lanes the receiver accepted (each is its own RTCPeerConnection).
        const lanes = await receiver.evaluate(() => (window as unknown as { __benchMaxConnected?: number }).__benchMaxConnected ?? -1);
        console.log(`receiver peak connected RTCPeerConnections: ${lanes}`);
      }
      if (outcome === "received") {
        await expect(sender.getByText("Files sent")).toBeVisible({ timeout: 20_000 });
        result = "PASS";
      } else if (outcome === "failed") {
        errorLocation = await failedLocator.first().innerText().catch(() => "(unknown failure)");
      } else {
        errorLocation = `timeout — last diagnostics: inFlight=${peakInFlightBytes} pendingWrites=${peakPendingWrites}`;
      }
    } catch (err) {
      errorLocation = err instanceof Error ? err.message : String(err);
    } finally {
      polling = false;
      await pollDone;
      const elapsedSec = (Date.now() - t0) / 1000;
      results.push({
        sizeMiB,
        result,
        timeSec: elapsedSec,
        avgMBs: sizeBytes / (1024 * 1024) / elapsedSec,
        peakInFlightBytes,
        peakPendingWrites,
        errorLocation
      });
      await senderCtx.close();
      await receiverCtx.close();
      if (profileDir) rmSync(profileDir, { recursive: true, force: true });
    }

    expect(result, errorLocation).toBe("PASS");
    // The actual Phase 4/backpressure claim under test: received-but-
    // unwritten bytes stay bounded regardless of file size, same bound as
    // receiver-backpressure.test.ts's unit-level proof, now against a REAL
    // DataChannel + real OPFS instead of fakes.
    expect(peakInFlightBytes, `inFlightBytes grew unbounded at size=${sizeMiB}MiB`).toBeLessThan(64 * 1024 * 1024);
  });
}
