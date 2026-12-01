import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useSimulationStore } from '../store/simulationStore';
import { TERRAIN_COLORS } from './materials';

export const RoutePath: React.FC = () => {
  const { activeScene, scrollProgress } = useSimulationStore();

  const primaryCurvePoints = useMemo(() => {
    return [
      new THREE.Vector3(-2.2, 0.12, 0.0),
      new THREE.Vector3(-1.8, 0.12, 0.45),
      new THREE.Vector3(-1.6, 0.12, 0.85),
      new THREE.Vector3(-1.5, 0.12, 1.25),
    ];
  }, []);

  const primarySpline = useMemo(() => {
    return new THREE.CatmullRomCurve3(primaryCurvePoints);
  }, [primaryCurvePoints]);

  let drawProgress = 0;
  if (activeScene === 1) {
    drawProgress = 0.05;
  } else if (activeScene === 2) {
    drawProgress = Math.min(Math.max((scrollProgress - 0.2) / 0.2, 0.05), 1.0);
  } else {
    drawProgress = 1.0;
  }

  const pathGeometry = useMemo(() => {
    const points = primarySpline.getPoints(40);
    const visibleCount = Math.max(Math.floor(points.length * drawProgress), 2);
    const visiblePoints = points.slice(0, visibleCount);
    return new THREE.BufferGeometry().setFromPoints(visiblePoints);
  }, [primarySpline, drawProgress]);

  const primaryLineObj = useMemo(() => {
    const mat = new THREE.LineBasicMaterial({
      color: activeScene >= 3 ? 0x4EBA6F : 0xF59E0B,
      linewidth: 3,
      transparent: true,
      opacity: 0.88,
    });
    return new THREE.Line(pathGeometry, mat);
  }, [pathGeometry, activeScene]);

  const secondaryLines = useMemo(() => {
    const line1 = [
      new THREE.Vector3(-3.6, 0.35, -0.4),
      new THREE.Vector3(-5.5, 0.2, -2.5),
      new THREE.Vector3(-7.2, 0.2, -4.0),
    ];
    const line2 = [
      new THREE.Vector3(-1.5, 0.12, 1.25),
      new THREE.Vector3(1.2, 0.12, -2.0),
      new THREE.Vector3(4.5, 0.25, -4.2),
    ];
    const line3 = [
      new THREE.Vector3(-1.5, 0.12, 1.25),
      new THREE.Vector3(-1.2, 0.12, 4.0),
      new THREE.Vector3(-6.5, 0.2, 4.5),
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
      <primitive object={primaryLineObj} />

      {drawProgress > 0.2 && (
        <group position={[-0.6, 0.14, 0.9]}>
          <mesh rotation={[-Math.PI / 2, 0, 0.5]}>
            <planeGeometry args={[0.08, 0.35]} />
            <meshBasicMaterial color={TERRAIN_COLORS.highlight} transparent opacity={0.7} />
          </mesh>
        </group>
      )}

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
