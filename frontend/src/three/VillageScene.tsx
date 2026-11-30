import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { EnvironmentLighting } from './EnvironmentLighting';
import { DioramaWorld } from './DioramaWorld';
import { SurveyorCharacter } from './SurveyorCharacter';
import { ResidentCharacter } from './ResidentCharacter';
import { SurveyMarkers } from './SurveyMarkers';
import { RoutePath } from './RoutePath';
import { CameraController } from './CameraController';

export const VillageScene: React.FC = () => {
  return (
    <div className="w-full h-full relative pointer-events-none select-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [14, 16, 15], fov: 38 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          alpha: true,
        }}
      >
        <Suspense fallback={null}>
          {/* Cinematic Directional & Ambient Lighting */}
          <EnvironmentLighting />

          {/* Miniature Diorama Village World */}
          <DioramaWorld />

          {/* Primary Field Surveyor */}
          <SurveyorCharacter isMainSurveyor={true} />

          {/* Secondary Field Surveyor for Multi-Agent Operations (Scene 4) */}
          <SurveyorCharacter
            position={[-4.5, 0.2, -2.4]}
            rotationY={-1.8}
            isMainSurveyor={false}
          />

          {/* Resident 004 in front of House 04 */}
          <ResidentCharacter position={[3.3, 0.1, 3.2]} />

          {/* Holographic Geodetic Survey Markers */}
          <SurveyMarkers />

          {/* Progressive Mission Route Path */}
          <RoutePath />

          {/* GSAP / Scroll-driven Camera Controller */}
          <CameraController />
        </Suspense>
      </Canvas>
    </div>
  );
};
