import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { terrainMaterials, TERRAIN_COLORS } from './materials';

// Helper component for a stylized residential cottage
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
      {/* Stone Foundation */}
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <boxGeometry args={[2.2, 0.24, 2.0]} />
        <primitive object={terrainMaterials.bridgeStone} attach="material" />
      </mesh>

      {/* Main Ground Floor Walls */}
      <mesh position={[0, 0.8, 0]} receiveShadow castShadow>
        <boxGeometry args={[2.0, 1.2, 1.8]} />
        <primitive object={terrainMaterials.houseWallWhite} attach="material" />
      </mesh>

      {/* Timber Corner Beams */}
      {[-0.95, 0.95].map((x, i) =>
        [-0.85, 0.85].map((z, j) => (
          <mesh key={`beam-${i}-${j}`} position={[x, 0.8, z]} castShadow>
            <boxGeometry args={[0.12, 1.24, 0.12]} />
            <primitive object={terrainMaterials.houseWallTimber} attach="material" />
          </mesh>
        ))
      )}

      {/* Pitched Roof */}
      <group position={[0, 1.4, 0]}>
        <mesh rotation={[0, 0, Math.PI / 4]} position={[-0.58, 0.58, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.65, 0.08, 2.1]} />
          <primitive object={roofMaterial} attach="material" />
        </mesh>
        <mesh rotation={[0, 0, -Math.PI / 4]} position={[0.58, 0.58, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.65, 0.08, 2.1]} />
          <primitive object={roofMaterial} attach="material" />
        </mesh>
        {/* Gable Triangles */}
        <mesh position={[0, 0.45, 0.91]} rotation={[0, 0, 0]} castShadow>
          <coneGeometry args={[1.05, 0.9, 4]} />
          <primitive object={terrainMaterials.houseWallWhite} attach="material" />
        </mesh>
        <mesh position={[0, 0.45, -0.91]} rotation={[0, 0, 0]} castShadow>
          <coneGeometry args={[1.05, 0.9, 4]} />
          <primitive object={terrainMaterials.houseWallWhite} attach="material" />
        </mesh>
      </group>

      {/* Chimney */}
      {hasChimney && (
        <group position={[0.65, 1.9, -0.4]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.32, 1.1, 0.32]} />
            <primitive object={terrainMaterials.bridgeStone} attach="material" />
          </mesh>
          <mesh position={[0, 0.58, 0]} castShadow>
            <boxGeometry args={[0.38, 0.08, 0.38]} />
            <primitive object={terrainMaterials.darkTimber} attach="material" />
          </mesh>
        </group>
      )}

      {/* Glowing Warm Windows */}
      <mesh position={[0.45, 0.8, 0.92]}>
        <planeGeometry args={[0.42, 0.5]} />
        <primitive object={terrainMaterials.windowGlow} attach="material" />
      </mesh>
      <mesh position={[-0.45, 0.8, 0.92]}>
        <planeGeometry args={[0.42, 0.5]} />
        <primitive object={terrainMaterials.windowGlow} attach="material" />
      </mesh>
      <mesh position={[0, 0.8, -0.92]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.42, 0.5]} />
        <primitive object={terrainMaterials.windowGlow} attach="material" />
      </mesh>

      {/* Front Door */}
      <mesh position={[0, 0.65, 0.915]}>
        <boxGeometry args={[0.45, 0.9, 0.04]} />
        <primitive object={terrainMaterials.darkTimber} attach="material" />
      </mesh>

      {/* Porch with Pillars & Awning for House 04 */}
      {hasPorch && (
        <group position={[0, 0, 1.2]}>
          {/* Porch Deck */}
          <mesh position={[0, 0.1, 0.15]} receiveShadow castShadow>
            <boxGeometry args={[1.8, 0.18, 0.9]} />
            <primitive object={terrainMaterials.darkTimber} attach="material" />
          </mesh>
          {/* Steps */}
          <mesh position={[0, 0.05, 0.68]} receiveShadow>
            <boxGeometry args={[0.9, 0.1, 0.3]} />
            <primitive object={terrainMaterials.bridgeStone} attach="material" />
          </mesh>
          {/* Porch Posts */}
          {[-0.75, 0.75].map((px, i) => (
            <mesh key={`post-${i}`} position={[px, 0.8, 0.5]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 1.4]} />
              <primitive object={terrainMaterials.houseWallWhite} attach="material" />
            </mesh>
          ))}
          {/* Porch Roof Awning */}
          <mesh position={[0, 1.45, 0.3]} rotation={[0.2, 0, 0]} castShadow>
            <boxGeometry args={[1.9, 0.06, 0.85]} />
            <primitive object={roofMaterial} attach="material" />
          </mesh>
        </group>
      )}

      {/* House 04 Garden Fence & Identification Marker */}
      {houseId === 'loc-04' && (
        <group position={[0, 0, 1.9]}>
          {/* Wooden Picket Fence */}
          {[-1.6, -1.2, -0.8, 0.8, 1.2, 1.6].map((fx, i) => (
            <mesh key={`fence-${i}`} position={[fx, 0.25, 0]} castShadow>
              <boxGeometry args={[0.08, 0.5, 0.03]} />
              <primitive object={terrainMaterials.houseWallTimber} attach="material" />
            </mesh>
          ))}
          <mesh position={[-1.2, 0.3, 0]} castShadow>
            <boxGeometry args={[1.0, 0.04, 0.02]} />
            <primitive object={terrainMaterials.houseWallTimber} attach="material" />
          </mesh>
          <mesh position={[1.2, 0.3, 0]} castShadow>
            <boxGeometry args={[1.0, 0.04, 0.02]} />
            <primitive object={terrainMaterials.houseWallTimber} attach="material" />
          </mesh>
          {/* Brass House Number Plate */}
          <mesh position={[0.3, 0.9, -0.98]}>
            <boxGeometry args={[0.16, 0.12, 0.02]} />
            <primitive object={terrainMaterials.tabletScreen} attach="material" />
          </mesh>
        </group>
      )}
    </group>
  );
};

