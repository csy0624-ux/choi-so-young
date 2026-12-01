import * as THREE from 'three';
import { TaxiMaterialLibrary } from './materials';
import {
  createDashboardNavTexture,
  createHeadlightInternalTexture,
  createHoneycombGrilleTexture,
  createLicensePlateTexture,
  createRadialShadowTexture,
  createRoofSideLogoTexture,
  createRoofSignTexture,
  createSideLiveryTexture,
  createTireTreadBumpTexture,
} from './textures';
import {
  DispatchStatus,
  HotspotPartId,
  PAINT_FINISHES,
  PaintFinishId,
  TaxiModelType,
} from '../types/taxi';

export interface BuiltTaxiRig {
  root: THREE.Group;
  wheelSpinGroups: THREE.Group[];
  frontSteerGroups: THREE.Group[];
  roofBeaconMat: THREE.MeshStandardMaterial;
  windshieldLedMat: THREE.MeshStandardMaterial;
  leftLiveryMat: THREE.MeshPhysicalMaterial;
  rightLiveryMat: THREE.MeshPhysicalMaterial;
  explodableParts: Array<{
    group: THREE.Object3D;
    basePos: THREE.Vector3;
    explodeOffset: THREE.Vector3;
  }>;
  hitboxMeshes: THREE.Mesh[];
  updateLedStatus: (status: DispatchStatus, maxAnisotropy: number) => void;
  updateLiveryPaint: (
    variant: TaxiModelType,
    paintId: PaintFinishId,
    maxAnisotropy: number
  ) => void;
  dispose: () => void;
}

interface VehicleProportions {
  halfLen: number;
  halfWidth: number;
  cabinHalfWidth: number;
  sillY: number;
  axleY: number;
  wheelRadius: number;
  wheelWidth: number;
  archRadius: number;
  frontAxleZ: number;
  rearAxleZ: number;
  hoodFrontY: number;
  hoodRearY: number;
  hoodEndZ: number;
  roofFrontZ: number;
  roofRearZ: number;
  roofHeight: number;
  trunkEndZ: number;
  trunkY: number;
  rearY: number;
  spokePairs: number;
  hasRoofCap: boolean;
}

