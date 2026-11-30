import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSimulationStore, MarkerPoint } from '../store/simulationStore';
import { terrainMaterials, TERRAIN_COLORS } from './materials';

const SurveyMarkerItem: React.FC<{ marker: MarkerPoint }> = ({ marker }) => {
  const pinRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  const { activeScene } = useSimulationStore();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() + marker.position[0];

    // Floating bobbing pin
    if (pinRef.current) {
      pinRef.current.position.y = marker.position[1] + 1.2 + Math.sin(t * 2.5) * 0.08;
      pinRef.current.rotation.y = t * 1.2;
    }

    // Expanding concentric holographic pulse rings on ground
    if (ringRef.current) {
      const pulsePhase = (t * 1.5) % 1;
      ringRef.current.scale.set(1 + pulsePhase * 1.8, 1 + pulsePhase * 1.8, 1);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - pulsePhase) * 0.7;
    }
    if (ring2Ref.current) {
      const pulsePhase = ((t * 1.5) + 0.5) % 1;
      ring2Ref.current.scale.set(1 + pulsePhase * 1.8, 1 + pulsePhase * 1.8, 1);
      (ring2Ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - pulsePhase) * 0.7;
    }
  });

  const material =
    marker.status === 'completed'
      ? terrainMaterials.markerGreen
      : marker.status === 'in_progress'
      ? terrainMaterials.markerAmber
      : terrainMaterials.markerSage;

  const ringColor =
    marker.status === 'completed'
      ? 0x4EBA6F
      : marker.status === 'in_progress'
      ? 0xF59E0B
      : TERRAIN_COLORS.sage;

  // In Scene 1 and 2, focus is only on primary markers. In Scene 4 & 5, show all village markers
  const isVisibleInCurrentScene =
    activeScene >= 4 ||
    marker.id === 'loc-04' ||
    marker.id === 'loc-02' ||
    activeScene === 1;

  if (!isVisibleInCurrentScene) return null;

  return (
    <group position={[marker.position[0], 0, marker.position[2]]}>
      {/* Vertical Holographic Light Beam to ground */}
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 1.4]} />
        <primitive object={material} attach="material" />
      </mesh>

      {/* Ground Concentric Hologram Pulse Rings */}
      <mesh ref={ringRef} position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.25, 0.32, 24]} />
        <meshBasicMaterial color={ringColor} transparent opacity={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={ring2Ref} position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.25, 0.32, 24]} />
        <meshBasicMaterial color={ringColor} transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>

      {/* Floating Diamond Geodetic Marker Pin */}
      <group ref={pinRef}>
        {/* Diamond Core */}
        <mesh castShadow>
          <octahedronGeometry args={[0.22, 0]} />
          <primitive object={material} attach="material" />
        </mesh>
        {/* Orbiting Sensor Ring */}
        <mesh rotation={[Math.PI / 3, 0, 0]}>
          <torusGeometry args={[0.3, 0.018, 8, 24]} />
          <primitive object={material} attach="material" />
        </mesh>
      </group>
    </group>
  );
};

export const SurveyMarkers: React.FC = () => {
  const { markers } = useSimulationStore();

  return (
    <group>
      {markers.map((marker) => (
        <SurveyMarkerItem key={marker.id} marker={marker} />
      ))}
    </group>
  );
};