// Stylized Tree component
interface TreeProps {
  position: [number, number, number];
  type?: 'pine' | 'deciduous';
  scale?: number;
}

const Tree: React.FC<TreeProps> = ({ position, type = 'deciduous', scale = 1 }) => {
  return (
    <group position={position} scale={scale}>
      {/* Tree Trunk */}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.12, 0.18, 1.0, 6]} />
        <primitive object={terrainMaterials.treeTrunk} attach="material" />
      </mesh>

      {/* Foliage */}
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

// Village Lamppost with warm glow
const Lamppost: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  return (
    <group position={position}>
      <mesh position={[0, 0.8, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.06, 1.6, 6]} />
        <primitive object={terrainMaterials.dioramaBase} attach="material" />
      </mesh>
      {/* Lantern Housing */}
      <mesh position={[0, 1.65, 0]} castShadow>
        <boxGeometry args={[0.22, 0.24, 0.22]} />
        <primitive object={terrainMaterials.windowGlow} attach="material" />
      </mesh>
      <mesh position={[0, 1.8, 0]} castShadow>
        <coneGeometry args={[0.2, 0.1, 4]} />
        <primitive object={terrainMaterials.dioramaBase} attach="material" />
      </mesh>
      <pointLight position={[0, 1.65, 0]} intensity={0.6} distance={4} color={TERRAIN_COLORS.warmWindow} />
    </group>
  );
};

