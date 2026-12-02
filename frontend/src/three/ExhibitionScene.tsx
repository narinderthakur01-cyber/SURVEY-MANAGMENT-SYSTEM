import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface ExhibitionSceneProps {
  progress: number;
  reducedMotion: boolean;
}

const ExhibitionWorld: React.FC<ExhibitionSceneProps> = ({ progress, reducedMotion }) => {
  const { camera } = useThree();
  const particlesRef = useRef<THREE.Points>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const wireRef = useRef<THREE.Mesh>(null);
  const beaconsRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.DirectionalLight>(null);

  // Build procedural elevation geometry & matching particle coordinates
  const { planeGeo, particleGeo } = useMemo(() => {
    const segs = 48;
    const size = 18;
    const pGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    pGeo.rotateX(-Math.PI / 2);

    const posAttr = pGeo.attributes.position;
    const count = posAttr.count;
    const particlePositions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y =
        Math.sin(x * 0.42) * Math.cos(z * 0.38) * 1.65 +
        Math.sin((x + z) * 0.25) * 0.85 +
        Math.exp(-((x * x + z * z) / 28)) * 1.4;
      posAttr.setY(i, y);

      particlePositions[i * 3] = x;
      particlePositions[i * 3 + 1] = y + 0.12;
      particlePositions[i * 3 + 2] = z;
    }
    pGeo.computeVertexNormals();

    const ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    return { planeGeo: pGeo, particleGeo: ptGeo };
  }, []);

  const targetPos = useRef(new THREE.Vector3(0, 6, 13));
  const targetLook = useRef(new THREE.Vector3(0, 0.5, 0));

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const p = Math.max(0, Math.min(1, progress));

    // Chapter progression:
    // 0.00 - 0.25: Opening (Carbon darkness, gentle drifting particles)
    // 0.25 - 0.55: Geographical Formation (Particles -> contour wireframe -> elevation mesh)
    // 0.55 - 0.82: Living Terrain (Solid limestone/carbon terrain + survey beacons)
    // 0.82 - 1.00: Seamless Transition (Descending camera toward operational view)
    const formation = THREE.MathUtils.smoothstep(p, 0.18, 0.58);
    const living = THREE.MathUtils.smoothstep(p, 0.48, 0.82);

    if (particlesRef.current) {
      const mat = particlesRef.current.material as THREE.PointsMaterial;
      mat.opacity = p < 0.65 ? 0.85 : Math.max(0.18, 0.85 - (p - 0.65) * 1.8);
      particlesRef.current.rotation.y = reducedMotion ? 0 : Math.sin(t * 0.08) * 0.04;
    }

    if (wireRef.current) {
      const mat = wireRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = formation * 0.42;
      wireRef.current.scale.y = Math.max(0.02, formation);
    }

    if (meshRef.current) {
      const mat = meshRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = living * 0.96;
      meshRef.current.scale.y = Math.max(0.02, formation);
    }

    if (beaconsRef.current) {
      beaconsRef.current.visible = living > 0.1;
      beaconsRef.current.scale.setScalar(0.3 + living * 0.7);
    }

    if (lightRef.current && !reducedMotion) {
      lightRef.current.position.x = Math.sin(t * 0.25) * 9;
      lightRef.current.position.z = Math.cos(t * 0.25) * 9;
    }

    // Controlled architectural camera sweep
    const camX = THREE.MathUtils.lerp(0, 7.5, p);
    const camY = THREE.MathUtils.lerp(9.5, 4.4, THREE.MathUtils.smoothstep(p, 0.1, 0.95));
    const camZ = THREE.MathUtils.lerp(14.5, 8.2, p);
    targetPos.current.set(camX, camY, camZ);
    targetLook.current.set(0, living * 0.7, 0);

    if (reducedMotion) {
      camera.position.copy(targetPos.current);
    } else {
      camera.position.lerp(targetPos.current, Math.min(delta * 4, 0.25));
    }
    camera.lookAt(targetLook.current);
  });

  return (
    <>
      <color attach="background" args={['#0C0C0C']} />
      <fog attach="fog" args={['#0C0C0C', 11, 28]} />

      <ambientLight intensity={0.35} color="#D6D3CB" />
      <directionalLight
        ref={lightRef}
        position={[8, 12, 8]}
        intensity={1.35}
        color="#F4F2ED"
        castShadow
      />
      <directionalLight position={[-6, 5, -7]} intensity={0.4} color="#777570" />

      {/* Chapter 01: Geographical Coordinate Particles */}
      <points ref={particlesRef} geometry={particleGeo}>
        <pointsMaterial
          color="#F4F2ED"
          size={0.075}
          transparent
          opacity={0.75}
          sizeAttenuation
        />
      </points>

      {/* Chapter 01 -> 02: Wireframe Contour Mesh */}
      <mesh ref={wireRef} geometry={planeGeo} position={[0, 0.02, 0]}>
        <meshBasicMaterial
          color="#D6D3CB"
          wireframe
          transparent
          opacity={0}
        />
      </mesh>

      {/* Chapter 02: Solid Matte Limestone & Carbon Elevation Terrain */}
      <mesh ref={meshRef} geometry={planeGeo} receiveShadow castShadow>
        <meshStandardMaterial
          color="#242424"
          roughness={0.88}
          metalness={0.12}
          transparent
          opacity={0}
        />
      </mesh>

      {/* Chapter 02: Survey Datum Beacons & Architectural Structures */}
      <group ref={beaconsRef} visible={false}>
        {[
          [-2.2, 1.5, 1.1],
          [1.6, 1.8, -1.4],
          [0.2, 2.2, 0.4],
          [3.1, 1.1, 2.2],
        ].map(([bx, by, bz], idx) => (
          <group key={idx} position={[bx, by, bz]}>
            <mesh position={[0, 0.45, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.9, 8]} />
              <meshStandardMaterial color="#D6D3CB" roughness={0.4} metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.95, 0]}>
              <octahedronGeometry args={[0.14, 0]} />
              <meshStandardMaterial color="#F4F2ED" roughness={0.2} metalness={0.4} />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
};

export const ExhibitionScene: React.FC<ExhibitionSceneProps> = ({
  progress,
  reducedMotion,
}) => {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 9.5, 14.5], fov: 40 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <ExhibitionWorld progress={progress} reducedMotion={reducedMotion} />
    </Canvas>
  );
};
