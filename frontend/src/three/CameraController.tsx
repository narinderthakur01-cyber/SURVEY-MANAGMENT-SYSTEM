import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useSimulationStore } from '../store/simulationStore';

export const CameraController: React.FC = () => {
  const { camera } = useThree();
  const { scrollProgress, isReducedMotion } = useSimulationStore();
  const targetLookAt = useRef(new THREE.Vector3(0, 0, 0));

  // Keyframes for the 5 Cinematic Scenes along scrollProgress [0.0 -> 1.0]
  // 0.0 - 0.2: Scene 1 (The World - Wide Aerial Isometric)
  // 0.2 - 0.4: Scene 2 (The Mission - Descending to Surveyor)
  // 0.4 - 0.6: Scene 3 (The Human Interaction - Close conversational frame)
  // 0.6 - 0.8: Scene 4 (The Operation - High tactical overview)
  // 0.8 - 1.0: Scene 5 (The Intelligence - Geospatial Operations Command)

  const cameraKeyframes = [
    { p: 0.0, pos: [14.0, 16.0, 15.0], target: [0.0, 0.0, 0.0] },      // Scene 1: Wide Aerial
    { p: 0.15, pos: [11.0, 13.0, 12.0], target: [0.0, 0.2, 0.5] },     // Transition 1->2
    { p: 0.28, pos: [4.2, 5.2, 5.8], target: [1.2, 0.4, 1.4] },        // Scene 2: The Mission
    { p: 0.45, pos: [4.6, 2.3, 4.8], target: [3.1, 0.8, 2.9] },        // Scene 3: The Interaction
    { p: 0.65, pos: [12.5, 15.5, 13.5], target: [0.0, 0.5, 0.0] },     // Scene 4: The Operation
    { p: 0.85, pos: [9.5, 13.0, 11.0], target: [-1.5, 0.5, -0.5] },    // Scene 5: The Intelligence
    { p: 1.0, pos: [9.5, 13.0, 11.0], target: [-1.5, 0.5, -0.5] },
  ];

  // Interpolate between keyframes based on normalized scrollProgress
  const getInterpolatedCamera = (progress: number) => {
    const clamped = Math.max(0, Math.min(1, progress));
    
    // Find surrounding keyframes
    let k1 = cameraKeyframes[0];
    let k2 = cameraKeyframes[1];
    for (let i = 0; i < cameraKeyframes.length - 1; i++) {
      if (clamped >= cameraKeyframes[i].p && clamped <= cameraKeyframes[i + 1].p) {
        k1 = cameraKeyframes[i];
        k2 = cameraKeyframes[i + 1];
        break;
      }
    }

    const span = k2.p - k1.p;
    const factor = span === 0 ? 0 : (clamped - k1.p) / span;
    // Smooth cubic easing for camera interpolation
    const ease = factor < 0.5 ? 4 * factor * factor * factor : 1 - Math.pow(-2 * factor + 2, 3) / 2;

    const posX = THREE.MathUtils.lerp(k1.pos[0], k2.pos[0], ease);
    const posY = THREE.MathUtils.lerp(k1.pos[1], k2.pos[1], ease);
    const posZ = THREE.MathUtils.lerp(k1.pos[2], k2.pos[2], ease);

    const tarX = THREE.MathUtils.lerp(k1.target[0], k2.target[0], ease);
    const tarY = THREE.MathUtils.lerp(k1.target[1], k2.target[1], ease);
    const tarZ = THREE.MathUtils.lerp(k1.target[2], k2.target[2], ease);

    return {
      pos: new THREE.Vector3(posX, posY, posZ),
      target: new THREE.Vector3(tarX, tarY, tarZ),
    };
  };

  useFrame((_, delta) => {
    const targetState = getInterpolatedCamera(scrollProgress);

    if (isReducedMotion) {
      // Instant snap or high damping for reduced motion
      camera.position.copy(targetState.pos);
      targetLookAt.current.copy(targetState.target);
      camera.lookAt(targetLookAt.current);
      return;
    }

    // Smooth cinematic spring/lerp (delta independent)
    const lerpSpeed = Math.min(delta * 4.5, 0.3);
    camera.position.lerp(targetState.pos, lerpSpeed);
    targetLookAt.current.lerp(targetState.target, lerpSpeed);
    camera.lookAt(targetLookAt.current);
  });

  return null;
};
