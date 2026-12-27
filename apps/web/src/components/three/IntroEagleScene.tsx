import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  BEAK_COLOR,
  CERE_COLOR,
  DARK_PLUMAGE,
  GOLD,
  GOLDEN_NAPE,
  ICE,
  LEG_COLOR,
  PLUMAGE_MATERIAL_PROPS,
  TALON_COLOR,
  buildBeakHookGeometry,
  buildBeakLowerGeometry,
  buildBeakUpperGeometry,
  buildBodyGeometry,
  buildBrowGeometry,
  buildCereGeometry,
  buildEyeScleraGeometry,
  buildHeadGeometry,
  buildIrisTexture,
  buildLegGeometry,
  buildLidGeometry,
  buildNeckGeometry,
  buildPrimaryFeatherGeometry,
  buildTailGeometry,
  buildWingCovertGeometry
} from "./EagleModel.js";
import type { IntroTimelineState } from "../../lib/introTimelineState.js";

export type { IntroTimelineState };

/**
 * The full cinematic intro rig: DARKNESS -> EYES_REVEAL -> EAGLE_REVEAL ->
 * TAKEOFF -> FLIGHT -> LANDING -> HOMEPAGE_REVEAL. The only place the eagle
 * is rendered (removed from the homepage hero entirely — see HeroScene.tsx).
 * Owns its own timeline state, read every frame from IntroTimelineState —
 * written ONLY by IntroSequence.tsx's GSAP timeline, never from here
 * (single-authoritative-transform convention).
 *
 * The camera is positioned at eagle-position + camOff, looking at
 * eagle-position + lookOff (see introTimelineState.ts) — so Acts 3-5
 * (where the eagle actually moves through world space) get a following
 * camera for free, without a second camera-position source of truth.
 */

function IntroCameraAndLights({ stateRef }: { stateRef: React.RefObject<IntroTimelineState> }) {
  const { camera } = useThree();
  const spotRef = useRef<THREE.SpotLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);

  useFrame(() => {
    const s = stateRef.current;
    if (!s) return;
    // camOff/lookOff are rotated by the eagle's own heading (eagleYaw) before being added to its
    // position — without this, a "side" offset only stays on the eagle's side while eagleYaw is
    // 0. As soon as the eagle banks into a turn (Act 4's second leg), a world-space-fixed "side"
    // offset drifts behind/around it instead of tracking the turn, which is exactly what produced
    // the confusing rear/top-down views reported from the previous pass (confirmed by screenshot,
    // then traced to this). Rotating the offset keeps "side-tracking" actually meaning "to the
    // side of wherever the eagle is currently facing," through the whole turn.
    const cosYaw = Math.cos(s.eagleYaw);
    const sinYaw = Math.sin(s.eagleYaw);
    const camX = s.camOffX * cosYaw + s.camOffZ * sinYaw;
    const camZ = -s.camOffX * sinYaw + s.camOffZ * cosYaw;
    const lookX = s.lookOffX * cosYaw + s.lookOffZ * sinYaw;
    const lookZ = -s.lookOffX * sinYaw + s.lookOffZ * cosYaw;
    camera.position.set(s.eagleX + camX, s.eagleY + s.camOffY, s.eagleZ + camZ);
    camera.lookAt(s.eagleX + lookX, s.eagleY + s.lookOffY, s.eagleZ + lookZ);
    if (camera instanceof THREE.PerspectiveCamera) {
      // Every camFov value in IntroSequence.tsx was tuned by eye against a 1440x900 (aspect 1.6)
      // viewport. PerspectiveCamera.fov is the VERTICAL field of view, so on a narrow portrait
      // phone screen (aspect ~0.46) the HORIZONTAL fov shrinks far more than the vertical one —
      // confirmed via screenshot: the same camFov that frames the whole head on desktop crops to
      // one eye on mobile, a real framing bug, not just "less margin." Re-deriving the vertical
      // fov needed to keep the HORIZONTAL fov constant at whatever it would be at the reference
      // 1.6 aspect fixes this: narrower screens get a wider vertical fov (more headroom top/bottom,
      // same width coverage) instead of a tighter crop.
      const REFERENCE_ASPECT = 1.6;
      const halfVFovRef = THREE.MathUtils.degToRad(s.camFov) / 2;
      const halfHFovRef = Math.atan(Math.tan(halfVFovRef) * REFERENCE_ASPECT);
      const halfVFov = Math.atan(Math.tan(halfHFovRef) / camera.aspect);
      camera.fov = THREE.MathUtils.radToDeg(halfVFov) * 2;
      camera.updateProjectionMatrix();
    }
    if (spotRef.current) spotRef.current.intensity = s.lightIntensity * 14 * (1 - s.skyWarmth * 0.6);
    if (ambientRef.current) ambientRef.current.intensity = s.lightIntensity * 0.9 + s.skyWarmth * 0.5;
    if (rimRef.current) rimRef.current.intensity = s.lightIntensity * 2.8;
    // The flight sequence's "golden sunlight" — a warm directional light that only switches on
    // once skyWarmth rises (i.e. once we've left the dark intro void for the flight environment).
    if (sunRef.current) sunRef.current.intensity = s.skyWarmth * 3.2;
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0} />
      <spotLight
        ref={spotRef}
        position={[0.4, 0.5, 0.9]}
        angle={0.35}
        penumbra={0.6}
        intensity={0}
        color={GOLD}
        distance={4}
        target-position={[0, 0.1, 0.2]}
      />
      <directionalLight ref={rimRef} position={[-0.6, 0.3, -0.4]} intensity={0} color={ICE} />
      <directionalLight ref={sunRef} position={[3, 4, -2]} intensity={0} color="#ffd9a0" />
    </>
  );
}

