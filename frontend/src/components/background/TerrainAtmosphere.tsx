import React from 'react';
import { FluidParticlesBackground } from './FluidParticlesBackground';

interface TerrainAtmosphereProps {
  subtle?: boolean;
}

/**
 * Coordinates the visible animated dashboard atmosphere using
 * FluidParticlesBackground (21st.dev/@bundui/components/fluid-particles-background).
 */
export const TerrainAtmosphere: React.FC<TerrainAtmosphereProps> = ({ subtle = false }) => {
  return (
    <FluidParticlesBackground
      density={subtle ? 68 : 84}
      speed={subtle ? 0.5 : 0.62}
      interactionRadius={130}
    />
  );
};
