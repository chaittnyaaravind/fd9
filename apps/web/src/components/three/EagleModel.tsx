import * as THREE from "three";

/**
 * Shared procedural eagle geometry/materials — no downloaded model, no
 * texture photography. Used ONLY by the cinematic intro now
 * (IntroEagleScene.tsx assembles these into a rig with its own animation
 * timeline); the homepage hero no longer renders an eagle at all (removed
 * per the "separate the eagle from the homepage" correction — see
 * HeroScene.tsx). This file used to also export a full `EagleModel` React
 * component (with its own Wing/Eye sub-components and useFrame rig) for the
 * hero to render directly; that component is deleted now that nothing
 * instantiates it, rather than leaving it as dead code.
 */

export const GOLD = "#e0a93a";
export const ICE = "#8fb8c9";
/** Golden eagle coloring: dark umber body/wings, a warmer golden-tan nape — the feature the species is named for. */
export const DARK_PLUMAGE = "#241a12";
export const GOLDEN_NAPE = "#a9823f";
export const BEAK_COLOR = "#2a2420";
export const CERE_COLOR = "#c9a86a";
export const TALON_COLOR = "#161210";
export const LEG_COLOR = "#8a6a3a";

/** Smooth, non-metallic — feathers scatter light, they don't reflect it like polished metal. */
export const PLUMAGE_MATERIAL_PROPS = { color: DARK_PLUMAGE, metalness: 0, roughness: 0.62, envMapIntensity: 0.6 } as const;

/**
 * A wing's COVERT/secondary base — the broad inner section close to the
 * body, smaller and less fingered than the primary fan (buildPrimaryFeather
 * below), which is layered on top of this at the tip. Splitting the wing
 * into a base + a fan of individual primary feathers (instead of one flat
 * extruded plane standing in for the whole wing) is what makes it read as
 * layered feathers rather than a flat triangle — the single most-flagged
 * anatomy problem in the previous version.
 */
export function buildWingCovertGeometry(mirror: boolean): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.05, 0.12);
  shape.lineTo(0.05, 0.48);
  shape.quadraticCurveTo(0.55, 0.52, 1.0, 0.4);
  shape.quadraticCurveTo(0.9, 0.2, 0.75, 0.0);
  shape.quadraticCurveTo(0.5, -0.1, 0.05, 0.12);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 8
  });
  geometry.translate(0, 0, -0.0225);
  // A straight extrude is a flat plane with a flat bevel edge — reads as rigid cardboard
  // under directional lighting regardless of the 2D outline's curve (confirmed via
  // screenshot: the wing looked flat even though the covert's silhouette already has a
  // curved leading edge). Bending the surface gently along the chord (leading-to-trailing,
  // i.e. the shape's own Y axis) gives it actual camber like an airfoil, tapering off
  // toward the wingtip (span, the shape's X axis) where real primaries are stiffer/flatter.
  const pos = geometry.attributes.position;
  const CAMBER = 0.055;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const chordT = THREE.MathUtils.clamp((y + 0.1) / 0.62, 0, 1);
    const spanFalloff = 1 - 0.4 * THREE.MathUtils.clamp((x - 0.05) / 0.95, 0, 1);
    pos.setZ(i, pos.getZ(i) + Math.sin(chordT * Math.PI) * CAMBER * spanFalloff);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  if (mirror) geometry.scale(1, 1, -1);
  return geometry;
}

/**
 * A single long, tapered primary feather — instantiated several times
 * (fanned, each with a slight independent rotation/length) at the wingtip
 * by the caller, rather than one jagged-edged plane standing in for all of
 * them. Narrow and pointed, unlike the broad covert base above.
 */
export function buildPrimaryFeatherGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.07);
  shape.quadraticCurveTo(0.5, 0.09, 0.92, 0.04);
  shape.quadraticCurveTo(1.05, 0.015, 1.12, -0.02);
  shape.quadraticCurveTo(1.0, -0.04, 0.85, -0.045);
  shape.quadraticCurveTo(0.4, -0.05, 0, -0.06);
  shape.lineTo(0, 0.07);

  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 1, curveSegments: 6 });
  geometry.translate(0, 0, -0.009);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildTailGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.4, -0.55);
  shape.quadraticCurveTo(-0.3, 0.0, -0.17, 0.08);
  shape.lineTo(0, 0.16);
  shape.lineTo(0.17, 0.08);
  shape.quadraticCurveTo(0.3, 0.0, 0.4, -0.55);
  shape.lineTo(0.15, -0.34);
  shape.lineTo(0, -0.38);
  shape.lineTo(-0.15, -0.34);
  shape.lineTo(-0.4, -0.55);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2, curveSegments: 6 });
  geometry.translate(0, 0, -0.0175);
  geometry.computeVertexNormals();
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/**
 * A tapered torpedo body via a lathed profile — rounded chest, tapering to
 * the tail. Scaled narrower on X (left-right) after the revolve so it reads
 * as a streamlined body instead of a perfectly round "ball python" cross-
 * section — a fully circular revolve was part of why the previous version
 * read as a generic rounded creature rather than an aerodynamic raptor.
 */
