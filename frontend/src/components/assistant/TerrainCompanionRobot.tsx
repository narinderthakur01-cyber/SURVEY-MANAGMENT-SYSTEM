import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export type RobotMood =
  | 'idle'
  | 'hover'
  | 'attentive'
  | 'thinking'
  | 'responding'
  | 'success'
  | 'error'
  | 'sleep';

interface TerrainCompanionRobotProps {
  mood: RobotMood;
  pointerOffset?: { x: number; y: number };
  className?: string;
}

const RobotCharacterMesh: React.FC<{
  mood: RobotMood;
  pointerOffset: { x: number; y: number };
}> = ({ mood, pointerOffset }) => {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);
  const antennaRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (!rootRef.current || !headRef.current || !leftEyeRef.current || !rightEyeRef.current) return;

    // Breathing vertical motion
    const breathAmp = mood === 'sleep' ? 0.015 : mood === 'thinking' ? 0.05 : 0.035;
    const breathSpeed = mood === 'thinking' ? 4.2 : mood === 'sleep' ? 1.1 : 2.1;
    rootRef.current.position.y = Math.sin(t * breathSpeed) * breathAmp;

    // Head orientation by mood + cursor tracking
    let targetRotY = pointerOffset.x * 0.42;
    let targetRotX = -pointerOffset.y * 0.24;
    let targetRotZ = 0;

    if (mood === 'thinking') {
      targetRotY = Math.sin(t * 2.8) * 0.18;
      targetRotX = -0.08;
      targetRotZ = Math.sin(t * 1.4) * 0.06;
    } else if (mood === 'success' || mood === 'responding') {
      targetRotX = Math.sin(t * 5.0) * 0.08 - 0.05;
    } else if (mood === 'error') {
      targetRotZ = 0.14;
      targetRotX = 0.08;
    } else if (mood === 'sleep') {
      targetRotX = 0.28;
      targetRotY = 0;
    }

    headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, targetRotY, 0.12);
    headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, targetRotX, 0.12);
    headRef.current.rotation.z = THREE.MathUtils.lerp(headRef.current.rotation.z, targetRotZ, 0.12);

    // Blinking & expressive eye scaling
    const blinkCycle = t % 4.4;
    const isBlinking = blinkCycle > 4.22 && mood !== 'thinking';
    let eyeScaleY = isBlinking ? 0.12 : 1.0;
    if (mood === 'sleep') eyeScaleY = 0.16;
    else if (mood === 'success') eyeScaleY = 1.2;
    else if (mood === 'thinking') eyeScaleY = 0.72 + Math.sin(t * 6) * 0.25;

    leftEyeRef.current.scale.y = THREE.MathUtils.lerp(leftEyeRef.current.scale.y, eyeScaleY, 0.25);
    rightEyeRef.current.scale.y = THREE.MathUtils.lerp(rightEyeRef.current.scale.y, eyeScaleY, 0.25);

    if (antennaRef.current) {
      antennaRef.current.rotation.z = Math.sin(t * 2.0) * 0.08;
    }
  });

  const eyeColor = mood === 'error' ? '#E58A7E' : mood === 'success' ? '#8BE0A4' : '#F4F2ED';

  return (
    <group ref={rootRef} position={[0, -0.08, 0]}>
      {/* Matte Chalk Ceramic Base Body */}
      <mesh position={[0, -0.42, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.46, 0.56, 24]} />
        <meshStandardMaterial color="#F4F2ED" roughness={0.72} metalness={0.08} />
      </mesh>

      {/* Brushed Titanium Collar Ring */}
      <mesh position={[0, -0.1, 0]}>
        <cylinderGeometry args={[0.34, 0.36, 0.1, 24]} />
        <meshStandardMaterial color="#777570" roughness={0.35} metalness={0.7} />
      </mesh>

      {/* Articulated Head Assembly */}
      <group ref={headRef} position={[0, 0.32, 0]}>
        {/* Chalk Ceramic Head Shell */}
        <mesh castShadow>
          <boxGeometry args={[0.96, 0.68, 0.72]} />
          <meshStandardMaterial color="#F4F2ED" roughness={0.68} metalness={0.08} />
        </mesh>

        {/* Brushed Titanium Side Ear Caps */}
        <mesh position={[-0.51, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.14, 0.14, 0.08, 16]} />
          <meshStandardMaterial color="#777570" roughness={0.32} metalness={0.72} />
        </mesh>
        <mesh position={[0.51, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.14, 0.14, 0.08, 16]} />
          <meshStandardMaterial color="#777570" roughness={0.32} metalness={0.72} />
        </mesh>

        {/* Carbon-Black Digital Visor */}
        <mesh position={[0, 0, 0.365]}>
          <planeGeometry args={[0.78, 0.46]} />
          <meshStandardMaterial color="#0C0C0C" roughness={0.25} metalness={0.35} />
        </mesh>

        {/* Expressive White Digital Eyes */}
        <mesh ref={leftEyeRef} position={[-0.18, 0.02, 0.375]}>
          <planeGeometry args={[0.14, 0.17]} />
          <meshBasicMaterial color={eyeColor} />
        </mesh>
        <mesh ref={rightEyeRef} position={[0.18, 0.02, 0.375]}>
          <planeGeometry args={[0.14, 0.17]} />
          <meshBasicMaterial color={eyeColor} />
        </mesh>

        {/* Titanium Telemetry Antenna */}
        <mesh ref={antennaRef} position={[0, 0.46, 0]}>
          <cylinderGeometry args={[0.02, 0.025, 0.24, 10]} />
          <meshStandardMaterial color="#777570" roughness={0.3} metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.6, 0]}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshStandardMaterial color="#D6D3CB" roughness={0.25} metalness={0.6} />
        </mesh>
      </group>
    </group>
  );
};

export const TerrainCompanionRobot: React.FC<TerrainCompanionRobotProps> = ({
  mood,
  pointerOffset = { x: 0, y: 0 },
  className = 'w-14 h-14',
}) => {
  const [webglSupported] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      const canvas = document.createElement('canvas');
      return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
    } catch {
      return false;
    }
  });

  const fallbackEyeHeight = useMemo(() => {
    if (mood === 'sleep') return 2;
    if (mood === 'thinking') return 4;
    return 6;
  }, [mood]);

  if (!webglSupported) {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <rect x="10" y="10" width="28" height="22" rx="5" fill="#F4F2ED" stroke="#777570" strokeWidth="2" />
          <rect x="14" y="15" width="20" height="12" rx="2.5" fill="#0C0C0C" />
          <rect x="18" y="18" width="4" height={fallbackEyeHeight} rx="1" fill="#F4F2ED" />
          <rect x="26" y="18" width="4" height={fallbackEyeHeight} rx="1" fill="#F4F2ED" />
          <rect x="16" y="34" width="16" height="8" rx="3" fill="#D6D3CB" />
        </svg>
      </div>
    );
  }

  return (
    <div className={className}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.25, 2.35], fov: 36 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      >
        <ambientLight intensity={0.75} color="#F4F2ED" />
        <directionalLight position={[2.5, 3.5, 3.5]} intensity={1.3} color="#FFFFFF" />
        <directionalLight position={[-2.5, -1, 1.5]} intensity={0.45} color="#D6D3CB" />
        <RobotCharacterMesh mood={mood} pointerOffset={pointerOffset} />
      </Canvas>
    </div>
  );
};
