import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TERRAIN_COLORS } from './materials';

export const EnvironmentLighting: React.FC = () => {
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const particlesRef = useRef<THREE.Points>(null);

  // Animate subtle floating dust/pollen motes
  useFrame((_, delta) => {
    if (particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.02;
    }
  });

  // Create subtle floating particles
  const particleCount = 120;
  const particleGeo = React.useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24;
      positions[i * 3 + 1] = Math.random() * 8 + 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  return (
    <>
      {/* Warm Main Sunlight for rich diorama shadows */}
      <directionalLight
        ref={dirLightRef}
        position={[14, 22, 12]}
        intensity={1.8}
        color={0xFFF4DE}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-bias={-0.0005}
      />

      {/* Cool Sky Fill for high-contrast architectural rendering */}
      <directionalLight
        position={[-12, 16, -10]}
        intensity={0.65}
        color={0xC0DDE2}
      />

      {/* Ground Bounce Fill */}
      <directionalLight
        position={[0, -10, 0]}
        intensity={0.25}
        color={TERRAIN_COLORS.sage}
      />

      {/* Global Ambient Light */}
      <ambientLight intensity={0.45} color={0xEAEFED} />

      {/* Floating subtle dust / pollen particles */}
      <points ref={particlesRef} geometry={particleGeo}>
        <pointsMaterial
          size={0.06}
          color={TERRAIN_COLORS.warmIvory}
          transparent
          opacity={0.5}
          sizeAttenuation
        />
      </points>
    </>
  );
};