/** Tiny dust motes near the eagle — only visible once lightIntensity rises, standing in for "dust caught in the beam" during Acts 1-2. */
function IntroDust({ stateRef }: { stateRef: React.RefObject<IntroTimelineState> }) {
  const count = 40;
  const pointsRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.PointsMaterial>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 1.2;
      arr[i * 3 + 1] = (Math.random() - 0.3) * 1.2;
      arr[i * 3 + 2] = Math.random() * 1.2 - 0.2;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    const points = pointsRef.current;
    if (!points) return;
    points.rotation.y += delta * 0.02;
    const s = stateRef.current;
    points.position.set(s?.eagleX ?? 0, s?.eagleY ?? 0, s?.eagleZ ?? 0);
    if (materialRef.current) materialRef.current.opacity = (s?.lightIntensity ?? 0) * 0.5 * (1 - (s?.skyWarmth ?? 0));
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial ref={materialRef} size={0.012} color={GOLD} transparent opacity={0} depthWrite={false} />
    </points>
  );
}

let cloudSpriteTextureCache: THREE.CanvasTexture | null = null;

/**
 * A soft radial-gradient alpha sprite (same "draw it with the 2D canvas API,
 * cache once at module scope" technique EagleModel.tsx's buildIrisTexture
 * already uses) -- the previous clouds were 0.55-unit PointsMaterial dots,
 * which read as pinpricks/stars, not clouds (confirmed via screenshot: the
 * "sky" during flight showed a scatter of small squares, nothing cloud-like
 * at all). A soft-edged sprite, scaled much larger and layered in overlapping
 * clusters, is the standard fake-volumetric technique for believable cloud
 * puffs without an actual raymarched volume shader.
 */
function getCloudSpriteTexture(): THREE.CanvasTexture {
  if (cloudSpriteTextureCache) return cloudSpriteTextureCache;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,0.9)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.75, "rgba(255,255,255,0.15)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  cloudSpriteTextureCache = texture;
  return texture;
}

const CLOUD_CLUSTER_COUNT = 16;
const PUFFS_PER_CLUSTER = 5;

/**
 * Cloud "puffs": clusters of 5 overlapping soft sprites each (one bigger
 * core + 4 smaller ones offset around it), which reads as a single lumpy
 * cloud mass per cluster rather than a uniform scatter of identical dots --
 * real clouds aren't one size/shape repeated uniformly. World-fixed (not
 * eagle-relative) so the following camera reads real parallax past them,
 * same as the mountains.
 */
