import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useSimulationStore } from '../store/simulationStore';

export const CameraController: React.FC = () => {
  const { camera } = useThree();
  const { scrollProgress, isReducedMotion } = useSimulationStore();
  const targetLookAt = useRef(new THREE.Vector3(0, 0, 0));

  // Coordinated Camera Keyframes for the 5 Cinematic Scenes
  // 0.0 - 0.20: Scene 1 (The World - Wide Aerial Isometric, diorama framed center-right)
  // 0.20 - 0.40: Scene 2 (The Mission - Descending to Surveyor along cobblestone road)
  // 0.40 - 0.62: Scene 3 (The Human Interaction - Unobstructed eye-level framing of both characters in open courtyard)
  // 0.62 - 0.82: Scene 4 (The Operation - Wide tactical multi-agent operations)
  // 0.82 - 1.00: Scene 5 (The Intelligence - Geospatial Operations Command)

  const cameraKeyframes = [
    { p: 0.0, pos: [14.0, 16.0, 15.0], target: [2.2, 0.0, 0.0] },      // Scene 1: Aerial, offset right for headline
    { p: 0.16, pos: [10.5, 12.0, 12.0], target: [1.2, 0.2, 0.5] },     // Transition 1->2
    { p: 0.28, pos: [2.2, 4.2, 5.2], target: [0.0, 0.4, 1.0] },        // Scene 2: The Mission
    { p: 0.38, pos: [0.4, 2.4, 4.8], target: [-0.2, 0.6, 1.1] },       // Transition 2->3
    { p: 0.44, pos: [-0.1, 1.8, 4.4], target: [-0.4, 0.8, 1.25] },     // Scene 3: Unobstructed hold
    { p: 0.50, pos: [-0.1, 1.8, 4.4], target: [-0.4, 0.8, 1.25] },     // Scene 3: Center hold
    { p: 0.58, pos: [-0.1, 1.8, 4.4], target: [-0.4, 0.8, 1.25] },     // Scene 3: Exit hold
    { p: 0.68, pos: [8.5, 12.5, 11.5], target: [0.0, 0.5, 0.0] },      // Transition 3->4
    { p: 0.76, pos: [13.0, 16.5, 14.0], target: [0.0, 0.5, 0.0] },     // Scene 4: The Operation
    { p: 0.88, pos: [9.0, 13.5, 11.5], target: [-1.8, 0.5, -0.5] },    // Scene 5: The Intelligence
    { p: 1.0, pos: [9.0, 13.5, 11.5], target: [-1.8, 0.5, -0.5] },
  ];

  const getInterpolatedCamera = (progress: number) => {
    const clamped = Math.max(0, Math.min(1, progress));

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
    // Smooth cubic easing for fluid transitions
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
      camera.position.copy(targetState.pos);
      targetLookAt.current.copy(targetState.target);
      camera.lookAt(targetLookAt.current);
      return;
    }

    const lerpSpeed = Math.min(delta * 4.5, 0.3);
    camera.position.lerp(targetState.pos, lerpSpeed);
    targetLookAt.current.lerp(targetState.target, lerpSpeed);
    camera.lookAt(targetLookAt.current);
  });

  return null;
};