export function buildBodyGeometry(): THREE.LatheGeometry {
  const points = [
    new THREE.Vector2(0.0, -1.0),
    new THREE.Vector2(0.1, -0.82),
    new THREE.Vector2(0.19, -0.45),
    new THREE.Vector2(0.23, -0.05),
    new THREE.Vector2(0.21, 0.35),
    new THREE.Vector2(0.15, 0.6),
    new THREE.Vector2(0.07, 0.74),
    new THREE.Vector2(0.0, 0.8)
  ];
  const geometry = new THREE.LatheGeometry(points, 20);
  geometry.scale(0.82, 1, 1);
  geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A short, tapered neck bridging the body's front tip and the head's back —
 * both of those taper to a point (radius 0) at their own ends, so without
 * an explicit bridging piece the two shapes meet at a pinch rather than a
 * convincing neck. Bulges in the middle, tapers to ~0 at both ends.
 *
 * The head end used to taper straight down to the point with no break,
 * which — combined with the neck and head sharing the same GOLDEN_NAPE
 * color (only the body is the darker plumage color) — let the neck and
 * head read as one continuous smooth shape rather than two distinct parts
 * (confirmed via screenshot: no visible "collar" anywhere along the
 * silhouette). Holding the radius nearly flat for one extra point right
 * before the final taper (0.1 at both 0.14 and 0.18) creates a small ruff-
 * like shoulder — raptors have a visible feathered collar at the base of
 * the skull — instead of one smooth curve into the head.
 */
export function buildNeckGeometry(): THREE.LatheGeometry {
  const points = [
    new THREE.Vector2(0.0, -0.22),
    new THREE.Vector2(0.08, -0.14),
    new THREE.Vector2(0.125, -0.03),
    new THREE.Vector2(0.13, 0.08),
    new THREE.Vector2(0.1, 0.14),
    new THREE.Vector2(0.1, 0.18),
    new THREE.Vector2(0.0, 0.23)
  ];
  const geometry = new THREE.LatheGeometry(points, 16);
  geometry.scale(0.85, 1, 1);
  geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Narrower and more angular than a plain circular revolve (X-scaled down
 * after the lathe, same technique as the body) — golden eagles read as
 * serious partly through a head that's compressed side-to-side with a flat-
 * ish crown, not a round ball. The brow ridge that does most of the "fierce"
 * work is a SEPARATE piece (buildBrowGeometry) layered on top, since a
 * lathe revolve is radially symmetric and can't produce an asymmetric
 * overhanging ridge on its own.
 *
 * The front half (positive z, toward the beak) used to taper smoothly all
 * the way to a point at the same rate as the back half — which, combined
 * with the beak's own taper starting from almost the same radius, made the
 * whole head+beak read as one continuous cone/egg with no face at all
 * (confirmed as the dominant silhouette problem across every act's
 * screenshots, not a lighting or camera issue). Keeping the radius broad
 * through most of the front half and concentrating the taper-to-point into
 * the last short stretch gives a distinct, blunter face/cere area that
 * visibly breaks before the beak begins, instead of one smooth taper.
 *
 * A second pass (still confirmed via screenshot, this time at side/three-
 * quarter angles) found the crown still read as a tall dome because the
 * widest point sat mid-profile with a long smooth climb/fall either side.
 * Widening the brow-level shelf (0.17 instead of 0.165) and holding it
 * nearly flat from -0.14 to 0.0 flattens the actual crown; shortening the
 * front taper further (ending at 0.32 instead of 0.4) makes the face-to-
 * beak break read faster/blunter rather than as a long sloped forehead.
 */
export function buildHeadGeometry(): THREE.LatheGeometry {
  const points = [
    new THREE.Vector2(0.0, -0.4),
    new THREE.Vector2(0.14, -0.32),
    new THREE.Vector2(0.17, -0.14),
    new THREE.Vector2(0.155, 0.0),
    new THREE.Vector2(0.1, 0.14),
    new THREE.Vector2(0.04, 0.26),
    new THREE.Vector2(0.0, 0.32)
  ];
  const geometry = new THREE.LatheGeometry(points, 16);
  geometry.scale(0.74, 1, 0.92);
  geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A shallow dome CAP (thetaLength cut short, same partial-sphere technique
 * as buildLidGeometry below) rather than a full sphere — a full sphere,
 * even scaled flat, is still a smooth ellipsoid from every angle and reads
 * as a loose ball sitting beside the eye (confirmed in screenshots: looked
 * like a second pale eyeball stacked above the real one). Cutting it to a
 * cap gives it a flatter, shelf-like underside so the silhouette breaks
 * harder at the edge instead of curving smoothly all the way around — the
 * open underside is never seen since it sits flush against the head mesh,
 * the same assumption buildLidGeometry already relies on.
 */
export function buildBrowGeometry(): THREE.SphereGeometry {
  return new THREE.SphereGeometry(0.095, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.38);
}

/**
 * The eye's sclera base — previously a FULL sphere (visible as a complete circular
 * silhouette from every angle, including side/three-quarter views, where it read as a
 * second loose eyeball bulging off the head rather than a socket — confirmed in
 * screenshots at the flight/landing beats, not just front-on). Capped to a forward-facing
 * dome (thetaLength ~0.6*PI, a bit deeper than the eyelid's own cap below) so the open
 * back half — embedded into the head mesh, never visible — doesn't contribute a round
 * outline when the eye is viewed from the side.
 */
export function buildEyeScleraGeometry(): THREE.SphereGeometry {
  return new THREE.SphereGeometry(0.036, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
}

/**
 * All three beak cones below are baked to point forward along +Z with
 * their BASE at the local origin and tip at z=+height — not the
 * ConeGeometry default (apex at +Y, centered on the origin). Hand-deriving
 * the right combination of per-instance rotations to point a default cone
 * "forward" through the head's own rotation and the root's own rotation
 * produced a beak pointing down-left into empty space (confirmed via a
 * debug render with the upper mandible set to a bright, unmissable color —
 * it existed, it was just oriented wrong). Baking the orientation into the
 * geometry itself means the assembly code only needs plain position
 * offsets along a consistent forward axis, the same pattern already used
 * for the body/head/neck lathes.
 */
function buildForwardCone(radius: number, height: number): THREE.ConeGeometry {
  const geometry = new THREE.ConeGeometry(radius, height, 10);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, 0, height / 2);
  return geometry;
}

/**
 * The hooked upper mandible's base segment — tapers toward the hook tip piece, which is
 * angled more steeply downward (see IntroEagleScene's assembly). Previously 0.058 x 0.28 —
 * thin and long relative to the head, reading as a "snout" rather than the short, strong
 * beak the brief calls for (confirmed via screenshot comparison against the head's own
 * ~0.23 width). Thickened and shortened so the base alone is visibly stout.
 */
export function buildBeakUpperGeometry(): THREE.ConeGeometry {
  return buildForwardCone(0.07, 0.19);
}

/**
 * The hook tip — attached past the end of the base segment, angled more steeply downward
 * in the assembly to read as hooked rather than straight. Enlarged and lengthened slightly
 * from 0.03 x 0.09 so the hook itself is a distinct, visible feature rather than a sliver.
 */
export function buildBeakHookGeometry(): THREE.ConeGeometry {
  return buildForwardCone(0.038, 0.11);
}

/** Shorter and straighter than the upper mandible — real raptor lower mandibles aren't hooked. */
export function buildBeakLowerGeometry(): THREE.ConeGeometry {
  return buildForwardCone(0.05, 0.13);
}

/**
 * The fleshy band at the base of the upper beak, where it meets the forehead — a
 * flattened torus segment, not a full ring (ceres don't wrap under the beak). Enlarged
 * to match the thickened beak base above — at the old 0.052/0.016 it was narrower than
 * the new beak base and sat hidden inside it instead of wrapping visibly around it.
 */
export function buildCereGeometry(): THREE.TorusGeometry {
  return new THREE.TorusGeometry(0.066, 0.02, 8, 12, Math.PI * 1.3);
}

/** A tapered leg segment above the talons — needed for a convincing landing pose, not just bare talon cones floating under the body. */
export function buildLegGeometry(): THREE.CylinderGeometry {
  return new THREE.CylinderGeometry(0.028, 0.02, 0.22, 8);
}

/** A thin, nearly-flat cap — scales on Y to blink. Rig contract calls this "lidL"/"lidR". */
export function buildLidGeometry(): THREE.SphereGeometry {
  return new THREE.SphereGeometry(0.042, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
}

let irisTextureCache: THREE.CanvasTexture | null = null;

/**
 * A radial-gradient amber iris (pupil → iris → limbal ring) plus a small
 * offset catchlight, drawn with the 2D canvas API at runtime — no texture
 * file, no third-party asset, just code. Cached at module scope since the
 * drawing is identical for every eye instance.
 */
export function buildIrisTexture(): THREE.CanvasTexture {
  if (irisTextureCache) return irisTextureCache;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;

  // Limbal ring (the dark outer edge real irises have) out to the iris body.
  const iris = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.46);
  iris.addColorStop(0, "#1a1008");
  iris.addColorStop(0.18, "#1a1008");
  iris.addColorStop(0.32, "#b5792a");
  iris.addColorStop(0.55, "#e0a93a");
  iris.addColorStop(0.78, "#9a6a28");
  iris.addColorStop(1, "#140d06");
  ctx.fillStyle = iris;
  ctx.fillRect(0, 0, size, size);

  // Fine radial fibers — what makes an iris read as fibrous rather than a flat gradient.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 48; i++) {
    ctx.rotate((Math.PI * 2) / 48);
    ctx.strokeStyle = i % 2 === 0 ? "#3a2510" : "#f0c060";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(size * 0.09, 0);
    ctx.lineTo(size * 0.45, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Pupil.
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = "#070503";
  ctx.fill();

  // Small offset catchlight — restrained, not a blown-out highlight.
  ctx.beginPath();
  ctx.ellipse(cx - size * 0.1, cy - size * 0.12, size * 0.04, size * 0.026, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 248, 230, 0.85)";
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  irisTextureCache = texture;
  return texture;
}
