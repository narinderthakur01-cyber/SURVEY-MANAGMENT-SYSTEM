import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { terrainMaterials, TERRAIN_COLORS } from './materials';

interface CottageProps {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  roofType?: 'terracotta' | 'slate';
  hasPorch?: boolean;
  hasChimney?: boolean;
  houseId?: string;
}

const Cottage: React.FC<CottageProps> = ({
  position,
  rotationY = 0,
  scale = 1,
  roofType = 'terracotta',
  hasPorch = false,
  hasChimney = true,
  houseId,
}) => {
  const roofMaterial = roofType === 'terracotta' ? terrainMaterials.roofTerracotta : terrainMaterials.roofSlate;

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Stone Foundation Slab */}
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <boxGeometry args={[2.4, 0.24, 2.2]} />
        <primitive object={terrainMaterials.bridgeStone} attach="material" />
      </mesh>

      {/* Main Ground Floor Walls */}
      <mesh position={[0, 0.85, 0]} receiveShadow castShadow>
        <boxGeometry args={[2.2, 1.25, 2.0]} />
        <primitive object={terrainMaterials.houseWallWhite} attach="material" />
      </mesh>

      {/* Timber Corner Quoins / Beams */}
      {[-1.05, 1.05].map((x, i) =>
        [-0.95, 0.95].map((z, j) => (
          <mesh key={`beam-${i}-${j}`} position={[x, 0.85, z]} castShadow>
            <boxGeometry args={[0.14, 1.3, 0.14]} />
            <primitive object={terrainMaterials.houseWallTimber} attach="material" />
          </mesh>
        ))
      )}

      {/* Architectural Pitched Roof */}
      <group position={[0, 1.48, 0]}>
        <mesh rotation={[0, 0, Math.PI / 4]} position={[-0.64, 0.64, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.09, 2.3]} />
          <primitive object={roofMaterial} attach="material" />
        </mesh>
        <mesh rotation={[0, 0, -Math.PI / 4]} position={[0.64, 0.64, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.09, 2.3]} />
          <primitive object={roofMaterial} attach="material" />
        </mesh>
        {/* Front & Back Gable Triangles */}
        <mesh position={[0, 0.5, 1.01]} castShadow>
          <coneGeometry args={[1.15, 1.0, 4]} />
          <primitive object={terrainMaterials.houseWallWhite} attach="material" />
        </mesh>
        <mesh position={[0, 0.5, -1.01]} castShadow>
          <coneGeometry args={[1.15, 1.0, 4]} />
          <primitive object={terrainMaterials.houseWallWhite} attach="material" />
        </mesh>
      </group>

      {/* Stone Chimney */}
      {hasChimney && (
        <group position={[0.7, 2.0, -0.45]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.34, 1.2, 0.34]} />
            <primitive object={terrainMaterials.bridgeStone} attach="material" />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <boxGeometry args={[0.42, 0.08, 0.42]} />
            <primitive object={terrainMaterials.darkTimber} attach="material" />
          </mesh>
        </group>
      )}

      {/* Warm Glowing Windows with Timber Frames */}
      <mesh position={[0.55, 0.85, 1.02]}>
        <planeGeometry args={[0.45, 0.52]} />
        <primitive object={terrainMaterials.windowGlow} attach="material" />
      </mesh>
      <mesh position={[-0.55, 0.85, 1.02]}>
        <planeGeometry args={[0.45, 0.52]} />
        <primitive object={terrainMaterials.windowGlow} attach="material" />
      </mesh>
      <mesh position={[0, 0.85, -1.02]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.45, 0.52]} />
        <primitive object={terrainMaterials.windowGlow} attach="material" />
      </mesh>

      {/* Front Door */}
      <mesh position={[0, 0.7, 1.015]}>
        <boxGeometry args={[0.48, 0.95, 0.04]} />
        <primitive object={terrainMaterials.darkTimber} attach="material" />
      </mesh>

      {/* Porch with Deck & Timber Awning for House 04 */}
      {hasPorch && (
        <group position={[0, 0, 1.3]}>
          <mesh position={[0, 0.1, 0.18]} receiveShadow castShadow>
            <boxGeometry args={[1.9, 0.18, 0.85]} />
            <primitive object={terrainMaterials.darkTimber} attach="material" />
          </mesh>
          <mesh position={[0, 0.05, 0.65]} receiveShadow>
            <boxGeometry args={[0.9, 0.1, 0.25]} />
            <primitive object={terrainMaterials.bridgeStone} attach="material" />
          </mesh>
          {[-0.8, 0.8].map((px, i) => (
            <mesh key={`post-${i}`} position={[px, 0.85, 0.5]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 1.5]} />
              <primitive object={terrainMaterials.houseWallWhite} attach="material" />
            </mesh>
          ))}
          <mesh position={[0, 1.55, 0.32]} rotation={[0.2, 0, 0]} castShadow>
            <boxGeometry args={[2.0, 0.07, 0.9]} />
            <primitive object={roofMaterial} attach="material" />
          </mesh>
        </group>
      )}

      {/* House 04 Identification Plate */}
      {houseId === 'loc-04' && (
        <mesh position={[0.35, 0.95, 1.03]}>
          <boxGeometry args={[0.18, 0.14, 0.02]} />
          <primitive object={terrainMaterials.tabletScreen} attach="material" />
        </mesh>
      )}
    </group>
  );
};