function getProportions(variant: TaxiModelType): VehicleProportions {
  if (variant === 'venti') {
    return {
      halfLen: 2.52,
      halfWidth: 0.97,
      cabinHalfWidth: 0.84,
      sillY: 0.21,
      axleY: 0.36,
      wheelRadius: 0.36,
      wheelWidth: 0.25,
      archRadius: 0.415,
      frontAxleZ: 1.54,
      rearAxleZ: -1.52,
      hoodFrontY: 0.9,
      hoodRearY: 1.14,
      hoodEndZ: 1.44,
      roofFrontZ: 0.68,
      roofRearZ: -2.18,
      roofHeight: 1.85,
      trunkEndZ: -2.44,
      trunkY: 1.2,
      rearY: 0.3,
      spokePairs: 5,
      hasRoofCap: true,
    };
  }
  if (variant === 'black') {
    return {
      halfLen: 2.58,
      halfWidth: 0.96,
      cabinHalfWidth: 0.76,
      sillY: 0.16,
      axleY: 0.35,
      wheelRadius: 0.35,
      wheelWidth: 0.26,
      archRadius: 0.402,
      frontAxleZ: 1.56,
      rearAxleZ: -1.56,
      hoodFrontY: 0.72,
      hoodRearY: 0.98,
      hoodEndZ: 0.86,
      roofFrontZ: 0.06,
      roofRearZ: -1.18,
      roofHeight: 1.44,
      trunkEndZ: -2.18,
      trunkY: 1.04,
      rearY: 0.26,
      spokePairs: 7,
      hasRoofCap: true,
    };
  }
  // Standard Kakao T Sedan (K5 / Sonata fastback proportions)
  return {
    halfLen: 2.44,
    halfWidth: 0.93,
    cabinHalfWidth: 0.74,
    sillY: 0.16,
    axleY: 0.34,
    wheelRadius: 0.34,
    wheelWidth: 0.24,
    archRadius: 0.388,
    frontAxleZ: 1.44,
    rearAxleZ: -1.4,
    hoodFrontY: 0.69,
    hoodRearY: 0.96,
    hoodEndZ: 0.84,
    roofFrontZ: 0.04,
    roofRearZ: -1.06,
    roofHeight: 1.42,
    trunkEndZ: -2.04,
    trunkY: 1.01,
    rearY: 0.25,
    spokePairs: 5,
    hasRoofCap: true,
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes longitudinal profile curves at any Z station along the car.
 */
function sampleStation(z: number, p: VehicleProportions) {
  const {
    halfLen,
    halfWidth,
    sillY,
    axleY,
    archRadius,
    frontAxleZ,
    rearAxleZ,
    hoodFrontY,
    hoodRearY,
    hoodEndZ,
    trunkEndZ,
    trunkY,
    rearY,
  } = p;

  // 1. Bottom sill + circular wheel-arch cutouts
  let bottomY = sillY;
  if (z > halfLen - 0.36) {
    const t = smoothstep(halfLen - 0.36, halfLen, z);
    bottomY = sillY + t * 0.1;
  } else if (z < -halfLen + 0.38) {
    const t = smoothstep(-halfLen + 0.38, -halfLen, z);
    bottomY = sillY + t * (rearY - sillY + 0.08);
  }
  const dFront = Math.abs(z - frontAxleZ);
  if (dFront < archRadius) {
    const archH = axleY + Math.sqrt(Math.max(0, archRadius * archRadius - dFront * dFront));
    bottomY = Math.max(bottomY, archH);
  }
  const dRear = Math.abs(z - rearAxleZ);
  if (dRear < archRadius) {
    const archH = axleY + Math.sqrt(Math.max(0, archRadius * archRadius - dRear * dRear));
    bottomY = Math.max(bottomY, archH);
  }

  // 2. Beltline / Shoulder height along Z
  let beltY = hoodRearY + 0.03;
  if (z > hoodEndZ) {
    const t = (z - hoodEndZ) / (halfLen - hoodEndZ);
    beltY = THREE.MathUtils.lerp(hoodRearY, hoodFrontY, Math.pow(t, 1.15));
  } else if (z < trunkEndZ) {
    const t = (trunkEndZ - z) / (trunkEndZ - -halfLen);
    beltY = THREE.MathUtils.lerp(trunkY, trunkY - 0.09, t);
  } else {
    // Gentle upward beltline sweep toward rear fender
    const t = (hoodEndZ - z) / (hoodEndZ - trunkEndZ);
    beltY = THREE.MathUtils.lerp(hoodRearY, trunkY, t);
  }

  // 3. Planform width taper (nose & tail round inward realistically)
  let planFactor = 1.0;
  if (z > frontAxleZ + 0.15) {
    const t = (z - (frontAxleZ + 0.15)) / (halfLen - (frontAxleZ + 0.15));
    planFactor = 1.0 - 0.18 * Math.pow(t, 1.85);
  } else if (z < rearAxleZ - 0.18) {
    const t = ((rearAxleZ - 0.18) - z) / ((rearAxleZ - 0.18) - -halfLen);
    planFactor = 1.0 - 0.15 * Math.pow(t, 1.75);
  }

  // Subtle muscular wheel-arch fender flares
  const frontFlare = Math.exp(-Math.pow((z - frontAxleZ) / 0.38, 2)) * 0.032;
  const rearFlare = Math.exp(-Math.pow((z - rearAxleZ) / 0.38, 2)) * 0.036;
  const maxW = halfWidth * planFactor + frontFlare + rearFlare;

  return { bottomY, beltY, maxW };
}

/**
 * Shared 9-point sculpted automotive tumblehome & character-line profile
 * shared across flanks, front fascia, and rear fascia for zero corner seams.
 */
const FLANK_ROWS: Array<{ yT: number; wScale: number }> = [
  { yT: 0.0, wScale: 0.875 }, // aerodynamic lower rocker undercut
  { yT: 0.1, wScale: 0.945 }, // rocker flare
  { yT: 0.24, wScale: 0.978 }, // lower door light-catcher crease
  { yT: 0.44, wScale: 1.0 }, // muscular mid-door barrel
  { yT: 0.64, wScale: 0.992 }, // upper door plane
  { yT: 0.78, wScale: 0.978 }, // sharp upper shoulder character crease
  { yT: 0.88, wScale: 0.952 }, // upper fender haunch
  { yT: 0.95, wScale: 0.922 }, // tumblehome shoulder bevel
  { yT: 1.0, wScale: 0.898 }, // flush window beltline sill
];

function sampleFlankWidthFactor(tY: number): number {
  const t = Math.max(0, Math.min(1, tY));
  for (let i = 0; i < FLANK_ROWS.length - 1; i++) {
    const a = FLANK_ROWS[i];
    const b = FLANK_ROWS[i + 1];
    if (t <= b.yT) {
      const local = (t - a.yT) / Math.max(1e-5, b.yT - a.yT);
      return THREE.MathUtils.lerp(a.wScale, b.wScale, local);
    }
  }
  return FLANK_ROWS[FLANK_ROWS.length - 1].wScale;
}

/**
 * Generates sculpted left (+X) or right (-X) automotive flank with 9-row door creases & high-res wheel-arch curves.
 */
function buildFlankGeometry(
  p: VehicleProportions,
  side: 'left' | 'right'
): THREE.BufferGeometry {
  const sign = side === 'left' ? 1 : -1;
  const stations: number[] = [];
  const numZ = 128;
  for (let i = 0; i <= numZ; i++) {
    stations.push(-p.halfLen + (i / numZ) * (p.halfLen * 2));
  }

  const numRows = FLANK_ROWS.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const z = stations[i];
    const { bottomY, beltY, maxW } = sampleStation(z, p);
    const u = (z + p.halfLen) / (2 * p.halfLen);

    for (let j = 0; j < numRows; j++) {
      const rf = FLANK_ROWS[j];
      const y = THREE.MathUtils.lerp(bottomY, beltY, rf.yT);
      const x = sign * maxW * rf.wScale;
      const v = (y - p.sillY) / (p.roofHeight - p.sillY + 0.05);

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < numRows - 1; j++) {
      const a = i * numRows + j;
      const b = (i + 1) * numRows + j;
      const c = (i + 1) * numRows + (j + 1);
      const d = i * numRows + (j + 1);

      if (side === 'left') {
        indices.push(a, d, c, a, c, b);
      } else {
        indices.push(a, c, d, a, b, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Shared exact curved front bumper surface sampler.
 * Corner bulge & hood drop taper strictly to 0 at xNorm = ±1 so fenders meet the nose seamlessly.
 */
function sampleFrontSurface(
  p: VehicleProportions,
  xNorm: number,
  tY: number
): { x: number; y: number; z: number } {
  const frontZ = p.halfLen;
  const { beltY: fTopY, bottomY: fBotY, maxW: fW } = sampleStation(frontZ, p);
  const wScale = sampleFlankWidthFactor(tY);
  const ax = Math.min(1, Math.abs(xNorm));
  const edgeFade = 1 - Math.pow(ax, 2.6);

  const topAtX = fTopY - 0.05 * (1 - ax * ax);
  const y = THREE.MathUtils.lerp(fBotY, topAtX, tY);

  const verticalBulge =
    Math.sin(Math.pow(Math.max(0, Math.min(1, tY)), 0.75) * Math.PI) *
    0.085 *
    edgeFade;
  const planBulge = (1 - ax * ax) * 0.115;
  const z = frontZ + verticalBulge + planBulge;
  const x = xNorm * fW * wScale;
  return { x, y, z };
}

/**
 * Shared exact curved rear bumper/trunk surface sampler.
 * Matches buildFlankGeometry's wScale and tapers corner bulge to 0 at xNorm = ±1 (zero rear corner gap).
 */
function sampleRearSurface(
  p: VehicleProportions,
  xNorm: number,
  tY: number
): { x: number; y: number; z: number } {
  const rearZ = -p.halfLen;
  const { beltY: rTopY, bottomY: rBotY, maxW: rW } = sampleStation(rearZ, p);
  const wScale = sampleFlankWidthFactor(tY);
  const ax = Math.min(1, Math.abs(xNorm));
  const edgeFade = 1 - Math.pow(ax, 2.6);

  const topAtX = rTopY - 0.042 * (1 - ax * ax);
  const y = THREE.MathUtils.lerp(rBotY, topAtX, tY);

  const verticalBulge =
    Math.sin(Math.pow(Math.max(0, Math.min(1, tY)), 0.78) * Math.PI) *
    0.072 *
    edgeFade;
  const planBulge = (1 - ax * ax) * 0.09;
  const z = rearZ - verticalBulge - planBulge;
  const x = xNorm * rW * wScale;
  return { x, y, z };
}

/**
 * Builds a curved conformal 3D panel projected onto either sampleFrontSurface or sampleRearSurface.
 */
function buildConformalSurfacePanel(
  sampler: (xNorm: number, tY: number) => { x: number; y: number; z: number },
  zDir: 1 | -1,
  mapCoords: (u: number, v: number) => { xNorm: number; tY: number },
  zOffsetFront: number,
  zOffsetBack = 0.0,
  stepsU = 14,
  stepsV = 8
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= stepsV; iv++) {
    const v = iv / stepsV;
    for (let iu = 0; iu <= stepsU; iu++) {
      const u = iu / stepsU;
      const { xNorm, tY } = mapCoords(u, v);
      const pt = sampler(xNorm, tY);
      const outX = Math.sign(xNorm) * Math.pow(Math.abs(xNorm), 2) * zOffsetFront * 0.35;
      positions.push(pt.x + outX, pt.y, pt.z + zDir * zOffsetFront);
      uvs.push(u, v);
    }
  }

  const rowLen = stepsU + 1;
  for (let iv = 0; iv < stepsV; iv++) {
    for (let iu = 0; iu < stepsU; iu++) {
      const a = iv * rowLen + iu;
      const b = iv * rowLen + (iu + 1);
      const c = (iv + 1) * rowLen + (iu + 1);
      const d = (iv + 1) * rowLen + iu;
      if (zDir === 1) {
        indices.push(a, b, c, a, c, d);
      } else {
        indices.push(a, d, c, a, c, b);
      }
    }
  }

  const backStart = positions.length / 3;
  for (let iv = 0; iv <= stepsV; iv++) {
    const v = iv / stepsV;
    for (let iu = 0; iu <= stepsU; iu++) {
      const u = iu / stepsU;
      const { xNorm, tY } = mapCoords(u, v);
      const pt = sampler(xNorm, tY);
      const outX = Math.sign(xNorm) * Math.pow(Math.abs(xNorm), 2) * zOffsetBack * 0.35;
      positions.push(pt.x + outX, pt.y, pt.z + zDir * zOffsetBack);
      uvs.push(u, v);
    }
  }

  for (let iu = 0; iu < stepsU; iu++) {
    const fA = iu;
    const fB = iu + 1;
    const bA = backStart + iu;
    const bB = backStart + iu + 1;
    if (zDir === 1) {
      indices.push(bA, bB, fB, bA, fB, fA);
    } else {
      indices.push(bA, fB, bB, bA, fA, fB);
    }

    const topOff = stepsV * rowLen;
    const tfA = topOff + iu;
    const tfB = topOff + iu + 1;
    const tbA = backStart + topOff + iu;
    const tbB = backStart + topOff + iu + 1;
    if (zDir === 1) {
      indices.push(tfA, tfB, tbB, tfA, tbB, tbA);
    } else {
      indices.push(tfA, tbB, tfB, tfA, tbA, tbB);
    }
  }
  for (let iv = 0; iv < stepsV; iv++) {
    const fA = iv * rowLen;
    const fB = (iv + 1) * rowLen;
    const bA = backStart + fA;
    const bB = backStart + fB;
    if (zDir === 1) {
      indices.push(bA, fA, fB, bA, fB, bB);
    } else {
      indices.push(bA, fB, fA, bA, bB, fB);
    }

    const rfA = iv * rowLen + stepsU;
    const rfB = (iv + 1) * rowLen + stepsU;
    const rbA = backStart + rfA;
    const rbB = backStart + rfB;
    if (zDir === 1) {
      indices.push(rfA, rbA, rbB, rfA, rbB, rfB);
    } else {
      indices.push(rfA, rbB, rbA, rfA, rfB, rbB);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildConformalFrontPanel(
  p: VehicleProportions,
  mapCoords: (u: number, v: number) => { xNorm: number; tY: number },
  zOffsetFront: number,
  zOffsetBack = 0.0,
  stepsU = 14,
  stepsV = 8
): THREE.BufferGeometry {
  return buildConformalSurfacePanel(
    (xNorm, tY) => sampleFrontSurface(p, xNorm, tY),
    1,
    mapCoords,
    zOffsetFront,
    zOffsetBack,
    stepsU,
    stepsV
  );
}

function buildConformalRearPanel(
  p: VehicleProportions,
  mapCoords: (u: number, v: number) => { xNorm: number; tY: number },
  zOffsetFront: number,
  zOffsetBack = 0.0,
  stepsU = 14,
  stepsV = 8
): THREE.BufferGeometry {
  return buildConformalSurfacePanel(
    (xNorm, tY) => sampleRearSurface(p, xNorm, tY),
    -1,
    mapCoords,
    zOffsetFront,
    zOffsetBack,
    stepsU,
    stepsV
  );
}

/**
 * Builds sculpted hood, front bumper cap, rear decklid, and rear bumper cap
 * connecting the left and right flanks seamlessly across X.
 */
function buildTopAndEndCapsGeometry(p: VehicleProportions): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const numX = 19; // smooth curvature across width

  const addLoftedSurface = (
    tArray: number[],
    getPoint: (t: number, xNorm: number) => [number, number, number]
  ) => {
    const baseVertex = positions.length / 3;
    for (let i = 0; i < tArray.length; i++) {
      const t = tArray[i];
      for (let j = 0; j < numX; j++) {
        const xNorm = -1 + (j / (numX - 1)) * 2;
        const [x, y, pz] = getPoint(t, xNorm);
        positions.push(x, y, pz);
        uvs.push((xNorm + 1) * 0.5, i / (tArray.length - 1));
      }
    }
    for (let i = 0; i < tArray.length - 1; i++) {
      for (let j = 0; j < numX - 1; j++) {
        const a = baseVertex + i * numX + j;
        const b = baseVertex + i * numX + (j + 1);
        const c = baseVertex + (i + 1) * numX + (j + 1);
        const d = baseVertex + (i + 1) * numX + j;
        indices.push(a, d, c, a, c, b);
      }
    }
  };

  // 1. Sculpted Hood blending seamlessly into front nose & fenders
  const hoodT: number[] = [];
  for (let i = 0; i <= 22; i++) {
    hoodT.push(i / 22);
  }
  addLoftedSurface(hoodT, (tHood, xNorm) => {
    const zBase = THREE.MathUtils.lerp(p.hoodEndZ - 0.05, p.halfLen, tHood);
    const { beltY, maxW } = sampleStation(zBase, p);
    const crownFade = 1 - smoothstep(0.68, 1.0, tHood);
    const crown = (1 - xNorm * xNorm) * 0.048 * crownFade;
    const crease =
      Math.exp(-Math.pow((Math.abs(xNorm) - 0.52) / 0.14, 2)) * 0.014 * crownFade;
    const x = xNorm * maxW * 0.915;
    const centerCurve = 1 - xNorm * xNorm;
    const noseDrop = smoothstep(0.68, 1.0, tHood) * 0.05 * centerCurve;
    const noseExtend = smoothstep(0.58, 1.0, tHood) * centerCurve * 0.115;
    return [x, beltY + crown + crease - noseDrop, zBase + noseExtend];
  });

  // 2. Sculpted Rear Decklid blending seamlessly into rear bumper & fenders
  const deckT: number[] = [];
  for (let i = 0; i <= 14; i++) {
    deckT.push(i / 14);
  }
  addLoftedSurface(deckT, (tDeck, xNorm) => {
    const zBase = THREE.MathUtils.lerp(-p.halfLen, p.trunkEndZ + 0.34, tDeck);
    const { beltY, maxW } = sampleStation(zBase, p);
    const crownFade = smoothstep(0.0, 0.32, tDeck);
    const crown = (1 - xNorm * xNorm) * 0.036 * crownFade;
    const centerCurve = 1 - xNorm * xNorm;
    const tailDrop = (1 - smoothstep(0.0, 0.32, tDeck)) * 0.042 * centerCurve;
    const tailExtend = (1 - smoothstep(0.0, 0.42, tDeck)) * centerCurve * 0.09;
    return [xNorm * maxW * 0.915, beltY + crown - tailDrop, zBase - tailExtend];
  });

  // 3. Sculpted Front Fascia Face using exact sampleFrontSurface (zero corner seam)
  const frontSteps = 12;
  const fBase = positions.length / 3;
  for (let row = 0; row < frontSteps; row++) {
    const tY = row / (frontSteps - 1);
    for (let j = 0; j < numX; j++) {
      const xNorm = -1 + (j / (numX - 1)) * 2;
      const pt = sampleFrontSurface(p, xNorm, tY);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push((xNorm + 1) * 0.5, tY);
    }
  }
  for (let row = 0; row < frontSteps - 1; row++) {
    for (let j = 0; j < numX - 1; j++) {
      const a = fBase + row * numX + j;
      const b = fBase + row * numX + (j + 1);
      const c = fBase + (row + 1) * numX + (j + 1);
      const d = fBase + (row + 1) * numX + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  // 4. Sculpted Rear Fascia Face using exact sampleRearSurface (zero corner seam)
  const rearSteps = 10;
  const rBase = positions.length / 3;
  for (let row = 0; row < rearSteps; row++) {
    const tY = row / (rearSteps - 1);
    for (let j = 0; j < numX; j++) {
      const xNorm = -1 + (j / (numX - 1)) * 2;
      const pt = sampleRearSurface(p, xNorm, tY);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push((xNorm + 1) * 0.5, tY);
    }
  }
  for (let row = 0; row < rearSteps - 1; row++) {
    for (let j = 0; j < numX - 1; j++) {
      const a = rBase + row * numX + j;
      const b = rBase + row * numX + (j + 1);
      const c = rBase + (row + 1) * numX + (j + 1);
      const d = rBase + (row + 1) * numX + j;
      indices.push(a, d, c, a, c, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted greenhouse glass shell with smooth rounded cant-rail fillets
 * tucked cleanly underneath the solid painted roof cap.
 */
function buildSculptedGlassShell(p: VehicleProportions): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const stations = [
    p.trunkEndZ + 0.1,
    THREE.MathUtils.lerp(p.trunkEndZ + 0.1, p.roofRearZ, 0.52),
    p.roofRearZ,
    THREE.MathUtils.lerp(p.roofRearZ, p.roofFrontZ, 0.33),
    THREE.MathUtils.lerp(p.roofRearZ, p.roofFrontZ, 0.67),
    p.roofFrontZ,
    THREE.MathUtils.lerp(p.roofFrontZ, p.hoodEndZ + 0.06, 0.48),
    p.hoodEndZ + 0.06,
  ];
  const heights = [
    p.trunkY - 0.01,
    THREE.MathUtils.lerp(p.trunkY - 0.01, p.roofHeight - 0.032, 0.62),
    p.roofHeight - 0.032,
    p.roofHeight - 0.018,
    p.roofHeight - 0.018,
    p.roofHeight - 0.032,
    THREE.MathUtils.lerp(p.roofHeight - 0.032, p.hoodRearY - 0.015, 0.45),
    p.hoodRearY - 0.015,
  ];

  const ringPts = 13;
  for (let i = 0; i < stations.length; i++) {
    const z = stations[i];
    const topY = heights[i];
    const { beltY, maxW } = sampleStation(z, p);
    const botW = maxW * 0.875;
    const topW = p.cabinHalfWidth * 0.91;

    for (let j = 0; j < ringPts; j++) {
      const t = j / (ringPts - 1); // 0 = -X belt, 0.5 = roof center, 1 = +X belt
      let x = 0;
      let y = beltY;
      if (t <= 0.25) {
        const s = t / 0.25;
        const fillet = Math.sin(s * Math.PI * 0.5);
        x = THREE.MathUtils.lerp(-botW, -topW, Math.pow(s, 0.92));
        y = THREE.MathUtils.lerp(beltY - 0.02, topY, fillet);
      } else if (t <= 0.75) {
        const s = (t - 0.25) / 0.5;
        x = THREE.MathUtils.lerp(-topW, topW, s);
        const arch = Math.sin(s * Math.PI) * 0.016;
        y = topY + arch;
      } else {
        const s = (t - 0.75) / 0.25;
        const fillet = Math.sin((1 - s) * Math.PI * 0.5);
        x = THREE.MathUtils.lerp(topW, botW, Math.pow(s, 1.08));
        y = THREE.MathUtils.lerp(beltY - 0.02, topY, fillet);
      }
      positions.push(x, y, z);
      uvs.push(t, i / (stations.length - 1));
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < ringPts - 1; j++) {
      const a = i * ringPts + j;
      const b = i * ringPts + (j + 1);
      const c = (i + 1) * ringPts + (j + 1);
      const d = (i + 1) * ringPts + j;
      indices.push(a, d, c, a, c, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted curved C-pillar & rear roof shoulder panels (6x6 loft)
 * with matching livery UVs so diagonal Kakao T stripes sweep cleanly onto the C-pillar.
 */
function buildPaintedCPillarFlank(
  p: VehicleProportions,
  side: 'left' | 'right'
): THREE.BufferGeometry {
  const sign = side === 'left' ? 1 : -1;
  const zRearBot = p.trunkEndZ + 0.04;
  const zRearTop = p.roofRearZ - 0.06;
  const zFrontTop = p.roofRearZ + 0.34;
  const zFrontBot = p.trunkEndZ + 0.58;

  const stepsU = 6;
  const stepsV = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= stepsV; iv++) {
    const tv = iv / stepsV; // 0 = beltline bottom, 1 = roof cant top
    const zStart = THREE.MathUtils.lerp(zRearBot, zRearTop, tv);
    const zEnd = THREE.MathUtils.lerp(zFrontBot, zFrontTop, tv);
    for (let iu = 0; iu <= stepsU; iu++) {
      const tu = iu / stepsU;
      const z = THREE.MathUtils.lerp(zStart, zEnd, tu);
      const { beltY, maxW } = sampleStation(z, p);
      const botX = sign * maxW * 0.908;
      const topX = sign * p.cabinHalfWidth * 0.955;
      const x = THREE.MathUtils.lerp(botX, topX, tv) + sign * Math.sin(tv * Math.PI) * 0.012;
      const y = THREE.MathUtils.lerp(beltY - 0.012, p.roofHeight - 0.004, Math.sin(tv * Math.PI * 0.5));
      positions.push(x, y, z);
      uvs.push(
        (z + p.halfLen) / (2 * p.halfLen),
        (y - p.sillY) / (p.roofHeight - p.sillY + 0.05)
      );
    }
  }

  const rowLen = stepsU + 1;
  for (let iv = 0; iv < stepsV; iv++) {
    for (let iu = 0; iu < stepsU; iu++) {
      const a = iv * rowLen + iu;
      const b = iv * rowLen + (iu + 1);
      const c = (iv + 1) * rowLen + (iu + 1);
      const d = (iv + 1) * rowLen + iu;
      if (side === 'left') {
        indices.push(a, d, c, a, c, b);
      } else {
        indices.push(a, c, d, a, b, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds solid, watertight painted roof cap panel (with down-turned flange edges)
 * clearly above the greenhouse glass so the roof is completely closed from every angle.
 */
function buildRoofPanelGeometry(p: VehicleProportions): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const zSteps = 12;
  const xSteps = 11;

  for (let i = 0; i < zSteps; i++) {
    const tZ = i / (zSteps - 1);
    const z = THREE.MathUtils.lerp(p.roofRearZ - 0.05, p.roofFrontZ + 0.05, tZ);
    const w = p.cabinHalfWidth * 0.96 * (1 - Math.pow((tZ - 0.5) * 2, 6) * 0.02);
    for (let j = 0; j < xSteps; j++) {
      const tX = -1 + (j / (xSteps - 1)) * 2;
      const x = tX * w;
      const crown = (1 - tX * tX) * 0.048 + Math.sin(tZ * Math.PI) * 0.022;
      const edgeLip = Math.abs(tX) > 0.98 ? -0.018 : 0;
      positions.push(x, p.roofHeight + crown + edgeLip, z);
      uvs.push((tX + 1) * 0.5, tZ);
    }
  }

  for (let i = 0; i < zSteps - 1; i++) {
    for (let j = 0; j < xSteps - 1; j++) {
      const a = i * xSteps + j;
      const b = i * xSteps + (j + 1);
      const c = (i + 1) * xSteps + (j + 1);
      const d = (i + 1) * xSteps + j;
      indices.push(a, d, c, a, c, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a photo-realistic wheel assembly:
 * - LatheGeometry contoured rubber tire tread & rounded sidewalls
 * - Split-Y 10-spoke machined alloy rim over dark gunmetal inner barrel
 * - Perforated brake rotor, 5 lug nuts, center cap, and brake caliper
 */
function createDetailedWheelAssembly(
  p: VehicleProportions,
  materials: TaxiMaterialLibrary,
  isLeft: boolean,
  disposables: THREE.BufferGeometry[]
): THREE.Group {
  const wheelGroup = new THREE.Group();
  const r = p.wheelRadius;
  const hw = p.wheelWidth * 0.5;
  const rimR = r * 0.69;

  // LatheGeometry tire profile rotated onto X axis
  const tirePts = [
    new THREE.Vector2(rimR, -hw * 0.92),
    new THREE.Vector2(r * 0.88, -hw * 1.04),
    new THREE.Vector2(r * 0.985, -hw * 0.92),
    new THREE.Vector2(r, -hw * 0.55),
    new THREE.Vector2(r, hw * 0.55),
    new THREE.Vector2(r * 0.985, hw * 0.92),
    new THREE.Vector2(r * 0.88, hw * 1.04),
    new THREE.Vector2(rimR, hw * 0.92),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 42);
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.computeVertexNormals();
  disposables.push(tireGeo);
  const tireMesh = new THREE.Mesh(tireGeo, materials.tireRubber);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  wheelGroup.add(tireMesh);

  // Dark inner alloy barrel
  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, p.wheelWidth * 0.86, 32);
  barrelGeo.rotateZ(Math.PI / 2);
  disposables.push(barrelGeo);
  const barrel = new THREE.Mesh(barrelGeo, materials.chassisFrame);
  wheelGroup.add(barrel);

  const outerX = isLeft ? hw * 0.9 : -hw * 0.9;

  // Gloss-black recessed inner pocket backing disc (creates diamond-cut two-tone rim depth!)
  const pocketDiskGeo = new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.94, 0.014, 36);
  pocketDiskGeo.rotateZ(Math.PI / 2);
  disposables.push(pocketDiskGeo);
  const pocketDisk = new THREE.Mesh(pocketDiskGeo, materials.glossBlackTrim);
  pocketDisk.position.x = outerX * 0.8;
  wheelGroup.add(pocketDisk);

  // Outer machined metallic rim lip
  const lipGeo = new THREE.TorusGeometry(rimR - 0.013, 0.014, 14, 42);
  lipGeo.rotateY(Math.PI / 2);
  disposables.push(lipGeo);
  const lipMesh = new THREE.Mesh(lipGeo, materials.alloyRim);
  lipMesh.position.x = outerX;
  wheelGroup.add(lipMesh);

  // Sculpted Diamond-Cut Tapered Y-Spokes (ExtrudeGeometry matching Reference Photos 1, 2, 3)
  const makeSpokeGeo = (flipSlope: boolean) => {
    const xInner0 = -0.012;
    const xInner1 = 0.012;
    const xOuter0 = flipSlope ? -0.022 : -0.008;
    const xOuter1 = flipSlope ? 0.008 : 0.022;
    const shape = new THREE.Shape();
    shape.moveTo(xInner0, 0.055);
    shape.lineTo(xInner1, 0.055);
    shape.lineTo(xOuter1, rimR * 0.93);
    shape.lineTo(xOuter0, rimR * 0.93);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      curveSegments: 4,
    });
    geo.translate(0, 0, -0.008);
    geo.rotateY(Math.PI / 2);
    disposables.push(geo);
    return geo;
  };
  const spokeGeoLeft = makeSpokeGeo(false);
  const spokeGeoRight = makeSpokeGeo(true);

  for (let i = 0; i < p.spokePairs; i++) {
    const baseAngle = (i * Math.PI * 2) / p.spokePairs;
    [-0.16, 0.16].forEach((offsetAngle, sideIdx) => {
      const spoke = new THREE.Mesh(
        sideIdx === 0 ? spokeGeoLeft : spokeGeoRight,
        materials.alloyRim
      );
      spoke.position.x = outerX * 0.95;
      spoke.rotation.x = -(baseAngle + offsetAngle);
      wheelGroup.add(spoke);
    });
  }

  // Center Hub + 5 Chrome Lug Nuts
  const hubGeo = new THREE.CylinderGeometry(0.062, 0.068, 0.032, 24);
  hubGeo.rotateZ(Math.PI / 2);
  disposables.push(hubGeo);
  const hubMesh = new THREE.Mesh(hubGeo, materials.chassisFrame);
  hubMesh.position.x = outerX * 0.98;
  wheelGroup.add(hubMesh);

  const capGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.036, 20);
  capGeo.rotateZ(Math.PI / 2);
  disposables.push(capGeo);
  const capMesh = new THREE.Mesh(capGeo, materials.brakeCaliper);
  capMesh.position.x = outerX * 1.01;
  wheelGroup.add(capMesh);

  const lugGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.028, 10);
  lugGeo.rotateZ(Math.PI / 2);
  disposables.push(lugGeo);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const lug = new THREE.Mesh(lugGeo, materials.chromeTrim);
    lug.position.set(outerX * 1.0, Math.cos(a) * 0.045, Math.sin(a) * 0.045);
    wheelGroup.add(lug);
  }

  // Ventilated Brake Disc & Caliper
  const discGeo = new THREE.CylinderGeometry(rimR * 0.74, rimR * 0.74, 0.022, 28);
  discGeo.rotateZ(Math.PI / 2);
  disposables.push(discGeo);
  const discMesh = new THREE.Mesh(discGeo, materials.brakeDisc);
  discMesh.position.x = isLeft ? hw * 0.25 : -hw * 0.25;
  wheelGroup.add(discMesh);

  const caliperGeo = new THREE.BoxGeometry(0.052, 0.11, 0.065);
  disposables.push(caliperGeo);
  const caliperMesh = new THREE.Mesh(caliperGeo, materials.brakeCaliper);
  caliperMesh.position.set(
    isLeft ? hw * 0.28 : -hw * 0.28,
    0.04,
    -rimR * 0.54
  );
  wheelGroup.add(caliperMesh);

  return wheelGroup;
}

export function buildTaxiModel(
  variant: TaxiModelType,
  paintId: PaintFinishId,
  materials: TaxiMaterialLibrary,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): BuiltTaxiRig {
  const p = getProportions(variant);
  const paintSpec = PAINT_FINISHES[paintId];
  const root = new THREE.Group();

  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];
  const disposablesTex: THREE.Texture[] = [];
  const explodableParts: BuiltTaxiRig['explodableParts'] = [];
  const wheelSpinGroups: THREE.Group[] = [];
  const frontSteerGroups: THREE.Group[] = [];
  const hitboxMeshes: THREE.Mesh[] = [];

  const registerExplodable = (group: THREE.Object3D, offset: THREE.Vector3) => {
    explodableParts.push({
      group,
      basePos: group.position.clone(),
      explodeOffset: offset,
    });
  };

  const addHitbox = (
    id: HotspotPartId,
    size: [number, number, number],
    pos: [number, number, number],
    parent: THREE.Object3D
  ) => {
    const geo = new THREE.BoxGeometry(size[0], size[1], size[2]);
    disposablesGeo.push(geo);
    const mat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    disposablesMat.push(mat);
    const box = new THREE.Mesh(geo, mat);
    box.position.set(pos[0], pos[1], pos[2]);
    box.layers.set(1);
    box.userData.hotspotId = id;
    parent.add(box);
    hitboxMeshes.push(box);
  };

  // ==========================================================
  // 0. SOFT RADIAL CONTACT SHADOW (y = 0.004)
  // ==========================================================
  const shadowTex = createRadialShadowTexture();
  disposablesTex.push(shadowTex);
  const shadowGeo = new THREE.PlaneGeometry(p.halfWidth * 2.95, p.halfLen * 2.45);
  shadowGeo.rotateX(-Math.PI / 2);
  disposablesGeo.push(shadowGeo);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  disposablesMat.push(shadowMat);
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.004;
  root.add(shadowPlane);

  // ==========================================================
  // 1. CHASSIS, UNDERBODY & INNER WHEEL-WELL TUBS
  // ==========================================================
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const floorPanGeo = new THREE.BoxGeometry(
    p.halfWidth * 1.56,
    0.075,
    p.halfLen * 1.78
  );
  disposablesGeo.push(floorPanGeo);
  const floorPan = new THREE.Mesh(floorPanGeo, materials.chassisFrame);
  floorPan.position.set(0, p.sillY + 0.02, 0);
  floorPan.castShadow = true;
  chassisGroup.add(floorPan);

  const batteryGeo = new THREE.BoxGeometry(
    p.halfWidth * 1.24,
    0.095,
    (p.frontAxleZ - p.rearAxleZ) * 0.7
  );
  disposablesGeo.push(batteryGeo);
  const batteryMesh = new THREE.Mesh(batteryGeo, materials.batteryPack);
  batteryMesh.position.set(0, p.sillY + 0.09, 0);
  chassisGroup.add(batteryMesh);

  // Inner dark wheelhouse tubs so you never see through the wheel wells
  const archTubGeo = new THREE.CylinderGeometry(
    p.archRadius + 0.01,
    p.archRadius + 0.01,
    0.34,
    24,
    1,
    false,
    0,
    Math.PI
  );
  archTubGeo.rotateZ(Math.PI / 2);
  archTubGeo.rotateX(-Math.PI / 2);
  disposablesGeo.push(archTubGeo);

  [p.frontAxleZ, p.rearAxleZ].forEach((zAxle) => {
    [-1, 1].forEach((side) => {
      const tub = new THREE.Mesh(archTubGeo, materials.lowerCladding);
      tub.position.set(side * (p.halfWidth - 0.19), p.axleY, zAxle);
      chassisGroup.add(tub);
    });
  });

  // Tire tread bump map applied cleanly on tireRubber
  const treadTex = createTireTreadBumpTexture(maxAnisotropy);
  disposablesTex.push(treadTex);
  materials.tireRubber.bumpMap = treadTex;
  materials.tireRubber.bumpScale = 0.014;
  materials.tireRubber.needsUpdate = true;

  registerExplodable(chassisGroup, new THREE.Vector3(0, -0.46, 0));

  // ==========================================================
  // 2. SCULPTED AUTOMOTIVE BODY SHELL + LIVERY TEXTURES
  // ==========================================================
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  let leftLiveryTex = createSideLiveryTexture(
    variant,
    paintSpec.hex,
    maxAnisotropy,
    'left'
  );
  let rightLiveryTex = createSideLiveryTexture(
    variant,
    paintSpec.hex,
    maxAnisotropy,
    'right'
  );

  const leftLiveryMat = new THREE.MeshPhysicalMaterial({
    map: leftLiveryTex,
    metalness: paintSpec.metalness,
    roughness: paintSpec.roughness,
    clearcoat: paintSpec.clearcoat,
    clearcoatRoughness: 0.045,
    reflectivity: 0.98,
    envMapIntensity: 1.45,
  });
  const rightLiveryMat = new THREE.MeshPhysicalMaterial({
    map: rightLiveryTex,
    metalness: paintSpec.metalness,
    roughness: paintSpec.roughness,
    clearcoat: paintSpec.clearcoat,
    clearcoatRoughness: 0.045,
    reflectivity: 0.98,
    envMapIntensity: 1.45,
  });
  disposablesMat.push(leftLiveryMat, rightLiveryMat);

  const leftFlankGeo = buildFlankGeometry(p, 'left');
  const rightFlankGeo = buildFlankGeometry(p, 'right');
  const topAndCapsGeo = buildTopAndEndCapsGeometry(p);
  disposablesGeo.push(leftFlankGeo, rightFlankGeo, topAndCapsGeo);

  const leftFlankMesh = new THREE.Mesh(leftFlankGeo, leftLiveryMat);
  leftFlankMesh.castShadow = true;
  leftFlankMesh.receiveShadow = true;
  bodyGroup.add(leftFlankMesh);

  const rightFlankMesh = new THREE.Mesh(rightFlankGeo, rightLiveryMat);
  rightFlankMesh.castShadow = true;
  rightFlankMesh.receiveShadow = true;
  bodyGroup.add(rightFlankMesh);

  const topAndCapsMesh = new THREE.Mesh(topAndCapsGeo, materials.bodyPaint);
  topAndCapsMesh.castShadow = true;
  topAndCapsMesh.receiveShadow = true;
  bodyGroup.add(topAndCapsMesh);

  // Sculpted 3D Wheel-Arch Fender Brow Lips matched strictly to station width
  const fenderLipGeo = new THREE.TorusGeometry(
    p.archRadius + 0.006,
    0.018,
    10,
    36,
    Math.PI
  );
  fenderLipGeo.rotateY(Math.PI / 2);
  fenderLipGeo.scale(0.62, 1, 1);
  disposablesGeo.push(fenderLipGeo);
  [p.frontAxleZ, p.rearAxleZ].forEach((zAxle) => {
    const { maxW } = sampleStation(zAxle, p);
    [-1, 1].forEach((side) => {
      const lip = new THREE.Mesh(fenderLipGeo, materials.lowerCladding);
      lip.position.set(side * (maxW * 0.968), p.axleY, zAxle);
      bodyGroup.add(lip);
    });
  });

  // Contoured Side Rocker Skirt Trim along exact lower flank edge
  [-1, 1].forEach((side) => {
    const sillPts: THREE.Vector3[] = [];
    const zStart = p.rearAxleZ + p.archRadius + 0.01;
    const zEnd = p.frontAxleZ - p.archRadius - 0.01;
    for (let i = 0; i <= 10; i++) {
      const z = THREE.MathUtils.lerp(zStart, zEnd, i / 10);
      const { bottomY, maxW } = sampleStation(z, p);
      sillPts.push(new THREE.Vector3(side * (maxW * 0.918), bottomY + 0.018, z));
    }
    const sillCurve = new THREE.CatmullRomCurve3(sillPts);
    const sillGeo = new THREE.TubeGeometry(sillCurve, 16, 0.02, 8, false);
    disposablesGeo.push(sillGeo);
    bodyGroup.add(new THREE.Mesh(sillGeo, materials.lowerCladding));
  });

  // Rounded Sculpted Door Handles (Capsule extrude with chrome highlight)
  const handleShape = new THREE.Shape();
  handleShape.moveTo(-0.068, -0.013);
  handleShape.lineTo(0.068, -0.013);
  handleShape.absarc(0.068, 0, 0.013, -Math.PI / 2, Math.PI / 2, false);
  handleShape.lineTo(-0.068, 0.013);
  handleShape.absarc(-0.068, 0, 0.013, Math.PI / 2, (Math.PI * 3) / 2, false);
  const handleGeo = new THREE.ExtrudeGeometry(handleShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    curveSegments: 8,
  });
  handleGeo.translate(0, 0, -0.012);
  handleGeo.rotateY(Math.PI / 2);
  const handleAccentGeo = new THREE.BoxGeometry(0.032, 0.007, 0.13);
  disposablesGeo.push(handleGeo, handleAccentGeo);
  [0.36, -0.52].forEach((zPos) => {
    const { beltY, maxW } = sampleStation(zPos, p);
    [-1, 1].forEach((side) => {
      const h = new THREE.Mesh(handleGeo, materials.bodyPaint);
      h.position.set(side * (maxW * 0.992), beltY - 0.135, zPos);
      bodyGroup.add(h);

      const hAccent = new THREE.Mesh(handleAccentGeo, materials.chromeTrim);
      hAccent.position.set(side * (maxW * 0.998), beltY - 0.125, zPos);
      bodyGroup.add(hAccent);
    });
  });

  // Aerodynamic Side Mirrors with Swept Pylon Arm & LED Turn Indicator
  const mirrorCapGeo = new THREE.SphereGeometry(0.082, 18, 14);
  mirrorCapGeo.scale(1.22, 0.62, 0.84);
  const mirrorLedGeo = new THREE.BoxGeometry(0.062, 0.011, 0.016);
  disposablesGeo.push(mirrorCapGeo, mirrorLedGeo);
  [-1, 1].forEach((side) => {
    const zMir = p.hoodEndZ - 0.16;
    const { beltY, maxW } = sampleStation(zMir, p);
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (maxW * 0.91), beltY - 0.005, zMir + 0.02),
      new THREE.Vector3(side * (maxW * 0.99), beltY + 0.03, zMir - 0.01),
      new THREE.Vector3(side * (maxW * 1.03), beltY + 0.048, zMir - 0.02),
    ]);
    const armGeo = new THREE.TubeGeometry(armCurve, 8, 0.018, 8, false);
    disposablesGeo.push(armGeo);
    bodyGroup.add(new THREE.Mesh(armGeo, materials.lowerCladding));

    const cap = new THREE.Mesh(mirrorCapGeo, materials.bodyPaint);
    cap.position.set(side * (maxW * 1.04), beltY + 0.056, zMir - 0.03);
    cap.castShadow = true;
    bodyGroup.add(cap);

    const mLed = new THREE.Mesh(mirrorLedGeo, materials.turnSignalLed);
    mLed.position.set(side * (maxW * 1.06), beltY + 0.052, zMir + 0.035);
    bodyGroup.add(mLed);
  });

  // Crisp Automotive Panel Shutlines (hood-to-fender & nose cutlines for stamped metal depth)
  [-1, 1].forEach((side) => {
    const hoodSeamPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const tH = i / 10;
      const z = THREE.MathUtils.lerp(p.hoodEndZ - 0.02, p.halfLen - 0.14, tH);
      const { beltY, maxW } = sampleStation(z, p);
      const xN = side * THREE.MathUtils.lerp(0.84, 0.72, tH);
      const crown = (1 - xN * xN) * 0.048 * (1 - smoothstep(0.68, 1.0, tH));
      hoodSeamPts.push(new THREE.Vector3(xN * maxW * 0.915, beltY + crown + 0.002, z));
    }
    const hoodSeamGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(hoodSeamPts),
      16,
      0.0042,
      6,
      false
    );
    disposablesGeo.push(hoodSeamGeo);
    bodyGroup.add(new THREE.Mesh(hoodSeamGeo, materials.glossBlackTrim));
  });

  // ==========================================================
  // 3. PHOTO-TRUE CURVED FRONT FASCIA (SONATA / K5 / VENTI / BLACK)
  // ==========================================================
  const frontGroup = new THREE.Group();
  bodyGroup.add(frontGroup);

  const grilleTex = createHoneycombGrilleTexture(maxAnisotropy);
  disposablesTex.push(grilleTex);
  const grilleMat = new THREE.MeshStandardMaterial({
    map: grilleTex,
    roughness: 0.35,
    metalness: 0.62,
  });
  disposablesMat.push(grilleMat);

  // Variant-tailored grille bounds projected directly onto curved bumper
  const grilleBounds = (u: number, v: number) => {
    const tY =
      variant === 'black'
        ? THREE.MathUtils.lerp(0.16, 0.74, v)
        : variant === 'venti'
          ? THREE.MathUtils.lerp(0.14, 0.64, v)
          : THREE.MathUtils.lerp(0.12, 0.66, v);

    let halfSpan = 0.44;
    if (variant === 'black') {
      halfSpan = THREE.MathUtils.lerp(0.28, 0.46, Math.pow(v, 0.7));
    } else if (variant === 'venti') {
      halfSpan = THREE.MathUtils.lerp(0.42, 0.52, Math.sin(v * Math.PI * 0.75));
    } else {
      // Reference Image 2 (Sonata The Edge): wide trapezoidal gloss-black mask seated cleanly inside ±0.62 L-wing trim
      halfSpan = THREE.MathUtils.lerp(0.5, 0.6, Math.sin(v * Math.PI * 0.78));
    }
    const xNorm = THREE.MathUtils.lerp(-halfSpan, halfSpan, u);
    return { xNorm, tY };
  };

  // Gloss-black recessed grille backing pocket + honeycomb mesh
  const grilleBackingGeo = buildConformalFrontPanel(
    p,
    (u, v) => {
      const b = grilleBounds(u, v);
      return { xNorm: b.xNorm * 1.03, tY: b.tY };
    },
    0.008,
    0.0,
    18,
    10
  );
  const grilleGeo = buildConformalFrontPanel(p, grilleBounds, 0.012, 0.004, 18, 10);
  disposablesGeo.push(grilleBackingGeo, grilleGeo);
  frontGroup.add(new THREE.Mesh(grilleBackingGeo, materials.glossBlackTrim));
  frontGroup.add(new THREE.Mesh(grilleGeo, grilleMat));

  // Sleek Curved Chrome Perimeter Bezel around grille outline
  const bezelPts: THREE.Vector3[] = [];
  const sampleBezelPt = (u: number, v: number) => {
    const { xNorm, tY } = grilleBounds(u, v);
    const pt = sampleFrontSurface(p, xNorm, tY);
    return new THREE.Vector3(pt.x, pt.y, pt.z + 0.015);
  };
  for (let i = 0; i <= 10; i++) bezelPts.push(sampleBezelPt(i / 10, 0));
  for (let i = 1; i <= 6; i++) bezelPts.push(sampleBezelPt(1, i / 6));
  for (let i = 1; i <= 10; i++) bezelPts.push(sampleBezelPt(1 - i / 10, 1));
  for (let i = 1; i <= 6; i++) bezelPts.push(sampleBezelPt(0, 1 - i / 6));
  const bezelCurve = new THREE.CatmullRomCurve3(bezelPts, true, 'catmullrom', 0.2);
  const bezelGeo = new THREE.TubeGeometry(bezelCurve, 64, 0.011, 8, true);
  disposablesGeo.push(bezelGeo);
  frontGroup.add(new THREE.Mesh(bezelGeo, materials.chromeTrim));

  // Curved Horizontal Chrome Grille Louver Slats
  const louverVs =
    variant === 'black'
      ? [0.28, 0.48, 0.68, 0.86]
      : variant === 'venti'
        ? [0.3, 0.54, 0.78]
        : [0.36, 0.62];
  louverVs.forEach((lv) => {
    const slatPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const { xNorm, tY } = grilleBounds(i / 12, lv);
      const pt = sampleFrontSurface(p, xNorm * 0.94, tY);
      slatPts.push(new THREE.Vector3(pt.x, pt.y, pt.z + 0.015));
    }
    const slatCurve = new THREE.CatmullRomCurve3(slatPts);
    const slatGeo = new THREE.TubeGeometry(slatCurve, 22, 0.0065, 6, false);
    disposablesGeo.push(slatGeo);
    frontGroup.add(new THREE.Mesh(slatGeo, materials.chromeTrim));
  });

  // Flush Sculpted Hood Nose Crest Emblem seated tangentially on hood
  const hoodTipZ = p.halfLen - 0.14;
  const { beltY: hoodTipY } = sampleStation(hoodTipZ, p);
  const emblemGeo = new THREE.CylinderGeometry(0.044, 0.046, 0.008, 28);
  emblemGeo.scale(1.38, 1, 0.82);
  disposablesGeo.push(emblemGeo);
  const hoodEmblem = new THREE.Mesh(emblemGeo, materials.chromeTrim);
  hoodEmblem.position.set(0, hoodTipY + 0.03, hoodTipZ + 0.048);
  hoodEmblem.rotation.x = 0.28;
  frontGroup.add(hoodEmblem);

  // Curved Lower Front Chin Splitter Lip + Lower Bumper Radiator Opening
  const lowerDamGeo = buildConformalFrontPanel(
    p,
    (u, v) => ({
      xNorm: THREE.MathUtils.lerp(-0.56, 0.56, u),
      tY: THREE.MathUtils.lerp(0.04, 0.11, v),
    }),
    0.008,
    0.0,
    14,
    3
  );
  disposablesGeo.push(lowerDamGeo);
  frontGroup.add(new THREE.Mesh(lowerDamGeo, materials.glossBlackTrim));

  const splitterPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 18; i++) {
    const xNorm = THREE.MathUtils.lerp(-0.98, 0.98, i / 18);
    const pt = sampleFrontSurface(p, xNorm, 0.025);
    splitterPts.push(new THREE.Vector3(pt.x * 1.005, pt.y - 0.004, pt.z + 0.017));
  }
  const splitterCurve = new THREE.CatmullRomCurve3(splitterPts);
  const splitterGeo = new THREE.TubeGeometry(splitterCurve, 36, 0.019, 8, false);
  disposablesGeo.push(splitterGeo);
  frontGroup.add(new THREE.Mesh(splitterGeo, materials.glossBlackTrim));

  // Swept-Back Curved Multi-Projector LED Headlamps + 3D Projector Optics + Clear Lens + DRL
  const hlTex = createHeadlightInternalTexture(maxAnisotropy);
  disposablesTex.push(hlTex);
  const hlMat = new THREE.MeshStandardMaterial({
    map: hlTex,
    emissiveMap: hlTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.55,
    roughness: 0.12,
  });
  const hlLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.03,
    metalness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  disposablesMat.push(hlMat, hlLensMat);

  const projectorBezelGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.014, 18);
  projectorBezelGeo.rotateX(Math.PI / 2);
  const projectorCoreGeo = new THREE.SphereGeometry(0.018, 12, 10);
  projectorCoreGeo.scale(1, 1, 0.55);
  disposablesGeo.push(projectorBezelGeo, projectorCoreGeo);

  if (variant === 'standard') {
    // Reference Image 2 (Sonata The Edge): Seamless Horizon LED Bar + Recessed Cube Bumper Headlamps!
    const barHousingGeo = buildConformalFrontPanel(
      p,
      (u, v) => ({
        xNorm: THREE.MathUtils.lerp(-0.92, 0.92, u),
        tY: THREE.MathUtils.lerp(0.75, 0.83, v),
      }),
      0.012,
      0.0,
      26,
      4
    );
    const horizonGeo = buildConformalFrontPanel(
      p,
      (u, v) => ({
        xNorm: THREE.MathUtils.lerp(-0.91, 0.91, u),
        tY: THREE.MathUtils.lerp(0.77, 0.815, v),
      }),
      0.018,
      0.011,
      26,
      4
    );
    disposablesGeo.push(barHousingGeo, horizonGeo);
    frontGroup.add(new THREE.Mesh(barHousingGeo, materials.glossBlackTrim));
    frontGroup.add(new THREE.Mesh(horizonGeo, materials.headlightLed));

    [-1, 1].forEach((side) => {
      // Recessed side headlamp pods flanking the wide parametric grille
      const mapPod = (u: number, v: number) => {
        const x0 = side === 1 ? 0.64 : -0.92;
        const x1 = side === 1 ? 0.92 : -0.64;
        return {
          xNorm: THREE.MathUtils.lerp(x0, x1, u),
          tY: THREE.MathUtils.lerp(0.32, 0.6, v),
        };
      };
      const podGeo = buildConformalFrontPanel(p, mapPod, 0.011, 0.0, 10, 6);
      const podLensGeo = buildConformalFrontPanel(p, mapPod, 0.019, 0.011, 10, 6);
      disposablesGeo.push(podGeo, podLensGeo);
      frontGroup.add(new THREE.Mesh(podGeo, hlMat));

      [0.32, 0.68].forEach((uOpt) => {
        const { xNorm, tY } = mapPod(uOpt, 0.52);
        const pt = sampleFrontSurface(p, xNorm, tY);
        const bez = new THREE.Mesh(projectorBezelGeo, materials.chromeTrim);
        bez.position.set(pt.x, pt.y, pt.z + 0.012);
        bez.rotation.y = side * 0.25;
        frontGroup.add(bez);

        const core = new THREE.Mesh(projectorCoreGeo, materials.headlightLed);
        core.position.set(pt.x, pt.y, pt.z + 0.015);
        frontGroup.add(core);
      });

      const lens = new THREE.Mesh(podLensGeo, hlLensMat);
      lens.renderOrder = 6;
      frontGroup.add(lens);

      // Chrome L-wing corner air-curtain trim (Reference Image 2!)
      const wingPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const pt = sampleFrontSurface(p, side * THREE.MathUtils.lerp(0.62, 0.88, t), THREE.MathUtils.lerp(0.16, 0.56, t));
        wingPts.push(new THREE.Vector3(pt.x, pt.y, pt.z + 0.018));
      }
      const wingGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wingPts), 14, 0.008, 6, false);
      disposablesGeo.push(wingGeo);
      frontGroup.add(new THREE.Mesh(wingGeo, materials.chromeTrim));
    });
  } else if (variant === 'venti') {
    // Reference Image 5 (Kakao T MPV): Bold swept upper headlamps + lower bumper fog pods
    [-1, 1].forEach((side) => {
      const mapUpper = (u: number, v: number) => {
        const uActual = side === 1 ? u : 1 - u;
        const xNorm = side * THREE.MathUtils.lerp(0.49, 0.94, uActual);
        const yLow = THREE.MathUtils.lerp(0.56, 0.62, uActual);
        const yHigh = THREE.MathUtils.lerp(0.7, 0.78, uActual);
        return { xNorm, tY: THREE.MathUtils.lerp(yLow, yHigh, v) };
      };
      const upperGeo = buildConformalFrontPanel(p, mapUpper, 0.01, 0.0, 12, 6);
      const upperLensGeo = buildConformalFrontPanel(p, mapUpper, 0.019, 0.01, 12, 6);
      disposablesGeo.push(upperGeo, upperLensGeo);
      frontGroup.add(new THREE.Mesh(upperGeo, hlMat));

      [0.28, 0.68].forEach((uOpt) => {
        const { xNorm, tY } = mapUpper(uOpt, 0.5);
        const pt = sampleFrontSurface(p, xNorm, tY);
        const bez = new THREE.Mesh(projectorBezelGeo, materials.chromeTrim);
        bez.position.set(pt.x, pt.y, pt.z + 0.012);
        bez.rotation.y = side * 0.2;
        frontGroup.add(bez);

        const core = new THREE.Mesh(projectorCoreGeo, materials.headlightLed);
        core.position.set(pt.x, pt.y, pt.z + 0.015);
        frontGroup.add(core);
      });

      const lens = new THREE.Mesh(upperLensGeo, hlLensMat);
      lens.renderOrder = 6;
      frontGroup.add(lens);

      const fogGeo = buildConformalFrontPanel(
        p,
        (u, v) => {
          const x0 = side === 1 ? 0.58 : -0.88;
          const x1 = side === 1 ? 0.88 : -0.58;
          return {
            xNorm: THREE.MathUtils.lerp(x0, x1, u),
            tY: THREE.MathUtils.lerp(0.14, 0.28, v),
          };
        },
        0.01,
        0.0,
        8,
        4
      );
      disposablesGeo.push(fogGeo);
      frontGroup.add(new THREE.Mesh(fogGeo, materials.glossBlackTrim));
    });
  } else {
    // Swept-back wrapped LED headlamps following exact fender curve (Standard / Black)
    [-1, 1].forEach((side) => {
      const mapLamp = (u: number, v: number) => {
        const uActual = side === 1 ? u : 1 - u;
        const xNorm = side * THREE.MathUtils.lerp(0.45, 0.96, uActual);
        const yLow = THREE.MathUtils.lerp(0.61, 0.69, Math.pow(uActual, 1.2));
        const yHigh = THREE.MathUtils.lerp(0.75, 0.86, Math.pow(uActual, 1.1));
        return { xNorm, tY: THREE.MathUtils.lerp(yLow, yHigh, v) };
      };

      const lampGeo = buildConformalFrontPanel(p, mapLamp, 0.009, 0.0, 14, 6);
      const lensGeo = buildConformalFrontPanel(p, mapLamp, 0.019, 0.009, 14, 6);
      disposablesGeo.push(lampGeo, lensGeo);
      frontGroup.add(new THREE.Mesh(lampGeo, hlMat));

      // Real 3D multi-projector LED optics seated inside the housing behind the lens
      [0.24, 0.5, 0.76].forEach((uOpt) => {
        const { xNorm, tY } = mapLamp(uOpt, 0.48);
        const pt = sampleFrontSurface(p, xNorm, tY);
        const bez = new THREE.Mesh(projectorBezelGeo, materials.chromeTrim);
        bez.position.set(pt.x, pt.y, pt.z + 0.011);
        bez.rotation.y = side * 0.22;
        frontGroup.add(bez);

        const core = new THREE.Mesh(projectorCoreGeo, materials.headlightLed);
        core.position.set(pt.x, pt.y, pt.z + 0.014);
        frontGroup.add(core);
      });

      const lensMesh = new THREE.Mesh(lensGeo, hlLensMat);
      lensMesh.renderOrder = 6;
      frontGroup.add(lensMesh);

      // Glowing Upper/Lower Signature DRL Blade (Two-line for Black, Z-brow for Standard)
      const drlHeights = variant === 'black' ? [0.18, 0.82] : [0.88];
      drlHeights.forEach((vh) => {
        const drlPts: THREE.Vector3[] = [];
        for (let i = 0; i <= 10; i++) {
          const { xNorm, tY } = mapLamp(i / 10, vh);
          const pt = sampleFrontSurface(p, xNorm, tY);
          const outX = Math.sign(xNorm) * Math.pow(Math.abs(xNorm), 2) * 0.007;
          drlPts.push(new THREE.Vector3(pt.x + outX, pt.y, pt.z + 0.02));
        }
        const drlCurve = new THREE.CatmullRomCurve3(drlPts);
        const drlGeo = new THREE.TubeGeometry(drlCurve, 20, 0.0075, 6, false);
        disposablesGeo.push(drlGeo);
        frontGroup.add(new THREE.Mesh(drlGeo, materials.headlightLed));
      });

      // Lower Curved Bumper Corner Air Curtain Intake + Vertical Amber Indicator
      const intakeGeo = buildConformalFrontPanel(
        p,
        (u, v) => {
          const x0 = side === 1 ? 0.56 : -0.9;
          const x1 = side === 1 ? 0.9 : -0.56;
          return {
            xNorm: THREE.MathUtils.lerp(x0, x1, u),
            tY: THREE.MathUtils.lerp(0.11, 0.36, v),
          };
        },
        0.008,
        0.0,
        10,
        6
      );
      const intakeStrakeGeo = buildConformalFrontPanel(
        p,
        (u, v) => {
          const x0 = side === 1 ? 0.78 : -0.84;
          const x1 = side === 1 ? 0.84 : -0.78;
          return {
            xNorm: THREE.MathUtils.lerp(x0, x1, u),
            tY: THREE.MathUtils.lerp(0.14, 0.33, v),
          };
        },
        0.013,
        0.008,
        4,
        4
      );
      disposablesGeo.push(intakeGeo, intakeStrakeGeo);
      frontGroup.add(new THREE.Mesh(intakeGeo, materials.lowerCladding));
      frontGroup.add(new THREE.Mesh(intakeStrakeGeo, materials.turnSignalLed));
    });
  }

  // Curved Conformal Front Korean Commercial License Plate + Backing Bracket (Zero Bumper Clipping)
  const plateTex = createLicensePlateTexture(variant, maxAnisotropy);
  disposablesTex.push(plateTex);
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.3,
    metalness: 0.16,
  });
  disposablesMat.push(plateMat);

  const plateBracketGeo = buildConformalFrontPanel(
    p,
    (u, v) => ({
      xNorm: THREE.MathUtils.lerp(-0.34, 0.34, u),
      tY: THREE.MathUtils.lerp(0.14, 0.35, v),
    }),
    0.022,
    0.005,
    12,
    4
  );
  const frontPlateGeo = buildConformalFrontPanel(
    p,
    (u, v) => ({
      xNorm: THREE.MathUtils.lerp(-0.325, 0.325, u),
      tY: THREE.MathUtils.lerp(0.155, 0.335, v),
    }),
    0.032,
    0.02,
    12,
    4
  );
  disposablesGeo.push(plateBracketGeo, frontPlateGeo);

  frontGroup.add(new THREE.Mesh(plateBracketGeo, materials.lowerCladding));
  frontGroup.add(new THREE.Mesh(frontPlateGeo, plateMat));

  if (!isSoftwareGl) {
    [-1, 1].forEach((side) => {
      const spot = new THREE.SpotLight(
        0xfffbeb,
        2.8,
        15,
        Math.PI / 5,
        0.65,
        1.8
      );
      spot.position.set(
        side * (p.halfWidth * 0.56),
        p.hoodFrontY - 0.1,
        p.halfLen + 0.16
      );
      spot.target.position.set(side * (p.halfWidth * 0.4), 0.1, p.halfLen + 7);
      frontGroup.add(spot);
      frontGroup.add(spot.target);
    });
  }

  addHitbox(
    'front-grille',
    [p.halfWidth * 1.75, 0.55, 0.55],
    [0, p.sillY + 0.3, p.halfLen - 0.08],
    frontGroup
  );
  registerExplodable(frontGroup, new THREE.Vector3(0, 0.04, 0.42));

  // ==========================================================
  // 4. CURVED CONFORMAL REAR TAILLIGHTS, DIFFUSER & PLATE
  // ==========================================================
  const rearGroup = new THREE.Group();
  bodyGroup.add(rearGroup);

  // Curved Rear Trunk Lip Spoiler (for Sedan / Black models)
  if (variant !== 'venti') {
    const spoilerPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const xNorm = THREE.MathUtils.lerp(-0.78, 0.78, i / 16);
      const pt = sampleRearSurface(p, xNorm, 0.97);
      spoilerPts.push(new THREE.Vector3(pt.x, pt.y + 0.016, pt.z - 0.014));
    }
    const spoilerCurve = new THREE.CatmullRomCurve3(spoilerPts);
    const spoilerGeo = new THREE.TubeGeometry(spoilerCurve, 28, 0.018, 8, false);
    disposablesGeo.push(spoilerGeo);
    rearGroup.add(new THREE.Mesh(spoilerGeo, materials.bodyPaint));
  }

  // Full-width Smoked Conformal Taillight Housing
  const tailHousingGeo = buildConformalRearPanel(
    p,
    (u, v) => ({
      xNorm: THREE.MathUtils.lerp(-0.92, 0.92, u),
      tY: THREE.MathUtils.lerp(0.7, 0.85, v),
    }),
    0.011,
    0.0,
    24,
    6
  );
  disposablesGeo.push(tailHousingGeo);
  rearGroup.add(new THREE.Mesh(tailHousingGeo, materials.lowerCladding));

  // Glowing Conformal Horizon Crimson LED Strip across entire rear deck
  const horizonLedGeo = buildConformalRearPanel(
    p,
    (u, v) => ({
      xNorm: THREE.MathUtils.lerp(-0.9, 0.9, u),
      tY: THREE.MathUtils.lerp(0.76, 0.81, v),
    }),
    0.016,
    0.01,
    24,
    4
  );
  disposablesGeo.push(horizonLedGeo);
  rearGroup.add(new THREE.Mesh(horizonLedGeo, materials.taillightLed));

  // Outer Wrap-Around LED Tail Clusters + Corner Bumper Reflectors
  [-1, 1].forEach((side) => {
    const clusterGeo = buildConformalRearPanel(
      p,
      (u, v) => {
        const x0 = side === 1 ? 0.56 : -0.92;
        const x1 = side === 1 ? 0.92 : -0.56;
        return {
          xNorm: THREE.MathUtils.lerp(x0, x1, u),
          tY: THREE.MathUtils.lerp(0.67, 0.84, v),
        };
      },
      0.019,
      0.01,
      10,
      5
    );
    const reflectorGeo = buildConformalRearPanel(
      p,
      (u, v) => {
        const x0 = side === 1 ? 0.66 : -0.86;
        const x1 = side === 1 ? 0.86 : -0.66;
        return {
          xNorm: THREE.MathUtils.lerp(x0, x1, u),
          tY: THREE.MathUtils.lerp(0.22, 0.29, v),
        };
      },
      0.013,
      0.004,
      8,
      3
    );
    disposablesGeo.push(clusterGeo, reflectorGeo);
    rearGroup.add(new THREE.Mesh(clusterGeo, materials.taillightLed));
    rearGroup.add(new THREE.Mesh(reflectorGeo, materials.taillightLed));
  });

  // Curved Conformal Rear Lower Diffuser Valance + Aero Strakes + Dual Exhausts
  const rearDiffGeo = buildConformalRearPanel(
    p,
    (u, v) => ({
      xNorm: THREE.MathUtils.lerp(-0.84, 0.84, u),
      tY: THREE.MathUtils.lerp(0.02, 0.19, v),
    }),
    0.014,
    0.0,
    20,
    5
  );
  disposablesGeo.push(rearDiffGeo);
  rearGroup.add(new THREE.Mesh(rearDiffGeo, materials.lowerCladding));

  [-0.36, -0.12, 0.12, 0.36].forEach((xN) => {
    const ptBot = sampleRearSurface(p, xN, 0.02);
    const ptTop = sampleRearSurface(p, xN, 0.18);
    const finCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ptBot.x, ptBot.y, ptBot.z - 0.022),
      new THREE.Vector3(ptTop.x, ptTop.y, ptTop.z - 0.014),
    ]);
    const finGeo = new THREE.TubeGeometry(finCurve, 4, 0.012, 6, false);
    disposablesGeo.push(finGeo);
    rearGroup.add(new THREE.Mesh(finGeo, materials.lowerCladding));
  });

  const exhaustGeo = new THREE.CylinderGeometry(0.04, 0.044, 0.08, 18);
  exhaustGeo.rotateX(Math.PI / 2);
  exhaustGeo.scale(1.35, 0.85, 1);
  disposablesGeo.push(exhaustGeo);
  [-0.6, 0.6].forEach((xN) => {
    const pt = sampleRearSurface(p, xN, 0.1);
    const ex = new THREE.Mesh(exhaustGeo, materials.chromeTrim);
    ex.position.set(pt.x, pt.y, pt.z - 0.018);
    ex.rotation.y = -xN * 0.18;
    rearGroup.add(ex);
  });

  // Curved Conformal Rear Commercial License Plate + Backing Frame (Zero Clipping)
  const rearPlateBracketGeo = buildConformalRearPanel(
    p,
    (u, v) => ({
      xNorm: THREE.MathUtils.lerp(-0.33, 0.33, u),
      tY: THREE.MathUtils.lerp(0.36, 0.58, v),
    }),
    0.016,
    0.002,
    12,
    4
  );
  const rearPlateGeo = buildConformalRearPanel(
    p,
    (u, v) => ({
      xNorm: THREE.MathUtils.lerp(0.315, -0.315, u),
      tY: THREE.MathUtils.lerp(0.375, 0.565, v),
    }),
    0.024,
    0.014,
    12,
    4
  );
  disposablesGeo.push(rearPlateBracketGeo, rearPlateGeo);
  rearGroup.add(new THREE.Mesh(rearPlateBracketGeo, materials.lowerCladding));
  rearGroup.add(new THREE.Mesh(rearPlateGeo, plateMat));

  addHitbox(
    'trunk-plate',
    [p.halfWidth * 1.75, 0.65, 0.55],
    [0, p.sillY + 0.4, -p.halfLen + 0.12],
    rearGroup
  );
  registerExplodable(rearGroup, new THREE.Vector3(0, 0.04, -0.42));

  // ==========================================================
  // 5. INTERIOR GROUP (Seats, Steering, Nav Display)
  // ==========================================================
  const interiorGroup = new THREE.Group();
  root.add(interiorGroup);

  const dashGeo = new THREE.BoxGeometry(p.cabinHalfWidth * 1.65, 0.18, 0.42);
  disposablesGeo.push(dashGeo);
  const dash = new THREE.Mesh(dashGeo, materials.interiorDash);
  dash.position.set(0, p.hoodRearY - 0.06, p.hoodEndZ - 0.34);
  interiorGroup.add(dash);

  const navTex = createDashboardNavTexture(maxAnisotropy);
  disposablesTex.push(navTex);
  const navMat = new THREE.MeshStandardMaterial({
    map: navTex,
    emissiveMap: navTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  disposablesMat.push(navMat);
  const navGeo = new THREE.PlaneGeometry(0.32, 0.16);
  disposablesGeo.push(navGeo);
  const navMesh = new THREE.Mesh(navGeo, navMat);
  navMesh.position.set(0, p.hoodRearY + 0.1, p.hoodEndZ - 0.46);
  navMesh.rotation.y = Math.PI;
  interiorGroup.add(navMesh);

  const wheelRingGeo = new THREE.TorusGeometry(0.145, 0.02, 10, 24);
  disposablesGeo.push(wheelRingGeo);
  const steeringWheel = new THREE.Mesh(wheelRingGeo, materials.interiorDash);
  steeringWheel.position.set(0.34, p.hoodRearY + 0.04, p.hoodEndZ - 0.52);
  steeringWheel.rotation.x = -0.35;
  interiorGroup.add(steeringWheel);

  // Sculpted Seats + Headrests
  const seatBaseGeo = new THREE.BoxGeometry(0.42, 0.14, 0.44);
  const seatBackGeo = new THREE.BoxGeometry(0.4, 0.5, 0.11);
  const headrestGeo = new THREE.BoxGeometry(0.22, 0.16, 0.09);
  disposablesGeo.push(seatBaseGeo, seatBackGeo, headrestGeo);

  const seatRows = variant === 'venti' ? [0.05, -0.78, -1.52] : [0.05, -0.82];
  seatRows.forEach((rowZ) => {
    [-0.35, 0.35].forEach((sideX) => {
      const base = new THREE.Mesh(seatBaseGeo, materials.interiorLeather);
      base.position.set(sideX, p.sillY + 0.25, rowZ);
      interiorGroup.add(base);

      const back = new THREE.Mesh(seatBackGeo, materials.interiorLeather);
      back.position.set(sideX, p.sillY + 0.52, rowZ - 0.17);
      back.rotation.x = -0.18;
      interiorGroup.add(back);

      const hr = new THREE.Mesh(headrestGeo, materials.interiorLeather);
      hr.position.set(sideX, p.sillY + 0.84, rowZ - 0.22);
      hr.rotation.x = -0.12;
      interiorGroup.add(hr);
    });
  });

  // Solid Cabin Floor Tub, Bulkhead & Rear Parcel Shelf so the interior is never hollow
  const cabinTubGeo = new THREE.BoxGeometry(
    p.halfWidth * 1.56,
    0.1,
    Math.abs(p.hoodEndZ - p.trunkEndZ) * 0.94
  );
  const parcelShelfGeo = new THREE.BoxGeometry(
    p.halfWidth * 1.48,
    0.12,
    0.65
  );
  disposablesGeo.push(cabinTubGeo, parcelShelfGeo);
  const cabinTub = new THREE.Mesh(cabinTubGeo, materials.interiorDash);
  cabinTub.position.set(0, p.sillY + 0.13, (p.hoodEndZ + p.trunkEndZ) * 0.5);
  interiorGroup.add(cabinTub);

  const parcelShelf = new THREE.Mesh(parcelShelfGeo, materials.interiorDash);
  parcelShelf.position.set(0, p.trunkY - 0.08, p.trunkEndZ + 0.34);
  interiorGroup.add(parcelShelf);

  registerExplodable(interiorGroup, new THREE.Vector3(0, 0.26, 0));

  // ==========================================================
  // 6. SCULPTED GREENHOUSE GLASS, SEALED ROOF + HEADLINER, A/B/C PILLARS
  // ==========================================================
  const cabinGroup = new THREE.Group();
  root.add(cabinGroup);

  const glassShellGeo = buildSculptedGlassShell(p);
  disposablesGeo.push(glassShellGeo);
  const glassMesh = new THREE.Mesh(glassShellGeo, materials.glass);
  glassMesh.renderOrder = 5;
  cabinGroup.add(glassMesh);

  // Solid Painted Roof Cap + Dark Underside Headliner (closes roof 100% cleanly)
  const roofGeo = buildRoofPanelGeometry(p);
  const headlinerGeo = new THREE.BoxGeometry(
    p.cabinHalfWidth * 1.78,
    0.032,
    Math.abs(p.roofFrontZ - p.roofRearZ) + 0.04
  );
  disposablesGeo.push(roofGeo, headlinerGeo);

  const roofMesh = new THREE.Mesh(roofGeo, materials.bodyPaint);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  cabinGroup.add(roofMesh);

  const headlinerMesh = new THREE.Mesh(headlinerGeo, materials.interiorDash);
  headlinerMesh.position.set(
    0,
    p.roofHeight - 0.025,
    (p.roofFrontZ + p.roofRearZ) * 0.5
  );
  cabinGroup.add(headlinerMesh);

  // Painted C-Pillars carrying seamless diagonal livery stripes!
  const leftCGeo = buildPaintedCPillarFlank(p, 'left');
  const rightCGeo = buildPaintedCPillarFlank(p, 'right');
  disposablesGeo.push(leftCGeo, rightCGeo);
  cabinGroup.add(new THREE.Mesh(leftCGeo, leftLiveryMat));
  cabinGroup.add(new THREE.Mesh(rightCGeo, rightLiveryMat));

  // Painted A-Pillars, Roof Side Cant Rails, Contoured Gloss-Black B-Pillars & Chrome Window Molding
  [-1, 1].forEach((side) => {
    const zB = -0.14;
    const { beltY: bBelt, maxW: bW } = sampleStation(zB, p);
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * bW * 0.878, bBelt - 0.005, zB),
      new THREE.Vector3(
        side * ((bW * 0.878 + p.cabinHalfWidth * 0.915) * 0.5),
        (bBelt + p.roofHeight - 0.02) * 0.52,
        zB
      ),
      new THREE.Vector3(side * p.cabinHalfWidth * 0.915, p.roofHeight - 0.025, zB),
    ]);
    const bPillarGeo = new THREE.TubeGeometry(bCurve, 10, 0.036, 8, false);
    bPillarGeo.scale(0.55, 1, 1.75);
    disposablesGeo.push(bPillarGeo);
    cabinGroup.add(new THREE.Mesh(bPillarGeo, materials.lowerCladding));

    // Solid Painted A-Pillar connecting hood cowl directly into the roof panel
    const aPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * p.halfWidth * 0.88, p.hoodRearY - 0.01, p.hoodEndZ + 0.04),
      new THREE.Vector3(
        side * ((p.halfWidth * 0.88 + p.cabinHalfWidth * 0.95) * 0.5),
        (p.hoodRearY + p.roofHeight) * 0.5,
        (p.hoodEndZ + p.roofFrontZ) * 0.5
      ),
      new THREE.Vector3(side * p.cabinHalfWidth * 0.95, p.roofHeight + 0.002, p.roofFrontZ + 0.02),
    ]);
    const aPillarGeo = new THREE.TubeGeometry(aPillarCurve, 14, 0.036, 8, false);
    disposablesGeo.push(aPillarGeo);
    cabinGroup.add(new THREE.Mesh(aPillarGeo, materials.bodyPaint));

    // Solid Painted Roof Cant Rail bridging A-pillar to C-pillar along roof edge
    const cantCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * p.cabinHalfWidth * 0.95, p.roofHeight, p.roofFrontZ + 0.04),
      new THREE.Vector3(
        side * p.cabinHalfWidth * 0.955,
        p.roofHeight + 0.018,
        (p.roofFrontZ + p.roofRearZ) * 0.5
      ),
      new THREE.Vector3(side * p.cabinHalfWidth * 0.95, p.roofHeight, p.roofRearZ - 0.04),
    ]);
    const cantGeo = new THREE.TubeGeometry(cantCurve, 16, 0.032, 8, false);
    disposablesGeo.push(cantGeo);
    cabinGroup.add(new THREE.Mesh(cantGeo, materials.bodyPaint));

    // Gloss-black ceramic window perimeter surround (windshield & rear backlight frit border)
    const fritFrontCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * p.halfWidth * 0.87, p.hoodRearY - 0.006, p.hoodEndZ + 0.05),
      new THREE.Vector3(side * p.cabinHalfWidth * 0.925, p.roofHeight - 0.014, p.roofFrontZ + 0.03),
    ]);
    const fritFrontGeo = new THREE.TubeGeometry(fritFrontCurve, 12, 0.022, 6, false);
    disposablesGeo.push(fritFrontGeo);
    cabinGroup.add(new THREE.Mesh(fritFrontGeo, materials.glossBlackTrim));

    // Chrome upper window arch trim using TubeGeometry
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * p.halfWidth * 0.885, p.hoodRearY + 0.018, p.hoodEndZ + 0.02),
      new THREE.Vector3(side * p.cabinHalfWidth * 0.945, p.roofHeight - 0.014, p.roofFrontZ),
      new THREE.Vector3(side * p.cabinHalfWidth * 0.945, p.roofHeight - 0.014, p.roofRearZ + 0.12),
      new THREE.Vector3(side * p.halfWidth * 0.885, p.trunkY + 0.045, p.trunkEndZ + 0.34),
    ]);
    const trimGeo = new THREE.TubeGeometry(archCurve, 28, 0.013, 8, false);
    disposablesGeo.push(trimGeo);
    const trimMesh = new THREE.Mesh(trimGeo, materials.chromeTrim);
    cabinGroup.add(trimMesh);

    // Lower horizontal chrome window beltline trim
    const beltCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * p.halfWidth * 0.895, p.hoodRearY + 0.004, p.hoodEndZ - 0.04),
      new THREE.Vector3(side * p.halfWidth * 0.895, p.trunkY + 0.012, p.trunkEndZ + 0.32),
    ]);
    const beltGeo = new THREE.TubeGeometry(beltCurve, 12, 0.011, 6, false);
    disposablesGeo.push(beltGeo);
    cabinGroup.add(new THREE.Mesh(beltGeo, materials.chromeTrim));
  });

  // Matte-black cowl panel bridging hood rear seam to windshield base
  const cowlGeo = new THREE.BoxGeometry(p.halfWidth * 1.62, 0.04, 0.15);
  disposablesGeo.push(cowlGeo);
  const cowlPanel = new THREE.Mesh(cowlGeo, materials.glossBlackTrim);
  cowlPanel.position.set(0, p.hoodRearY + 0.004, p.hoodEndZ + 0.04);
  cabinGroup.add(cowlPanel);

  // Twin Windshield Wiper Blades at Cowl
  const wiperGeo = new THREE.BoxGeometry(0.46, 0.013, 0.02);
  disposablesGeo.push(wiperGeo);
  [-0.28, 0.22].forEach((wx) => {
    const wiper = new THREE.Mesh(wiperGeo, materials.lowerCladding);
    wiper.position.set(wx, p.hoodRearY + 0.03, p.hoodEndZ + 0.05);
    wiper.rotation.y = -0.18;
    cabinGroup.add(wiper);
  });

  // Body-color Shark-Fin Antenna at rear roof
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.11, 0);
  finShape.lineTo(0.11, 0);
  finShape.lineTo(-0.06, 0.07);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
  });
  finGeo.translate(0, 0, -0.016);
  finGeo.rotateY(-Math.PI / 2);
  disposablesGeo.push(finGeo);
  const sharkFin = new THREE.Mesh(finGeo, materials.bodyPaint);
  sharkFin.position.set(0, p.roofHeight + 0.015, p.roofRearZ + 0.24);
  cabinGroup.add(sharkFin);

  addHitbox(
    'cabin-safety',
    [p.cabinHalfWidth * 2, p.roofHeight - p.hoodRearY + 0.1, Math.abs(p.hoodEndZ - p.trunkEndZ) * 0.8],
    [0, (p.roofHeight + p.hoodRearY) / 2, (p.hoodEndZ + p.trunkEndZ) / 2],
    cabinGroup
  );
  registerExplodable(cabinGroup, new THREE.Vector3(0, 0.68, 0));

  // ==========================================================
  // 7. TAPERED TRAPEZOIDAL KAKAO T ROOF BEACON (갓등) WITH "빈차" LED
  // ==========================================================
  const roofSignGroup = new THREE.Group();
  roofSignGroup.position.set(0, p.roofHeight + 0.054, p.roofFrontZ - 0.16);
  root.add(roofSignGroup);

  let activeLedTex = createRoofSignTexture(variant, 'idle', maxAnisotropy);
  const roofSideTex = createRoofSideLogoTexture(maxAnisotropy);
  disposablesTex.push(roofSideTex);

  const roofFrontMat = new THREE.MeshStandardMaterial({
    map: activeLedTex,
    emissiveMap: activeLedTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.05,
    roughness: 0.18,
  });
  const roofSideMat = new THREE.MeshStandardMaterial({
    map: roofSideTex,
    emissiveMap: roofSideTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.65,
    roughness: 0.22,
  });
  disposablesMat.push(roofFrontMat, roofSideMat);

  if (p.hasRoofCap) {
    const baseW = variant === 'venti' ? 0.64 : 0.54;
    const baseGeo = new THREE.BoxGeometry(baseW, 0.02, 0.19);
    disposablesGeo.push(baseGeo);
    const baseMesh = new THREE.Mesh(baseGeo, materials.glossBlackTrim);
    baseMesh.position.y = 0.01;
    roofSignGroup.add(baseMesh);

    // Tapered Trapezoid Prism with exact 0..1 UVs matching Reference Images 1, 2, 3
    const capGeo = new THREE.BoxGeometry(variant === 'venti' ? 0.6 : 0.51, 0.142, 0.165);
    const posAttr = capGeo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < posAttr.count; vi++) {
      const py = posAttr.getY(vi);
      if (py > 0) {
        posAttr.setX(vi, posAttr.getX(vi) * 0.86);
        posAttr.setZ(vi, posAttr.getZ(vi) * 0.68);
      }
    }
    capGeo.computeVertexNormals();
    disposablesGeo.push(capGeo);

    const capMaterials = [
      roofSideMat, // +X side
      roofSideMat, // -X side
      materials.roofBeaconLed, // +Y top
      materials.lowerCladding, // -Y bottom
      roofFrontMat, // +Z front ("빈차 | kakaoT / VENTI / BLACK")
      roofFrontMat, // -Z back ("빈차 | kakaoT / VENTI / BLACK")
    ];
    const capMesh = new THREE.Mesh(capGeo, capMaterials);
    capMesh.position.y = 0.02 + 0.071;
    capMesh.castShadow = true;
    roofSignGroup.add(capMesh);
  }

  addHitbox('roof-ai', [0.8, 0.4, 0.55], [0, 0.12, 0], roofSignGroup);
  registerExplodable(roofSignGroup, new THREE.Vector3(0, 1.12, 0));

  // ==========================================================
  // 8. FOUR DIAMOND-CUT WHEEL ASSEMBLIES (Tucked flush inside fender arch)
  // ==========================================================
  const wheelConfigs = [
    { x: p.halfWidth - 0.145, z: p.frontAxleZ, isLeft: true, isFront: true },
    { x: -(p.halfWidth - 0.145), z: p.frontAxleZ, isLeft: false, isFront: true },
    { x: p.halfWidth - 0.145, z: p.rearAxleZ, isLeft: true, isFront: false },
    { x: -(p.halfWidth - 0.145), z: p.rearAxleZ, isLeft: false, isFront: false },
  ];

  wheelConfigs.forEach((wc) => {
    const steerGroup = new THREE.Group();
    steerGroup.position.set(wc.x, p.wheelRadius, wc.z);
    root.add(steerGroup);

    const spinGroup = createDetailedWheelAssembly(
      p,
      materials,
      wc.isLeft,
      disposablesGeo
    );
    steerGroup.add(spinGroup);

    wheelSpinGroups.push(spinGroup);
    if (wc.isFront) {
      frontSteerGroups.push(steerGroup);
    }

    addHitbox(
      'wheels-chassis',
      [0.36, p.wheelRadius * 2.1, p.wheelRadius * 2.1],
      [0, 0, 0],
      steerGroup
    );
    registerExplodable(
      steerGroup,
      new THREE.Vector3(wc.isLeft ? 0.56 : -0.56, 0, 0)
    );
  });

  registerExplodable(bodyGroup, new THREE.Vector3(0, 0.08, 0));

  return {
    root,
    wheelSpinGroups,
    frontSteerGroups,
    roofBeaconMat: materials.roofBeaconLed,
    windshieldLedMat: roofFrontMat,
    leftLiveryMat,
    rightLiveryMat,
    explodableParts,
    hitboxMeshes,
    updateLedStatus: (status: DispatchStatus, maxAni: number) => {
      const nextTex = createRoofSignTexture(variant, status, maxAni);
      roofFrontMat.map = nextTex;
      roofFrontMat.emissiveMap = nextTex;
      roofFrontMat.needsUpdate = true;
      activeLedTex.dispose();
      activeLedTex = nextTex;
    },
    updateLiveryPaint: (
      nextVariant: TaxiModelType,
      nextPaintId: PaintFinishId,
      maxAni: number
    ) => {
      const spec = PAINT_FINISHES[nextPaintId];
      const nextLeft = createSideLiveryTexture(
        nextVariant,
        spec.hex,
        maxAni,
        'left'
      );
      const nextRight = createSideLiveryTexture(
        nextVariant,
        spec.hex,
        maxAni,
        'right'
      );

      leftLiveryMat.map = nextLeft;
      leftLiveryMat.metalness = spec.metalness;
      leftLiveryMat.roughness = spec.roughness;
      leftLiveryMat.clearcoat = spec.clearcoat;
      leftLiveryMat.needsUpdate = true;

      rightLiveryMat.map = nextRight;
      rightLiveryMat.metalness = spec.metalness;
      rightLiveryMat.roughness = spec.roughness;
      rightLiveryMat.clearcoat = spec.clearcoat;
      rightLiveryMat.needsUpdate = true;

      leftLiveryTex.dispose();
      rightLiveryTex.dispose();
      leftLiveryTex = nextLeft;
      rightLiveryTex = nextRight;
    },
    dispose: () => {
      disposablesGeo.forEach((g) => g.dispose());
      disposablesMat.forEach((m) => m.dispose());
      disposablesTex.forEach((t) => t.dispose());
      leftLiveryTex.dispose();
      rightLiveryTex.dispose();
      activeLedTex.dispose();
    },
  };
}
