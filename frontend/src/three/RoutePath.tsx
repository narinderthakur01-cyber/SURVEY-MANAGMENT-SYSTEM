import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useSimulationStore } from '../store/simulationStore';
import { TERRAIN_COLORS } from './materials';

export const RoutePath: React.FC = () => {
  const { activeScene, scrollProgress } = useSimulationStore();

  // Primary Path Curve from Start to House 04
  const primaryCurvePoints = useMemo(() => {
    return [
      new THREE.Vector3(-0.6, 0.12, 0.4),
      new THREE.Vector3(0.4, 0.12, 1.0),
      new THREE.Vector3(1.6, 0.12, 1.8),
      new THREE.Vector3(2.8, 0.12, 2.7),
    ];
  }, []);

  const primarySpline = useMemo(() => {
    return new THREE.CatmullRomCurve3(primaryCurvePoints);
  }, [primaryCurvePoints]);

  // Determine how much of the path is revealed based on scene and scroll progress
  let drawProgress = 0;
  if (activeScene === 1) {
    drawProgress = 0.05;
  } else if (activeScene === 2) {
    // Reveal progressively during Scene 2
    drawProgress = Math.min(Math.max((scrollProgress - 0.2) / 0.2, 0.05), 1.0);
  } else {
    drawProgress = 1.0;
  }

  // Create partial geometry along the spline
  const pathGeometry = useMemo(() => {
    const points = primarySpline.getPoints(40);
    const visibleCount = Math.max(Math.floor(points.length * drawProgress), 2);
    const visiblePoints = points.slice(0, visibleCount);
    return new THREE.BufferGeometry().setFromPoints(visiblePoints);
  }, [primarySpline, drawProgress]);

  // Primary Line Object
  const primaryLineObj = useMemo(() => {
    const mat = new THREE.LineBasicMaterial({
      color: activeScene >= 3 ? 0x4EBA6F : 0xF59E0B,
      linewidth: 3,
      transparent: true,
      opacity: 0.88,
    });
    return new THREE.Line(pathGeometry, mat);
  }, [pathGeometry, activeScene]);

  // Secondary Operations Routes (Scene 4 & 5)
  const secondaryLines = useMemo(() => {
    const line1 = [
      new THREE.Vector3(-2.4, 0.4, -0.5),
      new THREE.Vector3(-4.0, 0.2, -1.8),
      new THREE.Vector3(-6.0, 0.2, -3.4),
    ];
    const line2 = [
      new THREE.Vector3(0.0, 0.12, 0.8),
      new THREE.Vector3(0.2, 0.12, -2.0),
      new THREE.Vector3(1.0, 0.2, -3.8),
      new THREE.Vector3(4.5, 0.3, -3.5),
    ];
    const line3 = [
      new THREE.Vector3(-0.5, 0.12, 1.5),
      new THREE.Vector3(-1.2, 0.12, 3.8),
      new THREE.Vector3(-5.5, 0.2, 3.8),
    ];

    const mat = new THREE.LineBasicMaterial({
      color: TERRAIN_COLORS.sage,
      linewidth: 2,
      transparent: true,
      opacity: 0.65,
    });

    return [
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(line1), mat),
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(line2), mat),
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(line3), mat),
    ];
  }, []);

  return (
    <group>
      {/* Active Mission Route Line with Luminous Glow */}
      <primitive object={primaryLineObj} />

      {/* Holographic Dash Markers along active route */}
      {drawProgress > 0.2 && (
        <group position={[1.2, 0.14, 1.5]}>
          <mesh rotation={[-Math.PI / 2, 0, 0.6]}>
            <planeGeometry args={[0.08, 0.4]} />
            <meshBasicMaterial color={TERRAIN_COLORS.highlight} transparent opacity={0.7} />
          </mesh>
        </group>
      )}

      {/* Operations Multi-Agent Routes (Visible in Scene 4 & 5) */}
      {activeScene >= 4 && (
        <group>
          {secondaryLines.map((lineObj, idx) => (
            <primitive key={`sec-line-${idx}`} object={lineObj} />
          ))}
        </group>
      )}
    </group>
  );
};
