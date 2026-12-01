import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { terrainMaterials } from './materials';
import { useSimulationStore } from '../store/simulationStore';

interface SurveyorProps {
  position?: [number, number, number];
  rotationY?: number;
  isMainSurveyor?: boolean;
}

export const SurveyorCharacter: React.FC<SurveyorProps> = ({
  position = [0, 0, 0],
  rotationY = 0,
  isMainSurveyor = true,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const tabletRef = useRef<THREE.Group>(null);

  const { activeScene, scrollProgress } = useSimulationStore();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (!groupRef.current) return;

    if (isMainSurveyor) {
      if (activeScene === 1) {
        // Scene 1: Waiting near bridge entrance
        groupRef.current.position.set(-2.2, 0.1, 0.0);
        groupRef.current.rotation.y = Math.PI / 3;

        if (headRef.current) headRef.current.rotation.y = Math.sin(t * 0.8) * 0.1;
        if (rightArmRef.current) rightArmRef.current.rotation.x = Math.sin(t * 1.0) * 0.05;
        if (leftLegRef.current) leftLegRef.current.rotation.x = 0;
        if (rightLegRef.current) rightLegRef.current.rotation.x = 0;
      } else if (activeScene === 2) {
        // Scene 2: Walking smoothly along the cobblestone road into the central courtyard
        const scene2Progress = Math.min(Math.max((scrollProgress - 0.2) / 0.2, 0), 1);

        const startX = -2.2;
        const startZ = 0.0;
        const endX = -1.5;
        const endZ = 1.25;

        // Curved arc path
        const curX = THREE.MathUtils.lerp(startX, endX, scene2Progress);
        const curZ = THREE.MathUtils.lerp(startZ, endZ, scene2Progress) + Math.sin(scene2Progress * Math.PI) * 0.35;
        const walkBob = Math.abs(Math.sin(t * 8)) * 0.04;

        groupRef.current.position.set(curX, 0.1 + walkBob, curZ);

        // Heading direction
        const targetAngle = Math.atan2(endX - startX, endZ - startZ);
        groupRef.current.rotation.y = targetAngle;

        // Leg stride kinematics
        const walkSwing = Math.sin(t * 8) * 0.55;
        if (leftLegRef.current) leftLegRef.current.rotation.x = walkSwing;
        if (rightLegRef.current) rightLegRef.current.rotation.x = -walkSwing;

        if (rightArmRef.current) rightArmRef.current.rotation.x = -walkSwing * 0.7;
        if (leftArmRef.current) leftArmRef.current.rotation.x = -0.6 + Math.sin(t * 4) * 0.05;
        if (headRef.current) headRef.current.rotation.y = Math.sin(t * 2) * 0.08;
      } else if (activeScene === 3) {
        // Scene 3: Unobstructed in open village courtyard, directly facing Resident 004
        groupRef.current.position.set(-1.5, 0.1, 1.25);
        // Face directly East toward Resident at [-0.6, 0.1, 1.25]
        groupRef.current.rotation.y = Math.PI / 2;

        if (leftLegRef.current) leftLegRef.current.rotation.x = 0;
        if (rightLegRef.current) rightLegRef.current.rotation.x = 0;

        // Left arm lifts tablet up to eye level
        if (leftArmRef.current) {
          leftArmRef.current.rotation.x = -0.88;
          leftArmRef.current.rotation.z = 0.28;
        }

        // Right hand taps on tablet screen and gestures conversationally
        if (rightArmRef.current) {
          const tapPhase = (Math.sin(t * 3) + 1) * 0.5;
          rightArmRef.current.rotation.x = -0.7 - tapPhase * 0.22;
          rightArmRef.current.rotation.y = -0.35;
          rightArmRef.current.rotation.z = -0.2;
        }

        // Attentive head tilts & nods
        if (headRef.current) {
          headRef.current.rotation.x = 0.08 + Math.sin(t * 1.6) * 0.07;
          headRef.current.rotation.y = Math.sin(t * 0.8) * 0.1;
        }

        if (tabletRef.current) {
          tabletRef.current.scale.setScalar(1 + Math.sin(t * 4) * 0.02);
        }
      } else {
        // Scene 4 & 5
        groupRef.current.position.set(-1.5, 0.1, 1.25);
        groupRef.current.rotation.y = Math.PI / 2;
        if (headRef.current) headRef.current.rotation.y = Math.sin(t * 0.5) * 0.08;
      }
    } else {
      // Secondary background surveyor
      const walkCycle = Math.sin(t * 4 + position[0]) * 0.35;
      if (leftLegRef.current) leftLegRef.current.rotation.x = walkCycle;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -walkCycle;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -walkCycle;
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={[0, rotationY, 0]}>
      {/* 1. PELVIS / HIPS */}
      <mesh position={[0, 0.48, 0]} castShadow>
        <boxGeometry args={[0.26, 0.12, 0.18]} />
        <primitive object={terrainMaterials.surveyorJacket} attach="material" />
      </mesh>

      {/* 2. LEGS */}
      <group ref={leftLegRef} position={[-0.08, 0.44, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <boxGeometry args={[0.09, 0.4, 0.1]} />
          <primitive object={terrainMaterials.surveyorJacket} attach="material" />
        </mesh>
        <mesh position={[0, -0.42, 0.03]} castShadow>
          <boxGeometry args={[0.1, 0.08, 0.16]} />
          <primitive object={terrainMaterials.darkTimber} attach="material" />
        </mesh>
      </group>

      <group ref={rightLegRef} position={[0.08, 0.44, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <boxGeometry args={[0.09, 0.4, 0.1]} />
          <primitive object={terrainMaterials.surveyorJacket} attach="material" />
        </mesh>
        <mesh position={[0, -0.42, 0.03]} castShadow>
          <boxGeometry args={[0.1, 0.08, 0.16]} />
          <primitive object={terrainMaterials.darkTimber} attach="material" />
        </mesh>
      </group>

      {/* 3. TORSO & HIGH-VISIBILITY SAFETY VEST */}
      <group position={[0, 0.72, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.32, 0.4, 0.2]} />
          <primitive object={terrainMaterials.surveyorVest} attach="material" />
        </mesh>
        <mesh position={[0, 0.05, 0.105]} castShadow>
          <boxGeometry args={[0.28, 0.04, 0.01]} />
          <primitive object={terrainMaterials.tabletScreen} attach="material" />
        </mesh>
        <mesh position={[0, -0.08, 0.105]} castShadow>
          <boxGeometry args={[0.28, 0.04, 0.01]} />
          <primitive object={terrainMaterials.tabletScreen} attach="material" />
        </mesh>

        {/* Survey Backpack with GNSS Geodetic Receiver */}
        <mesh position={[0, 0.02, -0.14]} castShadow>
          <boxGeometry args={[0.24, 0.32, 0.12]} />
          <primitive object={terrainMaterials.dioramaBase} attach="material" />
        </mesh>
        <mesh position={[0.08, 0.28, -0.16]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.32]} />
          <primitive object={terrainMaterials.bridgeStone} attach="material" />
        </mesh>
        <mesh position={[0.08, 0.44, -0.16]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.03, 8]} />
          <primitive object={terrainMaterials.tabletScreen} attach="material" />
        </mesh>
      </group>

      {/* 4. HEAD & SURVEYOR CAP */}
      <group ref={headRef} position={[0, 1.02, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.18, 0.18, 0.18]} />
          <primitive object={terrainMaterials.skinTone} attach="material" />
        </mesh>
        <mesh position={[0, 0.09, 0]} castShadow>
          <boxGeometry args={[0.2, 0.08, 0.2]} />
          <primitive object={terrainMaterials.surveyorVest} attach="material" />
        </mesh>
        <mesh position={[0, 0.06, 0.14]} castShadow>
          <boxGeometry args={[0.18, 0.02, 0.12]} />
          <primitive object={terrainMaterials.darkTimber} attach="material" />
        </mesh>
      </group>

      {/* 5. ARMS & SURVEY EQUIPMENT */}
      <group ref={leftArmRef} position={[-0.2, 0.88, 0]}>
        <mesh position={[0, -0.16, 0.06]} rotation={[0.4, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.32, 0.08]} />
          <primitive object={terrainMaterials.surveyorVest} attach="material" />
        </mesh>
        <mesh position={[0, -0.32, 0.12]} castShadow>
          <boxGeometry args={[0.07, 0.08, 0.07]} />
          <primitive object={terrainMaterials.skinTone} attach="material" />
        </mesh>
        {/* Field Tablet with Glowing Screen */}
        <group ref={tabletRef} position={[-0.02, -0.32, 0.22]} rotation={[-0.6, 0.4, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.32, 0.02]} />
            <primitive object={terrainMaterials.dioramaBase} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0.015]}>
            <planeGeometry args={[0.2, 0.28]} />
            <primitive object={terrainMaterials.tabletScreen} attach="material" />
          </mesh>
        </group>
      </group>

      <group ref={rightArmRef} position={[0.2, 0.88, 0]}>
        <mesh position={[0, -0.16, 0]} castShadow>
          <boxGeometry args={[0.08, 0.32, 0.08]} />
          <primitive object={terrainMaterials.surveyorVest} attach="material" />
        </mesh>
        <mesh position={[0, -0.32, 0]} castShadow>
          <boxGeometry args={[0.07, 0.08, 0.07]} />
          <primitive object={terrainMaterials.skinTone} attach="material" />
        </mesh>
      </group>
    </group>
  );
};