interface TreeProps {
  position: [number, number, number];
  type?: 'pine' | 'deciduous';
  scale?: number;
}

const Tree: React.FC<TreeProps> = ({ position, type = 'deciduous', scale = 1 }) => {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.12, 0.18, 1.0, 6]} />
        <primitive object={terrainMaterials.treeTrunk} attach="material" />
      </mesh>

      {type === 'pine' ? (
        <group position={[0, 0.9, 0]}>
          <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
            <coneGeometry args={[1.0, 1.1, 7]} />
            <primitive object={terrainMaterials.treeLeavesPine} attach="material" />
          </mesh>
          <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
            <coneGeometry args={[0.8, 1.0, 7]} />
            <primitive object={terrainMaterials.treeLeavesPine} attach="material" />
          </mesh>
          <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
            <coneGeometry args={[0.55, 0.8, 7]} />
            <primitive object={terrainMaterials.treeLeavesPine} attach="material" />
          </mesh>
        </group>
      ) : (
        <group position={[0, 1.3, 0]}>
          <mesh position={[0, 0, 0]} castShadow receiveShadow>
            <sphereGeometry args={[0.85, 8, 7]} />
            <primitive object={terrainMaterials.treeLeavesDeciduous} attach="material" />
          </mesh>
          <mesh position={[0.3, 0.3, 0.2]} castShadow receiveShadow>
            <sphereGeometry args={[0.55, 7, 6]} />
            <primitive object={terrainMaterials.treeLeavesDeciduous} attach="material" />
          </mesh>
          <mesh position={[-0.35, 0.2, -0.2]} castShadow receiveShadow>
            <sphereGeometry args={[0.5, 7, 6]} />
            <primitive object={terrainMaterials.treeLeavesDeciduous} attach="material" />
          </mesh>
        </group>
      )}
    </group>
  );
};

const Lamppost: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  return (
    <group position={position}>
      <mesh position={[0, 0.8, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.06, 1.6, 6]} />
        <primitive object={terrainMaterials.dioramaBase} attach="material" />
      </mesh>
      <mesh position={[0, 1.65, 0]} castShadow>
        <boxGeometry args={[0.22, 0.24, 0.22]} />
        <primitive object={terrainMaterials.windowGlow} attach="material" />
      </mesh>
      <mesh position={[0, 1.8, 0]} castShadow>
        <coneGeometry args={[0.2, 0.1, 4]} />
        <primitive object={terrainMaterials.dioramaBase} attach="material" />
      </mesh>
      <pointLight position={[0, 1.65, 0]} intensity={0.65} distance={4} color={TERRAIN_COLORS.warmWindow} />
    </group>
  );
};