function IntroClouds({ stateRef }: { stateRef: React.RefObject<IntroTimelineState> }) {
  const groupRef = useRef<THREE.Group>(null);
  const materialRefs = useRef<THREE.SpriteMaterial[]>([]);
  const texture = useMemo(() => getCloudSpriteTexture(), []);

  const clusters = useMemo(() => {
    const out: Array<{ x: number; y: number; z: number; scale: number }> = [];
    for (let c = 0; c < CLOUD_CLUSTER_COUNT; c++) {
      const cx = (Math.random() - 0.5) * 26;
      const cy = Math.random() * 3.5 + 0.5;
      const cz = -Math.random() * 24 - 2;
      const baseScale = 1.6 + Math.random() * 2.2;
      out.push({ x: cx, y: cy, z: cz, scale: baseScale });
      for (let p = 0; p < PUFFS_PER_CLUSTER - 1; p++) {
        out.push({
          x: cx + (Math.random() - 0.5) * baseScale * 1.4,
          y: cy + (Math.random() - 0.5) * baseScale * 0.5,
          z: cz + (Math.random() - 0.5) * baseScale * 0.8,
          scale: baseScale * (0.45 + Math.random() * 0.4)
        });
      }
    }
    return out;
  }, []);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (group) group.rotation.y += delta * 0.003;
    const warmth = stateRef.current?.skyWarmth ?? 0;
    materialRefs.current.forEach((m) => {
      if (m) m.opacity = warmth * 0.5;
    });
  });

  return (
    <group ref={groupRef}>
      {clusters.map((p, i) => (
        <sprite key={i} position={[p.x, p.y, p.z]} scale={[p.scale, p.scale * 0.6, 1]}>
          <spriteMaterial
            ref={(r) => {
              if (r) materialRefs.current[i] = r;
            }}
            map={texture}
            color="#fff3df"
            transparent
            opacity={0}
            depthWrite={false}
            fog={false}
          />
        </sprite>
      ))}
    </group>
  );
}

interface MountainLayerSpec {
  depthZ: number;
  baseColor: string;
  opacityMul: number;
  peaks: Array<{ x: number; height: number; width: number }>;
}

/**
 * One ridgeline's silhouette as an irregular multi-peak shape (not a single
 * symmetric cone) -- a flat "cardboard cutout" extruded for a sliver of
 * depth, cheap and still reads as a real mountain profile rather than a
 * perfect triangle from every angle.
 */
function buildRidgeGeometry(peaks: Array<{ x: number; height: number; width: number }>): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const baseY = 0;
  shape.moveTo(peaks[0].x - peaks[0].width, baseY);
  for (const peak of peaks) {
    shape.lineTo(peak.x - peak.width * 0.3, peak.height * 0.55);
    shape.lineTo(peak.x, peak.height);
    shape.lineTo(peak.x + peak.width * 0.35, peak.height * 0.5);
  }
  const last = peaks[peaks.length - 1];
  shape.lineTo(last.x + last.width, baseY);
  shape.lineTo(peaks[0].x - peaks[0].width, baseY);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, -0.25);
  return geometry;
}

function randomPeaks(count: number, spanStart: number, spanEnd: number, minH: number, maxH: number): Array<{ x: number; height: number; width: number }> {
  const peaks: Array<{ x: number; height: number; width: number }> = [];
  const step = (spanEnd - spanStart) / count;
  for (let i = 0; i < count; i++) {
    const x = spanStart + step * i + (Math.random() - 0.5) * step * 0.4;
    peaks.push({ x, height: minH + Math.random() * (maxH - minH), width: step * (0.6 + Math.random() * 0.3) });
  }
  return peaks;
}

/**
 * Three depth layers (far/mid/near), each its own jagged ridgeline with a
 * fixed random seed (generated once via useMemo, not per-render) and a
 * progressively lighter/hazier tint for atmospheric perspective -- distant
 * ridges read paler and bluer, the near one darker and more saturated, which
 * is what actually sells "depth" rather than one flat row of cutouts.
 */
