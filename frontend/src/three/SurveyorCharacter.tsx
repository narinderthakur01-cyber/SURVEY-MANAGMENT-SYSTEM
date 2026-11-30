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
      // Dynamic Position & Rotation based on activeScene / scrollProgress
      // Path from Bridge/Road [-0.6, 0.1, 0.4] -> House 04 Lawn [2.8, 0.1, 2.7]
      if (activeScene === 1) {
        // Scene 1: Waiting at edge of town
        groupRef.current.position.set(-0.6, 0.1, 0.4);
        groupRef.current.rotation.y = -0.5;

        // Subtle idle breathing
        if (headRef.current) headRef.current.rotation.y = Math.sin(t * 0.8) * 0.1;
        if (rightArmRef.current) rightArmRef.current.rotation.x = Math.sin(t * 1.0) * 0.05;
        if (leftLegRef.current) leftLegRef.current.rotation.x = 0;
        if (rightLegRef.current) rightLegRef.current.rotation.x = 0;
      } else if (activeScene === 2) {
        // Scene 2: Moving along the road towards House 04
        // Normalized progress inside scene 2 (scrollProgress roughly 0.2 to 0.4)
        const scene2Progress = Math.min(Math.max((scrollProgress - 0.2) / 0.2, 0), 1);
        
        // Interpolate along path
        const startX = -0.6;
        const startZ = 0.4;
        const endX = 2.8;
        const endZ = 2.7;

        // Add gentle curve
        const curX = THREE.MathUtils.lerp(startX, endX, scene2Progress);
        const curZ = THREE.MathUtils.lerp(startZ, endZ, scene2Progress) + Math.sin(scene2Progress * Math.PI) * 0.4;
        const walkBob = Math.abs(Math.sin(t * 8)) * 0.04;

        groupRef.current.position.set(curX, 0.1 + walkBob, curZ);
        
        // Calculate heading angle
        const targetAngle = Math.atan2(endX - startX, endZ - startZ);
        groupRef.current.rotation.y = targetAngle;

        // Walking leg swing kinematics
        const walkSwing = Math.sin(t * 8) * 0.6;
        if (leftLegRef.current) leftLegRef.current.rotation.x = walkSwing;
        if (rightLegRef.current) rightLegRef.current.rotation.x = -walkSwing;
        
        // Left arm carries tablet steady, right arm swings with stride
        if (rightArmRef.current) rightArmRef.current.rotation.x = -walkSwing * 0.7;
        if (leftArmRef.current) leftArmRef.current.rotation.x = -0.6 + Math.sin(t * 4) * 0.05;
        if (headRef.current) headRef.current.rotation.y = Math.sin(t * 2) * 0.1;
      } else if (activeScene === 3) {
        // Scene 3: THE HUMAN INTERACTION (At House 04 Lawn facing Resident 004)
        groupRef.current.position.set(2.8, 0.1, 2.7);
        // Face Resident at [3.3, 0.1, 3.2]
        groupRef.current.rotation.y = Math.PI / 4 + 0.1;

        // Reset legs to stationary stance
        if (leftLegRef.current) leftLegRef.current.rotation.x = 0;
        if (rightLegRef.current) rightLegRef.current.rotation.x = 0;

        // Gestural Survey Interaction:
        // Left arm holds up digital tablet
        if (leftArmRef.current) {
          leftArmRef.current.rotation.x = -0.85;
          leftArmRef.current.rotation.z = 0.3;
        }

        // Right hand taps on tablet screen periodically and gestures
        if (rightArmRef.current) {
          const tapPhase = (Math.sin(t * 3) + 1) * 0.5;
          rightArmRef.current.rotation.x = -0.7 - tapPhase * 0.2;
          rightArmRef.current.rotation.y = -0.4;
          rightArmRef.current.rotation.z = -0.2;
        }

        // Head nods and tilts attentively while listening/asking
        if (headRef.current) {
          headRef.current.rotation.x = 0.1 + Math.sin(t * 1.5) * 0.08;
          headRef.current.rotation.y = Math.sin(t * 0.7) * 0.12;
        }

        // Tablet pulse
        if (tabletRef.current) {
          tabletRef.current.scale.setScalar(1 + Math.sin(t * 4) * 0.02);
        }
      } else {
        // Scene 4 & 5: High isometric overview, surveyor continues logging
        groupRef.current.position.set(2.8, 0.1, 2.7);
        groupRef.current.rotation.y = Math.PI / 4;
        if (headRef.current) headRef.current.rotation.y = Math.sin(t * 0.5) * 0.1;
      }
    } else {
      // Secondary background surveyor subtle animation
      const walkCycle = Math.sin(t * 4 + position[0]) * 0.4;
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
      {/* Left Leg */}
      <group ref={leftLegRef} position={[-0.08, 0.44, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <boxGeometry args={[0.09, 0.4, 0.1]} />
          <primitive object={terrainMaterials.surveyorJacket} attach="material" />
        </mesh>
        {/* Boot */}
        <mesh position={[0, -0.42, 0.03]} castShadow>
          <boxGeometry args={[0.1, 0.08, 0.16]} />
          <primitive object={terrainMaterials.darkTimber} attach="material" />
        </mesh>
      </group>

      {/* Right Leg */}
      <group ref={rightLegRef} position={[0.08, 0.44, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <boxGeometry args={[0.09, 0.4, 0.1]} />
          <primitive object={terrainMaterials.surveyorJacket} attach="material" />
        </mesh>
        {/* Boot */}
        <mesh position={[0, -0.42, 0.03]} castShadow>
          <boxGeometry args={[0.1, 0.08, 0.16]} />
          <primitive object={terrainMaterials.darkTimber} attach="material" />
        </mesh>
      </group>

      {/* 3. TORSO & HIGH-VISIBILITY SAFETY VEST */}
      <group position={[0, 0.72, 0]}>
        {/* Main Torso */}
        <mesh castShadow>
          <boxGeometry args={[0.32, 0.4, 0.2]} />
          <primitive object={terrainMaterials.surveyorVest} attach="material" />
        </mesh>
        {/* Retroreflective Safety Stripes */}
        <mesh position={[0, 0.05, 0.105]} castShadow>
          <boxGeometry args={[0.28, 0.04, 0.01]} />
          <primitive object={terrainMaterials.tabletScreen} attach="material" />
        </mesh>
        <mesh position={[0, -0.08, 0.105]} castShadow>
          <boxGeometry args={[0.28, 0.04, 0.01]} />
          <primitive object={terrainMaterials.tabletScreen} attach="material" />
        </mesh>

        {/* Survey Backpack with GNSS Antenna */}
        <mesh position={[0, 0.02, -0.14]} castShadow>
          <boxGeometry args={[0.24, 0.32, 0.12]} />
          <primitive object={terrainMaterials.dioramaBase} attach="material" />
        </mesh>
        {/* GNSS Geodetic Antenna Rod */}
        <mesh position={[0.08, 0.28, -0.16]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.32]} />
          <primitive object={terrainMaterials.bridgeStone} attach="material" />
        </mesh>
        {/* Antenna Mushroom Dome */}
        <mesh position={[0.08, 0.44, -0.16]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.03, 8]} />
          <primitive object={terrainMaterials.tabletScreen} attach="material" />
        </mesh>
      </group>

      {/* 4. HEAD & SURVEYOR CAP */}
      <group ref={headRef} position={[0, 1.02, 0]}>
        {/* Face / Head */}
        <mesh castShadow>
          <boxGeometry args={[0.18, 0.18, 0.18]} />
          <primitive object={terrainMaterials.skinTone} attach="material" />
        </mesh>
        {/* Field Cap */}
        <mesh position={[0, 0.09, 0]} castShadow>
          <boxGeometry args={[0.2, 0.08, 0.2]} />
          <primitive object={terrainMaterials.surveyorVest} attach="material" />
        </mesh>
        {/* Cap Visor */}
        <mesh position={[0, 0.06, 0.14]} castShadow>
          <boxGeometry args={[0.18, 0.02, 0.12]} />
          <primitive object={terrainMaterials.darkTimber} attach="material" />
        </mesh>
      </group>

      {/* 5. ARMS & SURVEY EQUIPMENT */}
      {/* Left Arm holding Digital Tablet */}
      <group ref={leftArmRef} position={[-0.2, 0.88, 0]}>
        <mesh position={[0, -0.16, 0.06]} rotation={[0.4, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.32, 0.08]} />
          <primitive object={terrainMaterials.surveyorVest} attach="material" />
        </mesh>
        {/* Hand */}
        <mesh position={[0, -0.32, 0.12]} castShadow>
          <boxGeometry args={[0.07, 0.08, 0.07]} />
          <primitive object={terrainMaterials.skinTone} attach="material" />
        </mesh>
        {/* Field Tablet / Clipboard with Glowing Screen */}
        <group ref={tabletRef} position={[-0.02, -0.32, 0.22]} rotation={[-0.6, 0.4, 0]}>
          {/* Rugged Tablet Casing */}
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.32, 0.02]} />
            <primitive object={terrainMaterials.dioramaBase} attach="material" />
          </mesh>
          {/* Glowing Survey UI Screen */}
          <mesh position={[0, 0, 0.015]}>
            <planeGeometry args={[0.2, 0.28]} />
            <primitive object={terrainMaterials.tabletScreen} attach="material" />
          </mesh>
        </group>
      </group>

      {/* Right Arm */}
      <group ref={rightArmRef} position={[0.2, 0.88, 0]}>
        <mesh position={[0, -0.16, 0]} castShadow>
          <boxGeometry args={[0.08, 0.32, 0.08]} />
          <primitive object={terrainMaterials.surveyorVest} attach="material" />
        </mesh>
        {/* Hand */}
        <mesh position={[0, -0.32, 0]} castShadow>
          <boxGeometry args={[0.07, 0.08, 0.07]} />
          <primitive object={terrainMaterials.skinTone} attach="material" />
        </mesh>
      </group>
    </group>
  );
};
