import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * The handshake: two 28-tooth involute gears (module 2, 10 mm) modeled in Sculta, rigged in BoneDry
 * (two hinges + a -1:1 gear_couple) and exported with a 6 s "spin" clip in which the brass sender
 * turns once and the steel receiver counter-rotates. The clip is scrubbed, never played, so the two
 * wheels can only ever move as the solver coupled them.
 *
 * `progressRef` (0..1) comes from the pinned scroll section: the wheels start apart, slide into
 * mesh by ~0.42, then the clip advances with scroll.
 */
const MODEL_URL = "/models/handshake.glb";
const CLIP_SECONDS = 6;
const PITCH_CONTACT_X = 0.028; // halfway between the two axles (centre distance 56 mm)
const LOCK_AT = 0.42;

export interface HandshakeProps {
  progressRef: React.RefObject<number>;
  onReady?: () => void;
}

const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.55;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** Soft radial sprite used for the glint where the teeth first engage. */
function useGlintTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,228,170,1)");
    grad.addColorStop(0.25, "rgba(236,192,102,0.55)");
    grad.addColorStop(1, "rgba(224,169,58,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

function Gears({ progressRef, onReady }: HandshakeProps) {
  const gltf = useLoader(GLTFLoader, MODEL_URL);
  const glint = useGlintTexture();
  const glintRef = useRef<THREE.Sprite>(null);
  const idle = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });
  const { camera, size } = useThree();

  // Re-parent each wheel and its axle under a group we can slide; the clip keeps animating the
  // inner nodes by name, so the coupling stays exact while the outer groups move.
  const rig = useMemo(() => {
    const root = gltf.scene.clone(true);
    const byName = (n: string) => root.getObjectByName(n)!;
    const senderSide = new THREE.Group();
    const receiverSide = new THREE.Group();
    senderSide.add(byName("sender"), byName("sender_axle"));
    receiverSide.add(byName("receiver"), byName("receiver_axle"));
    const holder = new THREE.Group();
    holder.add(senderSide, receiverSide);
    // glTF Y is the gears' axle; turn it toward the camera and centre the pair.
    holder.rotation.x = Math.PI / 2;
    holder.position.x = -PITCH_CONTACT_X;
    const stage = new THREE.Group();
    stage.add(holder);
    holder.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) (mesh.material as THREE.MeshStandardMaterial).envMapIntensity = 1.15;
    });
    const mixer = new THREE.AnimationMixer(holder);
    const clip = gltf.animations.find((a) => a.name === "spin") ?? gltf.animations[0];
    const action = mixer.clipAction(clip);
    action.play();
    action.paused = true;
    return { stage, senderSide, receiverSide, mixer, action };
  }, [gltf]);

  useEffect(() => {
    onReady?.();
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      rig.mixer.stopAllAction();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rig]);

  useFrame((_, dt) => {
    const p = THREE.MathUtils.clamp(progressRef.current ?? 0, 0, 1);
    const apart = 1 - smooth(0.04, LOCK_AT, p);
    const locked = p >= LOCK_AT;

    // Slide in along the centre line (teeth stay in phase because both wheels share one clip time),
    // with a little yaw and depth so the approach reads in 3D.
    const off = apart * 0.042;
    rig.senderSide.position.set(-off, 0, -apart * 0.012);
    rig.receiverSide.position.set(off, 0, -apart * 0.012);
    rig.stage.rotation.y = apart * 0.35 + pointer.current.x * 0.06;
    rig.stage.rotation.x = -0.12 + pointer.current.y * 0.04;

    if (locked) idle.current += Math.min(dt, 0.05) * 0.18;
    const scrub = p * 0.8 + Math.max(0, p - LOCK_AT) * 9;
    rig.action.time = (scrub + idle.current) % CLIP_SECONDS;
    rig.mixer.update(0);

    // Glint at the pitch point the moment the teeth engage.
    const flash = Math.exp(-Math.pow((p - LOCK_AT) / 0.035, 2));
    if (glintRef.current) {
      const s = 0.012 + flash * 0.05;
      glintRef.current.scale.set(s, s, s);
      (glintRef.current.material as THREE.SpriteMaterial).opacity = flash;
    }

    // Portrait screens crop the sides of a vertical fov: back off to keep both wheels in frame.
    const aspect = size.width / size.height;
    const fit = aspect < 1.2 ? 1 + (1.2 - aspect) * 1.35 : 1;
    const dist = THREE.MathUtils.lerp(0.34, 0.28, smooth(0.2, 0.75, p)) * fit;
    camera.position.set(THREE.MathUtils.lerp(-0.02, 0.012, p), 0.026, dist);
    // Aim above the pair so it sits in the lower two-thirds, clear of the heading.
    camera.lookAt(0, 0.011, 0);
  });

  return (
    <>
      <primitive object={rig.stage} />
      <sprite ref={glintRef} position={[0, 0, 0.012]}>
        <spriteMaterial map={glint} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0} />
      </sprite>
    </>
  );
}

export default function HandshakeScene({ progressRef, onReady }: HandshakeProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ fov: 30, near: 0.01, far: 5, position: [0, 0.02, 0.33] }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
    >
      <StudioEnvironment />
      <hemisphereLight args={["#f5e6c8", "#0a0908", 0.35]} />
      <directionalLight position={[-0.6, 0.9, 0.8]} intensity={2.6} color="#f2d29b" />
      <directionalLight position={[0.9, 0.2, 0.5]} intensity={0.5} color="#9fc3d6" />
      <directionalLight position={[0.3, 0.6, -0.9]} intensity={3.4} color="#e0a93a" />
      <Gears progressRef={progressRef} onReady={onReady} />
    </Canvas>
  );
}
