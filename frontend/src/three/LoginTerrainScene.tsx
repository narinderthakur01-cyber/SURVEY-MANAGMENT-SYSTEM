import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface LoginTerrainSceneProps {
  isDark: boolean;
  reducedMotion: boolean;
}

const MiniatureLandscape: React.FC<{ isDark: boolean; reducedMotion: boolean }> = ({
  isDark,
  reducedMotion,
}) => {
  const workerRef = useRef<THREE.Group>(null);
  const pulse1Ref = useRef<THREE.Mesh>(null);
  const pulse2Ref = useRef<THREE.Mesh>(null);

  // Curved path for the field worker across the miniature landscape
  const pathPoints = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.6, 0.22, 1.8),
        new THREE.Vector3(-1.1, 0.28, 0.7),
        new THREE.Vector3(0.4, 0.34, -0.2),
        new THREE.Vector3(1.9, 0.26, -1.2),
        new THREE.Vector3(2.4, 0.22, 0.4),
        new THREE.Vector3(0.8, 0.24, 1.6),
      ], true),
    []
  );

  const roadGeometry = useMemo(() => {
    return new THREE.TubeGeometry(pathPoints, 64, 0.14, 6, true);
  }, [pathPoints]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (!reducedMotion) {
      // Gentle camera orbit
      const angle = t * 0.11;
      state.camera.position.x = Math.sin(angle) * 7.2;
      state.camera.position.z = Math.cos(angle) * 7.2;
      state.camera.position.y = 4.6;
      state.camera.lookAt(0, 0.3, 0);
    }

    if (workerRef.current) {
      const u = reducedMotion ? 0.15 : (t * 0.045) % 1;
      const pos = pathPoints.getPointAt(u);
      const nextPos = pathPoints.getPointAt((u + 0.02) % 1);
      workerRef.current.position.copy(pos);
      workerRef.current.lookAt(nextPos.x, pos.y, nextPos.z);
    }

    // Survey point pulses respond softly
    if (pulse1Ref.current && !reducedMotion) {
      const s1 = 1 + Math.sin(t * 2.4) * 0.25;
      pulse1Ref.current.scale.set(s1, 1, s1);
    }
    if (pulse2Ref.current && !reducedMotion) {
      const s2 = 1 + Math.cos(t * 2.4) * 0.25;
      pulse2Ref.current.scale.set(s2, 1, s2);
    }
  });

  const groundColor = isDark ? '#272724' : '#D6D2CA';
  const hillColor = isDark ? '#32312D' : '#C5C0B6';
  const roadColor = isDark ? '#1C1C1A' : '#8C8982';
  const buildingColor = isDark ? '#E8E5DE' : '#F4F2EE';
  const treeFoliage = isDark ? '#4B5B4A' : '#586A56';

  return (
    <>
      <ambientLight intensity={isDark ? 0.55 : 0.85} color="#F5F3EF" />
      <directionalLight
        position={[6, 9, 5]}
        intensity={isDark ? 1.25 : 1.4}
        color="#FFFDF8"
        castShadow
      />
      <directionalLight position={[-5, 4, -6]} intensity={0.35} color="#B5B2AB" />

      {/* Architectural Terrain Base Plinth */}
      <mesh position={[0, -0.25, 0]} receiveShadow>
        <boxGeometry args={[7.4, 0.5, 6.2]} />
        <meshStandardMaterial color={groundColor} roughness={0.9} metalness={0.05} />
      </mesh>

      {/* Natural Elevation Ridges */}
      <mesh position={[-1.7, 0.18, -1.3]} receiveShadow castShadow>
        <coneGeometry args={[1.65, 0.95, 7]} />
        <meshStandardMaterial color={hillColor} roughness={0.92} flatShading />
      </mesh>
      <mesh position={[1.8, 0.14, 1.3]} receiveShadow castShadow>
        <coneGeometry args={[1.35, 0.78, 7]} />
        <meshStandardMaterial color={hillColor} roughness={0.92} flatShading />
      </mesh>

      {/* Road Path */}
      <mesh geometry={roadGeometry} position={[0, -0.06, 0]} scale={[1, 0.22, 1]} receiveShadow>
        <meshStandardMaterial color={roadColor} roughness={0.85} />
      </mesh>

      {/* Architectural Buildings */}
      {[
        { pos: [-0.9, 0.32, -0.7] as [number, number, number], size: [0.65, 0.65, 0.55] as [number, number, number] },
        { pos: [-0.15, 0.24, -1.15] as [number, number, number], size: [0.48, 0.48, 0.48] as [number, number, number] },
        { pos: [1.45, 0.28, -0.3] as [number, number, number], size: [0.58, 0.56, 0.5] as [number, number, number] },
      ].map((b, i) => (
        <mesh key={i} position={b.pos} castShadow receiveShadow>
          <boxGeometry args={b.size} />
          <meshStandardMaterial color={buildingColor} roughness={0.75} metalness={0.05} />
        </mesh>
      ))}

      {/* Natural Trees */}
      {[
        [-2.4, 0.25, -0.4],
        [-2.0, 0.38, -1.8],
        [0.6, 0.22, 0.9],
        [2.2, 0.26, 1.8],
        [2.5, 0.24, -1.6],
      ].map(([tx, ty, tz], i) => (
        <group key={i} position={[tx, ty, tz]}>
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.05, 0.32, 6]} />
            <meshStandardMaterial color="#575650" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.42, 0]} castShadow>
            <coneGeometry args={[0.2, 0.48, 7]} />
            <meshStandardMaterial color={treeFoliage} roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Geographical Survey Points + Subtle Pulses */}
      <group position={[-1.1, 0.02, 0.7]}>
        <mesh ref={pulse1Ref} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.18, 0.24, 24]} />
          <meshBasicMaterial color="#4AA36D" transparent opacity={0.65} />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <octahedronGeometry args={[0.09, 0]} />
          <meshStandardMaterial color="#F5F3EF" roughness={0.3} />
        </mesh>
      </group>

      <group position={[1.9, 0.02, -1.2]}>
        <mesh ref={pulse2Ref} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.18, 0.24, 24]} />
          <meshBasicMaterial color="#4AA36D" transparent opacity={0.65} />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <octahedronGeometry args={[0.09, 0]} />
          <meshStandardMaterial color="#F5F3EF" roughness={0.3} />
        </mesh>
      </group>

      {/* Proportionally Scaled Field Worker Moving Along Route */}
      <group ref={workerRef}>
        <mesh position={[0, 0.16, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.18, 4, 8]} />
          <meshStandardMaterial color="#252525" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.36, 0]} castShadow>
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshStandardMaterial color="#E8E5DE" roughness={0.5} />
        </mesh>
      </group>
    </>
  );
};

export const LoginTerrainScene: React.FC<LoginTerrainSceneProps> = ({
  isDark,
  reducedMotion,
}) => {
  const [webglSupported] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      const c = document.createElement('canvas');
      return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      return false;
    }
  });

  if (!webglSupported) {
    return (
      <div className="w-full h-full flex items-center justify-center p-8 text-center text-xs text-[var(--color-text-secondary)]">
        TERRAIN Field Operations Landscape
      </div>
    );
  }

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: [5.5, 4.6, 5.5], fov: 38 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      <MiniatureLandscape isDark={isDark} reducedMotion={reducedMotion} />
    </Canvas>
  );
};