function IntroMountains({ stateRef }: { stateRef: React.RefObject<IntroTimelineState> }) {
  const materialRefs = useRef<THREE.Material[]>([]);
  const layers = useMemo<MountainLayerSpec[]>(
    () => [
      { depthZ: -24, baseColor: "#4a4a63", opacityMul: 0.55, peaks: randomPeaks(6, -16, 16, 3.5, 6.5) },
      { depthZ: -17, baseColor: "#33324a", opacityMul: 0.72, peaks: randomPeaks(5, -13, 13, 4.5, 8) },
      { depthZ: -11, baseColor: "#201f30", opacityMul: 0.9, peaks: randomPeaks(4, -10, 10, 5, 9) }
    ],
    []
  );
  const geometries = useMemo(() => layers.map((l) => buildRidgeGeometry(l.peaks)), [layers]);

  useFrame(() => {
    const warmth = stateRef.current?.skyWarmth ?? 0;
    materialRefs.current.forEach((m, i) => {
      if (m) (m as THREE.MeshBasicMaterial).opacity = warmth * layers[i].opacityMul;
    });
  });

  return (
    <>
      {layers.map((layer, i) => (
        <mesh key={i} geometry={geometries[i]} position={[0, -2, layer.depthZ]}>
          <meshBasicMaterial
            ref={(r) => {
              if (r) materialRefs.current[i] = r;
            }}
            color={layer.baseColor}
            transparent
            opacity={0}
            fog={i < 2}
          />
        </mesh>
      ))}
    </>
  );
}

/** A dark rock landing platform, faded in ahead of the descent rather than teleported in — positioned where the LANDING phase brings the eagle to rest. */
function IntroPlatform({ stateRef }: { stateRef: React.RefObject<IntroTimelineState> }) {
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (materialRef.current) materialRef.current.opacity = stateRef.current?.platformReveal ?? 0;
  });
  return (
    // Y was -0.32, placing this blob's top surface at world Y=0.175 -- measured
    // (via a world-space Box3 at the touchdown pose, not assumed) against the
    // eagle rig's own touchdown bounding box, Y=[-0.993, 0.201]: the eagle's
    // BOTTOM (-0.993) was below the platform's own bottom (-0.815), meaning
    // the bird was almost entirely submerged inside the rock with only a
    // 0.026-unit sliver poking out -- the actual root cause of the platform
    // filling the frame with no visible eagle, not a camera/scale problem.
    // -1.51 puts this blob's top surface at Y=-1.013, just below the eagle's
    // measured feet (-0.993), so the bird rests ON the surface instead of in it.
    <mesh ref={meshRef} position={[0, -1.51, -10.5]} rotation={[0, 0.3, 0]} scale={[1.4, 0.55, 1.1]}>
      <icosahedronGeometry args={[0.9, 1]} />
      <meshStandardMaterial ref={materialRef} color="#2a2824" roughness={0.9} metalness={0} transparent opacity={0} />
    </mesh>
  );
}

/** A real 3D feather: central shaft plus a curved, thickened vane. Each use has a distinct
 * scale/roll/offset, so the surface reads as plumage rather than a painted body texture. */
function Feather({
  position,
  rotation = [0, 0, 0],
  scale = 1,
  color = DARK_PLUMAGE
}: {
  position: [number, number, number]; rotation?: [number, number, number]; scale?: number; color?: string;
}) {
  const geometry = useMemo(() => {
    const outline = new THREE.Shape();
    outline.moveTo(0, 0.025);
    outline.quadraticCurveTo(0.30, 0.09, 0.76, 0.036);
    outline.quadraticCurveTo(0.93, 0.012, 1.02, -0.012);
    outline.quadraticCurveTo(0.84, -0.047, 0.28, -0.055);
    outline.lineTo(0, -0.027);
    const g = new THREE.ExtrudeGeometry(outline, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.004, bevelSegments: 1, curveSegments: 5 });
    g.translate(0, 0, -0.008);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setZ(i, p.getZ(i) + Math.sin(Math.min(1, x) * Math.PI) * 0.035);
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, []);
  return <group position={position} rotation={rotation} scale={scale}>
    <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial {...PLUMAGE_MATERIAL_PROPS} color={color} /></mesh>
    <mesh rotation={[0, Math.PI / 2, 0]} position={[0.47, 0, 0.016]}><cylinderGeometry args={[0.007, 0.005, 0.94, 6]} /><meshStandardMaterial color="#72542c" roughness={0.48} /></mesh>
  </group>;
}

