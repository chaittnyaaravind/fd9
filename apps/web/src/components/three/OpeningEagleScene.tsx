import { useEffect, useMemo } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * The opening scene: a single static standing-pose eagle mesh (eagle_standing_hero.glb, ~45k tris,
 * one vertex-color PBR material), no rig and no animation clips. The camera does all the work: it
 * opens on the head and shoulders and eases back to the full standing portrait as `reveal` goes 0->1.
 */
const EAGLE_MODEL_URL = "/models/eagle_standing_hero.glb";

/** Face and body-center points in Three's Y-up space (measured off the mesh: beak faces +Z). */
const FACE_TARGET: [number, number, number] = [0, 0.715, 0.47];
const BODY_TARGET: [number, number, number] = [0, 0.4, 0.08];

export interface OpeningCameraState {
  /** 0 = head-and-shoulders, 1 = full standing portrait. The only field OpeningScene tweens. */
  reveal: number;
}

const camPos = new THREE.Vector3();
const lookAt = new THREE.Vector3();

function OpeningCamera({ stateRef }: { stateRef: React.RefObject<OpeningCameraState> }) {
  const { camera, size } = useThree();

  useFrame((state) => {
    const t = THREE.MathUtils.clamp(stateRef.current?.reveal ?? 0, 0, 1);
    // The fov is vertical, so a portrait phone crops the sides: back the camera off to keep the shoulders in frame.
    const aspect = size.width / size.height;
    const distance = aspect < 1 ? 1 + (1 - aspect) * 0.9 : 1;
    // A faint lateral drift keeps the frame alive; it settles to centre as the reveal completes.
    const drift = Math.sin(state.clock.elapsedTime * 0.35) * 0.03 * (1 - t);
    camPos.set(
      THREE.MathUtils.lerp(0.12, 0.05, t) + drift,
      THREE.MathUtils.lerp(FACE_TARGET[1] + 0.02, BODY_TARGET[1] + 0.3, t),
      THREE.MathUtils.lerp(FACE_TARGET[2] + 0.95 * distance, BODY_TARGET[2] + 1.9 * distance, t)
    );
    lookAt.set(
      0,
      THREE.MathUtils.lerp(FACE_TARGET[1] - 0.06, BODY_TARGET[1], t),
      THREE.MathUtils.lerp(FACE_TARGET[2] - 0.1, BODY_TARGET[2], t)
    );
    camera.position.copy(camPos);
    camera.lookAt(lookAt);
  });

  return null;
}

/** Soft studio reflections for the PBR material, generated in-browser (no HDR download). */
function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.22;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function EagleModel({ onLoaded }: { onLoaded: () => void }) {
  const gltf = useLoader(GLTFLoader, EAGLE_MODEL_URL);
  const sceneClone = useMemo(() => gltf.scene.clone(true), [gltf]);
  useEffect(() => {
    onLoaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <primitive object={sceneClone} />;
}

interface Props {
  stateRef: React.RefObject<OpeningCameraState>;
  onLoaded: () => void;
}

export default function OpeningEagleScene({ stateRef, onLoaded }: Props) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      // preserveDrawingBuffer keeps Playwright screenshots of this canvas from hanging.
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: true }}
      camera={{ position: [0.12, 0.735, 1.42], fov: 30, near: 0.05, far: 20 }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        scene.background = new THREE.Color("#050505");
      }}
    >
      <fog attach="fog" args={["#050505", 2.2, 5.5]} />
      <StudioEnvironment />
      <OpeningCamera stateRef={stateRef} />
      {/* Warm key from above camera-left: sculpts the brow and beak instead of up-lighting them. */}
      <directionalLight position={[-1.2, 2.2, 1.6]} intensity={2.4} color="#f2d29b" />
      {/* Cool, low fill from camera-right so the shadow side reads without going flat. */}
      <directionalLight position={[1.4, 0.6, 1.0]} intensity={0.45} color="#9fc3d6" />
      {/* Gold rim from behind: separates the silhouette from the black background. */}
      <directionalLight position={[0.4, 1.6, -1.8]} intensity={3.2} color="#e0a93a" />
      <hemisphereLight args={["#2a2218", "#000000", 0.25]} />
      <EagleModel onLoaded={onLoaded} />
    </Canvas>
  );
}