export const DioramaWorld: React.FC = () => {
  const waterMeshRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (waterMeshRef.current) {
      const t = clock.getElapsedTime();
      waterMeshRef.current.position.y = 0.08 + Math.sin(t * 1.5) * 0.015;
    }
  });

  // Trees positioned thoughtfully around borders to keep center interaction clear
  const trees = useMemo(() => [
    // North Ridge Trees
    { pos: [-6.8, 0.1, -4.5], type: 'pine', scale: 1.2 },
    { pos: [-4.2, 0.1, -6.0], type: 'deciduous', scale: 1.1 },
    { pos: [0.2, 0.1, -6.5], type: 'pine', scale: 1.25 },
    { pos: [3.8, 0.2, -5.8], type: 'pine', scale: 1.15 },
    { pos: [7.5, 0.3, -4.5], type: 'deciduous', scale: 1.2 },

    // East Flank Trees
    { pos: [8.5, 0.3, -1.0], type: 'pine', scale: 1.2 },
    { pos: [8.0, 0.2, 2.5], type: 'deciduous', scale: 1.15 },
    { pos: [7.2, 0.1, 5.8], type: 'pine', scale: 1.1 },

    // South Flank Trees
    { pos: [3.5, 0.1, 7.5], type: 'deciduous', scale: 1.05 },
    { pos: [-0.5, 0.1, 7.8], type: 'pine', scale: 1.2 },
    { pos: [-4.5, 0.1, 7.0], type: 'deciduous', scale: 1.1 },

    // West Riverbank Trees
    { pos: [-7.8, 0.1, 2.0], type: 'pine', scale: 1.1 },
    { pos: [-7.2, 0.1, -1.5], type: 'deciduous', scale: 1.0 },

    // Subtle framing trees behind House 04 (North side)
    { pos: [-1.2, 0.1, -3.2], type: 'deciduous', scale: 0.9 },
    { pos: [2.5, 0.1, -3.0], type: 'pine', scale: 1.0 },
  ] as const, []);

  return (
    <group position={[0, 0, 0]}>
      {/* 1. ARCHITECTURAL DIORAMA PEDESTAL (Large 26x26 architectural block) */}
      <mesh position={[0, -0.9, 0]} receiveShadow>
        <boxGeometry args={[26, 1.8, 26]} />
        <primitive object={terrainMaterials.dioramaBase} attach="material" />
      </mesh>
      {/* Brass / Highlight Contour Trim */}
      <mesh position={[0, -0.01, 0]}>
        <boxGeometry args={[26.1, 0.05, 26.1]} />
        <primitive object={terrainMaterials.markerSage} attach="material" />
      </mesh>

      {/* 2. BASE LANDSCAPE (Fern Green) */}
      <mesh position={[0, 0.05, 0]} receiveShadow castShadow>
        <boxGeometry args={[25.8, 0.1, 25.8]} />
        <primitive object={terrainMaterials.groundBase} attach="material" />
      </mesh>

      {/* Terraced Hill Elevations */}
      {/* Northeast Ridge */}
      <mesh position={[7.5, 0.25, -4.5]} receiveShadow castShadow>
        <cylinderGeometry args={[5.0, 5.6, 0.3, 10]} />
        <primitive object={terrainMaterials.groundElevation} attach="material" />
      </mesh>
      {/* Northwest Orchard Ridge */}
      <mesh position={[-6.8, 0.2, -4.8]} receiveShadow castShadow>
        <cylinderGeometry args={[4.0, 4.5, 0.25, 10]} />
        <primitive object={terrainMaterials.groundElevation} attach="material" />
      </mesh>
      {/* South Meadow Tier */}
      <mesh position={[5.5, 0.18, 5.5]} receiveShadow castShadow>
        <cylinderGeometry args={[3.8, 4.2, 0.2, 8]} />
        <primitive object={terrainMaterials.groundElevation} attach="material" />
      </mesh>

      {/* 3. CENTRAL VILLAGE GREEN & COURTYARD (Clear, Open Front Stage) */}
      {/* Paved Open Circle for Resident & Surveyor Interaction */}
      <mesh position={[0.35, 0.102, 1.25]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[2.4, 24]} />
        <primitive object={terrainMaterials.roadPath} attach="material" />
      </mesh>
      <mesh position={[0.35, 0.103, 1.25]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[2.32, 2.44, 24]} />
        <primitive object={terrainMaterials.bridgeStone} attach="material" />
      </mesh>

      {/* 4. WINDING RIVER WATERWAY */}
      <mesh position={[-3.6, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0.18]} receiveShadow>
        <planeGeometry args={[3.4, 26]} />
        <primitive object={terrainMaterials.riverBed} attach="material" />
      </mesh>
      <mesh
        ref={waterMeshRef}
        position={[-3.6, 0.08, 0]}
        rotation={[-Math.PI / 2, 0, 0.18]}
        receiveShadow
      >
        <planeGeometry args={[3.2, 26]} />
        <primitive object={terrainMaterials.riverWater} attach="material" />
      </mesh>

      {/* 5. STONE ARCHED RIVER BRIDGE */}
      <group position={[-3.6, 0.28, -0.4]} rotation={[0, -0.18, 0]}>
        <mesh position={[0, 0.1, 0]} receiveShadow castShadow>
          <boxGeometry args={[4.6, 0.2, 2.0]} />
          <primitive object={terrainMaterials.roadSurface} attach="material" />
        </mesh>
        {[-0.95, 0.95].map((pz, i) => (
          <mesh key={`parapet-${i}`} position={[0, 0.36, pz]} castShadow receiveShadow>
            <boxGeometry args={[4.7, 0.35, 0.18]} />
            <primitive object={terrainMaterials.bridgeStone} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[1.3, 1.3, 1.9, 14, 1, false, 0, Math.PI]} />
          <primitive object={terrainMaterials.bridgeStone} attach="material" />
        </mesh>
      </group>

      {/* 6. COBBLESTONE & SANDSTONE ROAD NETWORK */}
      {/* Road from Bridge Eastward into Central Green Courtyard */}
      <mesh position={[-1.6, 0.105, 0.45]} rotation={[-Math.PI / 2, 0, -0.35]} receiveShadow>
        <planeGeometry args={[1.6, 4.6]} />
        <primitive object={terrainMaterials.roadSurface} attach="material" />
      </mesh>
      {/* North Fork leading toward North Villa */}
      <mesh position={[1.4, 0.105, -3.2]} rotation={[-Math.PI / 2, 0, 0.4]} receiveShadow>
        <planeGeometry args={[1.4, 4.5]} />
        <primitive object={terrainMaterials.roadSurface} attach="material" />
      </mesh>
      {/* South Road leading toward South Sectors */}
      <mesh position={[-1.2, 0.105, 4.2]} rotation={[-Math.PI / 2, 0, -0.15]} receiveShadow>
        <planeGeometry args={[1.5, 6.5]} />
        <primitive object={terrainMaterials.roadSurface} attach="material" />
      </mesh>

      {/* 7. VILLAGE COTTAGES (House 04 in Background Behind Central Courtyard!) */}
      {/* House 04: Resident 004's Home (Centered at North, facing South into open green) */}
      <Cottage
        position={[0.5, 0.1, -1.8]}
        rotationY={0}
        scale={1.15}
        roofType="terracotta"
        hasPorch={true}
        hasChimney={true}
        houseId="loc-04"
      />

      {/* House 01: Northwest River Mill */}
      <Cottage
        position={[-7.2, 0.2, -4.2]}
        rotationY={0.5}
        scale={0.95}
        roofType="slate"
        houseId="loc-01"
      />

      {/* House 02: North Slope Villa */}
      <Cottage
        position={[4.8, 0.3, -4.6]}
        rotationY={-0.3}
        scale={1.05}
        roofType="terracotta"
        houseId="loc-03"
      />

      {/* House 03: East Hilltop Manor */}
      <Cottage
        position={[7.5, 0.5, -0.5]}
        rotationY={-0.8}
        scale={1.1}
        roofType="slate"
        houseId="loc-05"
      />

      {/* House 05: Southwest Valley Farmstead */}
      <Cottage
        position={[-7.0, 0.2, 4.5]}
        rotationY={0.4}
        scale={1.0}
        roofType="terracotta"
        houseId="loc-06"
      />

      {/* House 06: Southeast Meadow Cottage */}
      <Cottage
        position={[5.5, 0.18, 5.2]}
        rotationY={0.7}
        scale={0.95}
        roofType="slate"
        houseId="loc-07"
      />

      {/* 8. SURROUNDING TREES */}
      {trees.map((t, idx) => (
        <Tree key={`tree-${idx}`} position={t.pos as any} type={t.type as any} scale={t.scale} />
      ))}

      {/* 9. VILLAGE LAMPPOSTS (Kept well clear of the central courtyard sightline) */}
      <Lamppost position={[-1.8, 0.1, -0.2]} />
      <Lamppost position={[1.8, 0.1, 1.2]} />
      <Lamppost position={[-3.2, 0.1, 3.5]} />
      <Lamppost position={[-3.8, 0.35, 0.9]} />
    </group>
  );
};