// Main Diorama World component
export const DioramaWorld: React.FC = () => {
  const waterMeshRef = useRef<THREE.Mesh>(null);

  // Animated river wave distortion
  useFrame(({ clock }) => {
    if (waterMeshRef.current) {
      const t = clock.getElapsedTime();
      waterMeshRef.current.position.y = 0.08 + Math.sin(t * 1.5) * 0.015;
    }
  });

  // Tree locations across the village
  const trees = useMemo(() => [
    { pos: [-6.8, 0.1, -2.5], type: 'pine', scale: 1.1 },
    { pos: [-7.2, 0.1, -1.0], type: 'deciduous', scale: 0.95 },
    { pos: [-5.0, 0.1, -5.5], type: 'pine', scale: 1.2 },
    { pos: [-3.8, 0.1, -4.8], type: 'deciduous', scale: 1.05 },
    { pos: [0.5, 0.1, -6.5], type: 'pine', scale: 1.15 },
    { pos: [2.2, 0.2, -5.8], type: 'deciduous', scale: 1.0 },
    { pos: [5.2, 0.3, -5.2], type: 'pine', scale: 1.3 },
    { pos: [7.8, 0.4, -4.0], type: 'pine', scale: 1.0 },
    { pos: [7.2, 0.3, -1.5], type: 'deciduous', scale: 1.1 },
    // Near House 04
    { pos: [1.8, 0.1, 1.2], type: 'deciduous', scale: 0.85 },
    { pos: [5.8, 0.1, 1.2], type: 'pine', scale: 1.1 },
    { pos: [6.2, 0.1, 3.2], type: 'deciduous', scale: 1.0 },
    // South side
    { pos: [-7.5, 0.1, 2.5], type: 'pine', scale: 1.0 },
    { pos: [-5.0, 0.1, 5.5], type: 'deciduous', scale: 0.95 },
    { pos: [-3.5, 0.1, 6.8], type: 'pine', scale: 1.2 },
    { pos: [1.5, 0.1, 6.2], type: 'deciduous', scale: 1.05 },
    { pos: [4.2, 0.1, 5.5], type: 'pine', scale: 1.1 },
  ] as const, []);

  return (
    <group position={[0, 0, 0]}>
      {/* 1. ARCHITECTURAL DIORAMA PEDESTAL (Solid floating miniature foundation) */}
      <mesh position={[0, -0.8, 0]} receiveShadow>
        <boxGeometry args={[22, 1.6, 22]} />
        <primitive object={terrainMaterials.dioramaBase} attach="material" />
      </mesh>
      {/* Brass / Sage Trim Rim */}
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[22.1, 0.06, 22.1]} />
        <primitive object={terrainMaterials.markerSage} attach="material" />
      </mesh>

      {/* 2. BASE LANDSCAPE TERRAIN (Fern Green) */}
      <mesh position={[0, 0.05, 0]} receiveShadow castShadow>
        <boxGeometry args={[21.8, 0.1, 21.8]} />
        <primitive object={terrainMaterials.groundBase} attach="material" />
      </mesh>

      {/* Terraced Hill Elevations (Topographic tiers) */}
      {/* Northeast Terrace */}
      <mesh position={[6, 0.25, -4]} receiveShadow castShadow>
        <cylinderGeometry args={[4.2, 4.6, 0.3, 8]} />
        <primitive object={terrainMaterials.groundElevation} attach="material" />
      </mesh>
      {/* Northwest Orchard Terrace */}
      <mesh position={[-6, 0.2, -4]} receiveShadow castShadow>
        <cylinderGeometry args={[3.4, 3.8, 0.2, 8]} />
        <primitive object={terrainMaterials.groundElevation} attach="material" />
      </mesh>

      {/* 3. WINDING RIVER WATERWAY */}
      {/* Curved Riverbed Depression */}
      <mesh position={[-2.4, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0.25]} receiveShadow>
        <planeGeometry args={[3.2, 22]} />
        <primitive object={terrainMaterials.riverBed} attach="material" />
      </mesh>
      {/* Water Surface with Dynamic Shimmer */}
      <mesh
        ref={waterMeshRef}
        position={[-2.4, 0.08, 0]}
        rotation={[-Math.PI / 2, 0, 0.25]}
        receiveShadow
      >
        <planeGeometry args={[3.0, 22]} />
        <primitive object={terrainMaterials.riverWater} attach="material" />
      </mesh>

      {/* 4. STONE ARCHED RIVER BRIDGE */}
      <group position={[-2.4, 0.28, -0.5]} rotation={[0, -0.25, 0]}>
        {/* Bridge Roadway Deck */}
        <mesh position={[0, 0.1, 0]} receiveShadow castShadow>
          <boxGeometry args={[4.4, 0.2, 1.8]} />
          <primitive object={terrainMaterials.roadSurface} attach="material" />
        </mesh>
        {/* Parapet Railings */}
        {[-0.85, 0.85].map((pz, i) => (
          <mesh key={`parapet-${i}`} position={[0, 0.35, pz]} castShadow receiveShadow>
            <boxGeometry args={[4.5, 0.35, 0.16]} />
            <primitive object={terrainMaterials.bridgeStone} attach="material" />
          </mesh>
        ))}
        {/* Stone Arch Underneath */}
        <mesh position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[1.2, 1.2, 1.7, 12, 1, false, 0, Math.PI]} />
          <primitive object={terrainMaterials.bridgeStone} attach="material" />
        </mesh>
      </group>

      {/* 5. COBBLESTONE & SANDSTONE ROADWAYS (Seamless winding paths) */}
      {/* East-West Main Artery (Connects Bridge to House 04 and Town Center) */}
      <mesh position={[0.8, 0.105, 0.8]} rotation={[-Math.PI / 2, 0, -0.4]} receiveShadow>
        <planeGeometry args={[1.6, 6.5]} />
        <primitive object={terrainMaterials.roadSurface} attach="material" />
      </mesh>
      {/* Access Walkway to House 04 Porch */}
      <mesh position={[3.2, 0.106, 2.0]} rotation={[-Math.PI / 2, 0, 0.2]} receiveShadow>
        <planeGeometry args={[1.4, 3.2]} />
        <primitive object={terrainMaterials.roadPath} attach="material" />
      </mesh>
      {/* North Fork to Orchard and Hill Cottage */}
      <mesh position={[0.2, 0.105, -2.4]} rotation={[-Math.PI / 2, 0, 0.3]} receiveShadow>
        <planeGeometry args={[1.4, 5.0]} />
        <primitive object={terrainMaterials.roadSurface} attach="material" />
      </mesh>
      {/* South Road leading to Southern Sector */}
      <mesh position={[-1.2, 0.105, 3.8]} rotation={[-Math.PI / 2, 0, -0.2]} receiveShadow>
        <planeGeometry args={[1.5, 6.0]} />
        <primitive object={terrainMaterials.roadSurface} attach="material" />
      </mesh>

      {/* 6. VILLAGE COTTAGES & RESIDENTIAL BUILDINGS */}
      {/* House 01 (Northwest River Cottage) */}
      <Cottage
        position={[-6.2, 0.2, -3.8]}
        rotationY={0.6}
        scale={0.9}
        roofType="slate"
        houseId="loc-01"
      />

      {/* House 02 (North Slope Villa) */}
      <Cottage
        position={[1.2, 0.3, -4.2]}
        rotationY={-0.3}
        scale={1.05}
        roofType="terracotta"
        houseId="loc-03"
      />

      {/* House 03 (East Hilltop Estate) */}
      <Cottage
        position={[6.8, 0.5, -3.2]}
        rotationY={-0.8}
        scale={1.1}
        roofType="slate"
        houseId="loc-05"
      />

      {/* House 04: THE MAIN SURVEY SITE (Resident 004's Home) */}
      <Cottage
        position={[3.8, 0.1, 2.4]}
        rotationY={-0.5}
        scale={1.15}
        roofType="terracotta"
        hasPorch={true}
        hasChimney={true}
        houseId="loc-04"
      />

      {/* House 05 (Southwest Valley Farmstead) */}
      <Cottage
        position={[-6.5, 0.2, 3.8]}
        rotationY={0.4}
        scale={1.0}
        roofType="terracotta"
        houseId="loc-06"
      />

      {/* House 06 (South Crossing Cottage) */}
      <Cottage
        position={[-1.0, 0.1, 5.8]}
        rotationY={0.8}
        scale={0.95}
        roofType="slate"
        houseId="loc-07"
      />

      {/* 7. VEGETATION: Instanced / Mapped Trees */}
      {trees.map((t, idx) => (
        <Tree key={`tree-${idx}`} position={t.pos as any} type={t.type as any} scale={t.scale} />
      ))}

      {/* 8. VILLAGE LAMPPOSTS (Strategic Warm Lighting) */}
      <Lamppost position={[-0.4, 0.1, 0.2]} />
      <Lamppost position={[2.5, 0.1, 1.4]} />
      <Lamppost position={[-0.2, 0.1, -1.8]} />
      <Lamppost position={[-2.8, 0.35, 0.7]} />
    </group>
  );
};
