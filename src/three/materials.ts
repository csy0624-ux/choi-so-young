import * as THREE from 'three';
import { PAINT_FINISHES, PaintFinishId } from '../types/taxi';

export interface TaxiMaterialLibrary {
  bodyPaint: THREE.MeshPhysicalMaterial;
  lowerCladding: THREE.MeshStandardMaterial;
  glossBlackTrim: THREE.MeshPhysicalMaterial;
  chromeTrim: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  alloyRim: THREE.MeshPhysicalMaterial;
  brakeDisc: THREE.MeshStandardMaterial;
  brakeCaliper: THREE.MeshStandardMaterial;
  headlightLed: THREE.MeshStandardMaterial;
  taillightLed: THREE.MeshStandardMaterial;
  turnSignalLed: THREE.MeshStandardMaterial;
  roofBeaconLed: THREE.MeshStandardMaterial;
  interiorLeather: THREE.MeshStandardMaterial;
  interiorDash: THREE.MeshStandardMaterial;
  batteryPack: THREE.MeshStandardMaterial;
  chassisFrame: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createTaxiMaterials(
  paintId: PaintFinishId,
  isSoftwareGl: boolean
): TaxiMaterialLibrary {
  const paintSpec = PAINT_FINISHES[paintId];

  const bodyPaint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintSpec.hex),
    metalness: paintSpec.metalness,
    roughness: paintSpec.roughness,
    clearcoat: paintSpec.clearcoat,
    clearcoatRoughness: 0.045,
    reflectivity: 0.98,
    envMapIntensity: 1.45,
  });

  // High roughness delta >= 0.25 compared to glossy clearcoat body
  const lowerCladding = new THREE.MeshStandardMaterial({
    color: 0x15171e,
    roughness: 0.74,
    metalness: 0.1,
  });

  // Piano-black automotive trim for grilles, B-pillars, window surrounds, & wheel pockets
  const glossBlackTrim = new THREE.MeshPhysicalMaterial({
    color: 0x090b10,
    roughness: 0.14,
    metalness: 0.34,
    clearcoat: 0.92,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });

  const chromeTrim = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.97,
    roughness: 0.08,
    envMapIntensity: 1.5,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0a111e,
    metalness: 0.08,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    ior: 1.52,
    envMapIntensity: 1.65,
    transmission: isSoftwareGl ? 0 : 0.42,
    thickness: 0.18,
    transparent: true,
    opacity: isSoftwareGl ? 0.72 : 0.92,
    depthWrite: false,
  });

  const tireRubber = new THREE.MeshStandardMaterial({
    color: 0x14161b,
    roughness: 0.88,
    metalness: 0.04,
  });

  const alloyRim = new THREE.MeshPhysicalMaterial({
    color: 0xe6ecf4,
    metalness: 0.95,
    roughness: 0.12,
    anisotropy: 0.75,
    clearcoat: 0.85,
    envMapIntensity: 1.4,
  });

  const brakeDisc = new THREE.MeshStandardMaterial({
    color: 0x9aa6b8,
    metalness: 0.9,
    roughness: 0.32,
  });

  const brakeCaliper = new THREE.MeshStandardMaterial({
    color: 0xfee500,
    metalness: 0.32,
    roughness: 0.32,
  });

  const headlightLed = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.35,
    roughness: 0.08,
    metalness: 0.1,
  });

  const taillightLed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 2.0,
    roughness: 0.12,
    metalness: 0.1,
  });

  const turnSignalLed = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });

  const roofBeaconLed = new THREE.MeshStandardMaterial({
    color: 0xfee500,
    emissive: 0xfee500,
    emissiveIntensity: 1.25,
    roughness: 0.22,
    metalness: 0.15,
  });

  const interiorLeather = new THREE.MeshStandardMaterial({
    color: 0x1e222d,
    roughness: 0.78,
    metalness: 0.05,
  });

  const interiorDash = new THREE.MeshStandardMaterial({
    color: 0x12151c,
    roughness: 0.65,
    metalness: 0.14,
  });

  const batteryPack = new THREE.MeshStandardMaterial({
    color: 0x2e3b4e,
    metalness: 0.65,
    roughness: 0.38,
  });

  const chassisFrame = new THREE.MeshStandardMaterial({
    color: 0x1a1e26,
    metalness: 0.78,
    roughness: 0.4,
  });

  const allMaterials: THREE.Material[] = [
    bodyPaint,
    lowerCladding,
    glossBlackTrim,
    chromeTrim,
    glass,
    tireRubber,
    alloyRim,
    brakeDisc,
    brakeCaliper,
    headlightLed,
    taillightLed,
    turnSignalLed,
    roofBeaconLed,
    interiorLeather,
    interiorDash,
    batteryPack,
    chassisFrame,
  ];

  return {
    bodyPaint,
    lowerCladding,
    glossBlackTrim,
    chromeTrim,
    glass,
    tireRubber,
    alloyRim,
    brakeDisc,
    brakeCaliper,
    headlightLed,
    taillightLed,
    turnSignalLed,
    roofBeaconLed,
    interiorLeather,
    interiorDash,
    batteryPack,
    chassisFrame,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
