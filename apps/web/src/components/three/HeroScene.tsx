import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const ACCENT = new THREE.Color("#e0a93a");
const SAND = new THREE.Color("#8fb8c9");
const FOG_COLOR = new THREE.Color("#0a0d12");

/**
 * The eagle (model, trailing particles, eye-bloom postprocessing, and the
 * scroll-driven "wipe" camera choreography that used to zoom toward it) has
 * been removed from the homepage hero entirely — it now lives ONLY inside
 * the cinematic intro (IntroEagleScene.tsx), which mounts once on a fresh
 * visit and unmounts for good afterward. This scene is now just the ambient
 * golden particle field + fog the homepage keeps behind its headline; the
 * camera is static since there's no eagle for it to move toward.
 */
interface FieldProps {
  particleCount: number;
  parallax: boolean;
  mouseRef: React.RefObject<{ x: number; y: number }>;
}

function NetworkField({ particleCount, parallax, mouseRef }: FieldProps) {
  const groupRef = useRef<THREE.Group>(null);

  const { positions, colors } = useMemo(() => {
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const radius = 3.1 + Math.random() * 2.3;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.55;
      positions[i * 3 + 2] = radius * Math.cos(phi) * 0.55 - 1.2;
      const c = Math.random() > 0.8 ? SAND : ACCENT;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    return { positions, colors };
  }, [particleCount]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    group.rotation.y += delta * 0.035;
    if (parallax && mouseRef.current) {
      const targetX = mouseRef.current.y * 0.12;
      const targetZ = mouseRef.current.x * 0.12;
      group.rotation.x += (targetX - group.rotation.x) * 0.04;
      group.rotation.z += (targetZ - group.rotation.z) * 0.04;
    }
  });

  return (
    <group ref={groupRef}>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.045}
          vertexColors
          transparent
          opacity={0.85}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}

interface Props {
  particleCount: number;
  parallax: boolean;
  paused: boolean;
  mouseRef: React.RefObject<{ x: number; y: number }>;
}

function Scene({ particleCount, parallax, mouseRef }: Omit<Props, "paused">) {
  return (
    <>
      <fog attach="fog" args={[FOG_COLOR, 6, 14]} />
      <ambientLight intensity={0.22} />
      <directionalLight position={[2, 3, -6]} intensity={5.5} color={ACCENT} />
      <directionalLight position={[-4, 2, -3]} intensity={2.4} color={SAND} />
      <directionalLight position={[2, -2, 5]} intensity={0.7} color={SAND} />
      <NetworkField particleCount={particleCount} parallax={parallax} mouseRef={mouseRef} />
    </>
  );
}

/**
 * The actual WebGL content — lives in its own chunk (dynamically imported by
 * HeroCanvas) so three.js / @react-three/fiber never land in the main bundle
 * for users who never render it (e.g. prefers-reduced-motion).
 */
export default function HeroScene({ particleCount, parallax, paused, mouseRef }: Props) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      camera={{ position: [0, 0.2, 7.5], fov: 42 }}
      frameloop={paused ? "never" : "always"}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.1;
      }}
    >
      <Scene particleCount={particleCount} parallax={parallax} mouseRef={mouseRef} />
    </Canvas>
  );
}
