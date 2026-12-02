import React, { useEffect } from 'react';
import { TerrainExhibition } from '../../components/exhibition/TerrainExhibition';

export const ExhibitionPage: React.FC = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return <TerrainExhibition />;
};