function Wing({ side, stateRef }: { side: -1 | 1; stateRef: React.RefObject<IntroTimelineState> }) {
  const pivot = useRef<THREE.Group>(null);
  const elbow = useRef<THREE.Group>(null);
  const primary = useMemo(() => buildPrimaryFeatherGeometry(), []);
  const covert = useMemo(() => buildWingCovertGeometry(side < 0), [side]);
  const flightFeathers = useMemo(() => Array.from({ length: 11 }, (_, i) => ({
    span: 0.48 + i * 0.08, len: 0.84 + (i < 6 ? i * 0.055 : (10 - i) * 0.03), angle: -0.32 + i * 0.065
  })), []);
  useFrame((clock) => {
    const s = stateRef.current;
    if (!s || !pivot.current || !elbow.current) return;
    const flutter = Math.sin(clock.clock.elapsedTime * 6.3) * s.flapEnvelope * 0.22;
    // Shoulder -> elbow hierarchy is the rig: lift is broad, elbow adds flex and primaries lag.
    pivot.current.rotation.z = side * (0.28 + s.wingSpread * 0.86 + flutter);
    pivot.current.rotation.y = side * (0.14 + s.wingSpread * 0.25);
    elbow.current.rotation.z = side * (-0.14 - s.wingSpread * 0.42 - flutter * 0.56);
  });
  return <group ref={pivot} position={[side * 0.18, 0.04, -0.02]}>
    <group ref={elbow}>
      <mesh geometry={covert} scale={[side, 1, 1]} position={[side * 0.02, 0, 0]} castShadow><meshStandardMaterial {...PLUMAGE_MATERIAL_PROPS} /></mesh>
      {/* coverts: three overlapping growth rows at the wing root */}
      {Array.from({ length: 22 }, (_, i) => {
        const row = Math.floor(i / 8); const col = i % 8;
        return <Feather key={`covert-${i}`} position={[side * (0.13 + col * 0.09 + row * 0.035), 0.06 - row * 0.05, 0.035 + row * 0.02]} rotation={[0.12 + row * 0.06, side * (0.08 + col * 0.025), side * (-0.06 + row * 0.08)]} scale={0.31 - row * 0.025} color={row === 0 ? "#352818" : DARK_PLUMAGE} />;
      })}
      {/* long primary flight feathers fan independently beyond the secondary row */}
      {flightFeathers.map((f, i) => <group key={`primary-${i}`} position={[side * f.span, -0.01 - i * 0.004, 0.01]} rotation={[0.07, side * f.angle, side * (-0.04 - i * 0.018)]} scale={[f.len, 1, 1]}>
        <mesh geometry={primary} castShadow><meshStandardMaterial {...PLUMAGE_MATERIAL_PROPS} color={i < 4 ? "#17120f" : DARK_PLUMAGE} /></mesh>
        <mesh position={[0.50, 0, 0.012]} rotation={[0, Math.PI / 2, 0]}><cylinderGeometry args={[0.006, 0.004, 1.02, 6]} /><meshStandardMaterial color="#5e4425" roughness={0.52} /></mesh>
      </group>)}
    </group>
  </group>;
}

