/**
 * Deliberately zero heavy runtime imports (no three, no gsap) — same reason
 * as eagleLaunchState.ts: this is imported by the EAGER IntroSequence.tsx
 * (which owns the GSAP timeline) and by the LAZY IntroEagleScene.tsx (which
 * reads it every frame). Importing even one small export from a module
 * that has `import * as THREE from "three"` at module scope pulls that
 * whole module into every chunk that imports it.
 *
 * The camera is always positioned at the eagle's current world position
 * PLUS camOff{X,Y,Z}, looking at the eagle's position plus lookOff{X,Y,Z} —
 * not two independent sets of absolute coordinates. This is what makes a
 * "camera follows the eagle through the flight" shot possible: Acts 1-2
 * keep eagleX/Y/Z at 0 (the eagle doesn't move yet) so camOff/lookOff work
 * exactly like the old absolute camY/camZ/lookY/lookZ fields did; Acts 3-5
 * move eagleX/Y/Z through world space while camOff/lookOff stay a fixed
 * (or deliberately changing, for a shot change) offset, and the camera
 * comes along for free.
 */
export interface IntroTimelineState {
  /** The eagle's own world position — 0,0,0 through Acts 1-2 (reveal holds still); animated in Acts 3-5 (takeoff/flight/landing). */
  eagleX: number;
  eagleY: number;
  eagleZ: number;
  /** Heading (yaw) and roll (bank) on top of the rig's own small idle rotation. */
  eagleYaw: number;
  eagleBank: number;
  /** Camera position = eagle position + this offset. */
  camOffX: number;
  camOffY: number;
  camOffZ: number;
  /** Look-at target = eagle position + this offset. */
  lookOffX: number;
  lookOffY: number;
  lookOffZ: number;
  camFov: number;
  /** 0 = closed, 1 = open. */
  eyesOpen: number;
  /** 0 = tucked, 1 = fully spread. */
  wingSpread: number;
  /** 0 = wings still (gliding/reveal pose), 1 = full takeoff/flight flap amplitude. The oscillation itself is driven by the rig's own frame clock (see IntroWing) — this is only the GSAP-tweened envelope, so there's exactly one writer of the actual flap angle. */
  flapEnvelope: number;
  /** 0 = tucked against the body, 1 = extended down for landing. */
  legExtend: number;
  /** 0 = darkness, 1 = fully lit. */
  lightIntensity: number;
  /** 0 = crouched/low, 1 = settled reveal pose. */
  bodyRise: number;
  /** 0 = the intro's black void, 1 = the flight sequence's golden-hour sky/fog palette. */
  skyWarmth: number;
  /** 0 = landing platform hidden/not yet built, 1 = fully present — faded in ahead of the landing approach, not teleported in. */
  platformReveal: number;
}

/**
 * camOffZ=3.6 (and lookOffZ=0.9) are the same values the earlier
 * Acts-1-2-only version used as absolute camZ/lookZ — deliberate, not
 * round numbers: the rig's head/beak extends to world-z ~1.08 (body origin
 * at 0 + the head group's +0.78 z offset + the beak's own +0.3 z), so a
 * camera any closer than ~1.5 clips through the geometry instead of
 * framing it — found via a screenshot showing a giant, edge-of-frame,
 * clearly-too-close low-poly fragment, not derived on paper in advance.
 */
export function createIntroTimelineState(): IntroTimelineState {
  return {
    eagleX: 0,
    eagleY: 0,
    eagleZ: 0,
    eagleYaw: 0,
    eagleBank: 0,
    camOffX: 0,
    camOffY: 0.2,
    camOffZ: 3.6,
    lookOffX: 0,
    lookOffY: 0.2,
    lookOffZ: 0.9,
    camFov: 35,
    eyesOpen: 0,
    wingSpread: 0,
    flapEnvelope: 0,
    legExtend: 0,
    lightIntensity: 0,
    bodyRise: 0,
    skyWarmth: 0,
    platformReveal: 0
  };
}
