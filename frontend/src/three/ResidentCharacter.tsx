import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { terrainMaterials } from './materials';
import { useSimulationStore } from '../store/simulationStore';

interface ResidentProps {
  position?: [number, number, number];
  rotationY?: number;
}

export const ResidentCharacter: React.FC<ResidentProps> = ({
  position = [3.3, 0.1, 3.2],
  rotationY = -Math.PI * 0.75, // Facing surveyor arriving from south-west
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);

  const { activeScene } = useSimulationStore();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (!groupRef.current) return;

    // 1. Natural idle breathing expansion (chest bobs gently)
    const breath = Math.sin(t * 1.8) * 0.015;
    if (torsoRef.current) {
      torsoRef.current.position.y = 0.7 + breath;
      torsoRef.current.scale.set(1 + breath * 0.5, 1 + breath * 0.3, 1 + breath * 0.5);
    }

    if (activeScene === 3) {
      // SCENE 03: CONVERSATIONAL INTERACTION
      // Conversational rhythm: periods of speaking/gesturing and listening
      const convoCycle = Math.sin(t * 0.9); // ~7-second conversational cycle

      // Head nods and rotates as they respond to the surveyor's survey questions
      if (headRef.current) {
        // Listening nods & answering nods
        const nod = Math.sin(t * 3.2) * 0.08;
        const headTilt = Math.sin(t * 0.8) * 0.06;
        headRef.current.rotation.x = nod;
        headRef.current.rotation.y = headTilt;
        headRef.current.rotation.z = Math.sin(t * 1.1) * 0.04;
      }

      // Conversational hand gestures
      if (rightArmRef.current) {
        // When convoCycle > 0, gesturing while speaking
        if (convoCycle > 0) {
          const gestureLift = Math.sin(t * 2.5) * 0.25;
          rightArmRef.current.rotation.x = -0.6 - gestureLift;
          rightArmRef.current.rotation.y = 0.3;
          rightArmRef.current.rotation.z = 0.3 + Math.sin(t * 3.0) * 0.15;
        } else {
          // Relaxed resting arm during listening pause
          rightArmRef.current.rotation.x = -0.1;
          rightArmRef.current.rotation.y = 0;
          rightArmRef.current.rotation.z = 0.08;
        }
      }

      if (leftArmRef.current) {
        // Subtle secondary hand motion
        leftArmRef.current.rotation.x = -0.15 + Math.sin(t * 1.5) * 0.08;
        leftArmRef.current.rotation.z = -0.08;
      }
    } else {
      // Normal peaceful idle
      if (headRef.current) {
        headRef.current.rotation.x = 0.05 + Math.sin(t * 0.7) * 0.03;
        headRef.current.rotation.y = Math.sin(t * 0.5) * 0.08;
      }
      if (rightArmRef.current) rightArmRef.current.rotation.x = 0;
      if (leftArmRef.current) leftArmRef.current.rotation.x = 0;
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={[0, rotationY, 0]}>
      {/* 1. PELVIS & TROUSERS */}
      <mesh position={[0, 0.46, 0]} castShadow>
        <boxGeometry args={[0.26, 0.12, 0.18]} />
        <primitive object={terrainMaterials.roofSlate} attach="material" />
      </mesh>

      {/* Legs */}
      {[-0.075, 0.075].map((lx, i) => (
        <group key={`res-leg-${i}`} position={[lx, 0.42, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <boxGeometry args={[0.085, 0.4, 0.095]} />
            <primitive object={terrainMaterials.roofSlate} attach="material" />
          </mesh>
          {/* Shoes */}
          <mesh position={[0, -0.41, 0.03]} castShadow>
            <boxGeometry args={[0.095, 0.07, 0.15]} />
            <primitive object={terrainMaterials.darkTimber} attach="material" />
          </mesh>
        </group>
      ))}

      {/* 2. TORSO (Warm Cardigan / Casual Village Resident) */}
      <group ref={torsoRef} position={[0, 0.7, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.3, 0.38, 0.19]} />
          <primitive object={terrainMaterials.roadPath} attach="material" />
        </mesh>
        {/* Collar / Scarf */}
        <mesh position={[0, 0.18, 0.08]} castShadow>
          <boxGeometry args={[0.18, 0.06, 0.06]} />
          <primitive object={terrainMaterials.roofTerracotta} attach="material" />
        </mesh>
      </group>

      {/* 3. HEAD */}
      <group ref={headRef} position={[0, 0.98, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.17, 0.17, 0.17]} />
          <primitive object={terrainMaterials.skinTone} attach="material" />
        </mesh>
        {/* Hair / Headwear */}
        <mesh position={[0, 0.08, -0.02]} castShadow>
          <boxGeometry args={[0.19, 0.08, 0.18]} />
          <primitive object={terrainMaterials.darkTimber} attach="material" />
        </mesh>
      </group>

      {/* 4. ARMS */}
      {/* Left Arm */}
      <group ref={leftArmRef} position={[-0.19, 0.84, 0]}>
        <mesh position={[0, -0.16, 0]} castShadow>
          <boxGeometry args={[0.075, 0.32, 0.075]} />
          <primitive object={terrainMaterials.roadPath} attach="material" />
        </mesh>
        {/* Hand */}
        <mesh position={[0, -0.32, 0]} castShadow>
          <boxGeometry args={[0.065, 0.07, 0.065]} />
          <primitive object={terrainMaterials.skinTone} attach="material" />
        </mesh>
      </group>

      {/* Right Arm */}
      <group ref={rightArmRef} position={[0.19, 0.84, 0]}>
        <mesh position={[0, -0.16, 0]} castShadow>
          <boxGeometry args={[0.075, 0.32, 0.075]} />
          <primitive object={terrainMaterials.roadPath} attach="material" />
        </mesh>
        {/* Hand */}
        <mesh position={[0, -0.32, 0]} castShadow>
          <boxGeometry args={[0.065, 0.07, 0.065]} />
          <primitive object={terrainMaterials.skinTone} attach="material" />
        </mesh>
      </group>
    </group>
  );
};