function OriginalEagle({ stateRef }: { stateRef: React.RefObject<IntroTimelineState> }) {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const lids = useRef<THREE.Group[]>([]);
  const body = useMemo(() => buildBodyGeometry(), []);
  const neck = useMemo(() => buildNeckGeometry(), []);
  const head = useMemo(() => buildHeadGeometry(), []);
  const brow = useMemo(() => buildBrowGeometry(), []);
  const eye = useMemo(() => buildEyeScleraGeometry(), []);
  const lid = useMemo(() => buildLidGeometry(), []);
  const iris = useMemo(() => buildIrisTexture(), []);
  const beakUpper = useMemo(() => buildBeakUpperGeometry(), []);
  const beakHook = useMemo(() => buildBeakHookGeometry(), []);
  const beakLower = useMemo(() => buildBeakLowerGeometry(), []);
  const cere = useMemo(() => buildCereGeometry(), []);
  const tail = useMemo(() => buildTailGeometry(), []);
  const leg = useMemo(() => buildLegGeometry(), []);
  useFrame((state) => {
    const root = rootRef.current; const s = stateRef.current;
    if (!root || !s) return;
    // The procedural lathed body is authored tail-to-camera in its native
    // coordinates; turn the complete rig once here so the inherited cinematic
    // camera choreography approaches the brow/beak rather than the tail fan.
    root.rotation.y = Math.PI - 0.22 + s.eagleYaw + Math.sin(state.clock.elapsedTime * 0.15) * 0.02;
    root.rotation.z = s.eagleBank;
    root.position.set(s.eagleX, THREE.MathUtils.lerp(-0.1, 0, s.bodyRise) + s.eagleY, s.eagleZ);
    if (headRef.current) headRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.55) * 0.055;
    const blink = Math.max(0, 1 - Math.abs(Math.sin(state.clock.elapsedTime * 0.38)) * 13) * s.eyesOpen;
    lids.current.forEach((item) => { if (item) item.scale.y = 1 - blink * 0.82; });
  });
  // Match the established intro camera's portrait scale while retaining enough
  // world-space separation for the individual feather silhouettes to resolve.
  return <group ref={rootRef} scale={0.62}>
    <mesh geometry={body} position={[0, -0.10, 0]} castShadow><meshStandardMaterial {...PLUMAGE_MATERIAL_PROPS} /></mesh>
    {/* body plumage overlaps from belly to nape in staggered, non-grid rows */}
    {Array.from({ length: 38 }, (_, i) => { const row = Math.floor(i / 7), col = i % 7; const x = (col - 3) * (0.055 + row * 0.005); return <Feather key={`body-${i}`} position={[x, -0.20 + row * 0.07, 0.08 + Math.abs(x) * 0.22 + row * 0.025]} rotation={[0.12, x * 0.55, x * 0.1]} scale={0.28 - row * 0.013} color={row > 3 ? GOLDEN_NAPE : DARK_PLUMAGE} />; })}
    <mesh geometry={neck} position={[0, 0.20, 0.50]} castShadow><meshStandardMaterial {...PLUMAGE_MATERIAL_PROPS} color={GOLDEN_NAPE} /></mesh>
    <group ref={headRef} position={[0, 0.38, 0.67]}>
      <mesh geometry={head} castShadow><meshStandardMaterial {...PLUMAGE_MATERIAL_PROPS} color={GOLDEN_NAPE} /></mesh>
      {[-1, 1].map((side) => <group key={side} position={[side * 0.105, 0.025, 0.19]} rotation={[Math.PI / 2, 0, side * 0.22]}>
        <mesh geometry={eye}><meshPhysicalMaterial color="#e8c05b" emissive="#a86612" emissiveIntensity={0.65} roughness={0.14} clearcoat={1} /></mesh>
        <mesh position={[0, 0, 0.034]} rotation={[0, 0, 0]}><circleGeometry args={[0.027, 24]} /><meshBasicMaterial map={iris} transparent /></mesh>
        <mesh geometry={brow} position={[0, 0.034, 0.015]} rotation={[0, 0, side * 0.16]}><meshStandardMaterial {...PLUMAGE_MATERIAL_PROPS} color="#20160e" /></mesh>
        <group ref={(r) => { if (r) lids.current[side < 0 ? 0 : 1] = r; }}><mesh geometry={lid} position={[0, 0.018, 0.025]}><meshStandardMaterial {...PLUMAGE_MATERIAL_PROPS} color="#4a3520" /></mesh></group>
      </group>)}
      <mesh geometry={cere} position={[0, -0.015, 0.27]} rotation={[Math.PI / 2, 0, 0]}><meshStandardMaterial color={CERE_COLOR} roughness={0.62} /></mesh>
      <mesh geometry={beakUpper} position={[0, -0.022, 0.265]}><meshStandardMaterial color={BEAK_COLOR} roughness={0.35} /></mesh>
      <mesh geometry={beakHook} position={[0, -0.045, 0.435]} rotation={[0.82, 0, 0]}><meshStandardMaterial color={BEAK_COLOR} roughness={0.32} /></mesh>
      <mesh geometry={beakLower} position={[0, -0.072, 0.29]} rotation={[-0.10, 0, 0]}><meshStandardMaterial color="#171311" roughness={0.42} /></mesh>
    </group>
    <Wing side={-1} stateRef={stateRef} /><Wing side={1} stateRef={stateRef} />
    {[-1, 1].flatMap((side) => Array.from({ length: 5 }, (_, i) => <mesh key={`tail-${side}-${i}`} geometry={tail} position={[side * (i - 2) * 0.052, -0.17, -0.64]} rotation={[0, side * 0.08, 0]} scale={[0.34, 0.38 + i * 0.018, 0.45]}><meshStandardMaterial {...PLUMAGE_MATERIAL_PROPS} /></mesh>))}
    {[-1, 1].map((side) => <group key={`leg-${side}`} position={[side * 0.11, -0.45, 0.04]} rotation={[0.2, 0, side * 0.08]}>
      <mesh geometry={leg}><meshStandardMaterial color={LEG_COLOR} roughness={0.7} /></mesh>
      {[0, 1, 2].map((toe) => <mesh key={toe} position={[side * ((toe - 1) * 0.023), -0.14, 0.045]} rotation={[Math.PI / 2, 0.4 + toe * 0.25, 0]}><coneGeometry args={[0.012, 0.115, 7]} /><meshStandardMaterial color={TALON_COLOR} roughness={0.35} /></mesh>)}
    </group>)}
  </group>;
}

