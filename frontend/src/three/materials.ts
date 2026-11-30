import * as THREE from 'three';

// TERRAIN Custom Color Palette
export const TERRAIN_COLORS = {
  forestInk: 0x17241F,
  fern: 0x496B4C,
  sage: 0xA8BF79,
  sandstone: 0xE8D7B8,
  terracotta: 0xD78B61,
  riverBlue: 0x78AEB1,
  warmIvory: 0xF3F0E7,
  mutedText: 0xA9B3A7,
  highlight: 0xC7E58A,
  borders: 0x34443A,
  darkTimber: 0x2A1E17,
  warmWindow: 0xFFDE99,
  roofSlate: 0x394A41,
  roofTerracotta: 0xC96D45,
  asphaltRoad: 0x243029,
  cobblestone: 0xC4B89F,
};

// Reusable optimized MeshStandardMaterials
export const terrainMaterials = {
  groundBase: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.fern,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: true,
  }),
  groundElevation: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.sage,
    roughness: 0.9,
    metalness: 0.05,
    flatShading: true,
  }),
  dioramaBase: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.forestInk,
    roughness: 0.6,
    metalness: 0.15,
  }),
  riverBed: new THREE.MeshStandardMaterial({
    color: 0x1A3533,
    roughness: 0.3,
  }),
  riverWater: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.riverBlue,
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.82,
  }),
  roadSurface: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.sandstone,
    roughness: 0.8,
    metalness: 0.05,
  }),
  roadPath: new THREE.MeshStandardMaterial({
    color: 0xD6C7A8,
    roughness: 0.85,
  }),
  houseWallWhite: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.warmIvory,
    roughness: 0.7,
  }),
  houseWallTimber: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.darkTimber,
    roughness: 0.8,
  }),
  darkTimber: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.darkTimber,
    roughness: 0.8,
  }),
  roofTerracotta: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.roofTerracotta,
    roughness: 0.65,
    metalness: 0.05,
  }),
  roofSlate: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.roofSlate,
    roughness: 0.6,
    metalness: 0.1,
  }),
  windowGlow: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.warmWindow,
    emissive: 0xFFAA44,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  }),
  treeTrunk: new THREE.MeshStandardMaterial({
    color: 0x3D291F,
    roughness: 0.9,
  }),
  treeLeavesPine: new THREE.MeshStandardMaterial({
    color: 0x2F4A37,
    roughness: 0.75,
    flatShading: true,
  }),
  treeLeavesDeciduous: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.sage,
    roughness: 0.8,
    flatShading: true,
  }),
  bridgeStone: new THREE.MeshStandardMaterial({
    color: 0x828E82,
    roughness: 0.75,
    metalness: 0.1,
  }),
  surveyorVest: new THREE.MeshStandardMaterial({
    color: 0xE87A38, // High-visibility safety terracotta/orange
    roughness: 0.5,
  }),
  surveyorJacket: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.forestInk,
    roughness: 0.6,
  }),
  skinTone: new THREE.MeshStandardMaterial({
    color: 0xE4B592,
    roughness: 0.65,
  }),
  tabletScreen: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.highlight,
    emissive: TERRAIN_COLORS.highlight,
    emissiveIntensity: 1.2,
    roughness: 0.1,
  }),
  markerGreen: new THREE.MeshStandardMaterial({
    color: 0x4EBA6F,
    emissive: 0x4EBA6F,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  }),
  markerAmber: new THREE.MeshStandardMaterial({
    color: 0xF59E0B,
    emissive: 0xF59E0B,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  }),
  markerSage: new THREE.MeshStandardMaterial({
    color: TERRAIN_COLORS.sage,
    emissive: TERRAIN_COLORS.sage,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  }),
};