function EagleHero({ stateRef }: { stateRef: React.RefObject<IntroTimelineState> }) {
  const rootRef = useRef<THREE.Group>(null);
  return <group ref={rootRef}><OriginalEagle stateRef={stateRef} /></group>;
}

/** Blends the scene background and fog color from the intro's black void to the flight sequence's golden-hour palette as skyWarmth rises — no texture, just two colors interpolated each frame. */
function IntroSkyAndFog({ stateRef, fogRef }: { stateRef: React.RefObject<IntroTimelineState>; fogRef: React.RefObject<THREE.Fog | null> }) {
  const { scene } = useThree();
  const voidColor = useMemo(() => new THREE.Color("#05060a"), []);
  const skyColor = useMemo(() => new THREE.Color("#3a2f4a"), []);
  const fogVoid = useMemo(() => new THREE.Color("#000000"), []);
  const fogSky = useMemo(() => new THREE.Color("#5a4a5e"), []);
  const mixed = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const warmth = stateRef.current?.skyWarmth ?? 0;
    mixed.copy(voidColor).lerp(skyColor, warmth);
    if (scene.background instanceof THREE.Color) scene.background.copy(mixed);
    else scene.background = mixed.clone();
    if (fogRef.current) {
      mixed.copy(fogVoid).lerp(fogSky, warmth);
      fogRef.current.color.copy(mixed);
      fogRef.current.near = THREE.MathUtils.lerp(2, 4, warmth);
      fogRef.current.far = THREE.MathUtils.lerp(16, 26, warmth);
    }
  });

  return null;
}

interface Props {
  stateRef: React.RefObject<IntroTimelineState>;
}

export default function IntroEagleScene({ stateRef }: Props) {
  const fogRef = useRef<THREE.Fog>(null);
  return (
    <Canvas
      dpr={[1, 1.5]}
      // preserveDrawingBuffer: three.js clears the backbuffer right after
      // presenting a frame by default, which made this canvas's own content
      // unreadable via canvas.toDataURL() during testing (needed once the
      // Playwright screenshot tool itself started hanging on this page).
      // Negligible cost for a short, one-time intro canvas.
      gl={{ antialias: true, alpha: false, powerPreference: "low-power", preserveDrawingBuffer: true }}
      camera={{ position: [0, 0.2, 3.6], fov: 35 }}
      onCreated={(rootState) => {
        rootState.gl.toneMapping = THREE.ACESFilmicToneMapping;
        rootState.gl.toneMappingExposure = 0.5;
        rootState.scene.background = new THREE.Color("#000000");
      }}
    >
      <fog ref={fogRef} attach="fog" args={["#000000", 2, 16]} />
      <IntroSkyAndFog stateRef={stateRef} fogRef={fogRef} />
      <IntroCameraAndLights stateRef={stateRef} />
      <IntroDust stateRef={stateRef} />
      <IntroClouds stateRef={stateRef} />
      <IntroMountains stateRef={stateRef} />
      <IntroPlatform stateRef={stateRef} />
      <EagleHero stateRef={stateRef} />
    </Canvas>
  );
}
