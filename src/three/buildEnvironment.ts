import * as THREE from 'three';
import {
  createAsphaltRoadTexture,
  createBuildingFacadeTexture,
  createTurntableFloorTexture,
} from './textures';
import { SceneEnvironmentMode } from '../types/taxi';

export interface EnvironmentRig {
  group: THREE.Group;
  roadTexture: THREE.CanvasTexture;
  turntableGroup: THREE.Group;
  cityBuildings: THREE.InstancedMesh;
  streetLightPoles: THREE.InstancedMesh;
  streetLightBulbs: THREE.InstancedMesh;
  radarGroup: THREE.Group;
  radarRingMat: THREE.MeshBasicMaterial;
  setMode: (mode: SceneEnvironmentMode, scene: THREE.Scene) => void;
  updateMotion: (
    dt: number,
    isDriving: boolean,
    dispatchActive: boolean,
    elapsed: number
  ) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();

export function buildEnvironment(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): EnvironmentRig {
  const group = new THREE.Group();
  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];
  const disposablesTex: THREE.Texture[] = [];

  // ==========================================================
  // 1. EXTENDED URBAN GROUND & ASPHALT AVENUE (Zero Boxed Void)
  // ==========================================================
  const roadTex = createAsphaltRoadTexture(maxAnisotropy);
  disposablesTex.push(roadTex);

  const groundGeo = new THREE.PlaneGeometry(180, 180);
  groundGeo.rotateX(-Math.PI / 2);
  disposablesGeo.push(groundGeo);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x10131a,
    roughness: 0.9,
    metalness: 0.08,
  });
  disposablesMat.push(groundMat);
  const groundPlane = new THREE.Mesh(groundGeo, groundMat);
  groundPlane.position.y = -0.025;
  groundPlane.receiveShadow = !isSoftwareGl;
  group.add(groundPlane);

  // Main Avenue Strip (offset +0.01 above ground to prevent Z-fighting)
  const roadGeo = new THREE.PlaneGeometry(10.5, 160);
  roadGeo.rotateX(-Math.PI / 2);
  disposablesGeo.push(roadGeo);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.72,
    metalness: 0.14,
  });
  disposablesMat.push(roadMat);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.y = -0.004;
  roadMesh.receiveShadow = !isSoftwareGl;
  group.add(roadMesh);

  // Sidewalk Curbs (Left & Right)
  const curbGeo = new THREE.BoxGeometry(0.35, 0.09, 160);
  disposablesGeo.push(curbGeo);
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x262b38,
    roughness: 0.85,
    metalness: 0.1,
  });
  disposablesMat.push(curbMat);
  [-5.42, 5.42].forEach((x) => {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(x, 0.02, 0);
    curb.receiveShadow = !isSoftwareGl;
    group.add(curb);
  });

  // ==========================================================
  // 2. STUDIO TURNTABLE PLINTH WITH ARCHITECTURAL SCALE MARKINGS
  // ==========================================================
  const turntableGroup = new THREE.Group();
  group.add(turntableGroup);

  const plinthGeo = new THREE.CylinderGeometry(3.45, 3.68, 0.045, 64);
  disposablesGeo.push(plinthGeo);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.36,
    metalness: 0.65,
  });
  disposablesMat.push(plinthMat);
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.y = -0.024;
  plinthMesh.receiveShadow = !isSoftwareGl;
  turntableGroup.add(plinthMesh);

  const floorTex = createTurntableFloorTexture(maxAnisotropy);
  disposablesTex.push(floorTex);
  const dialGeo = new THREE.CircleGeometry(3.42, 64);
  dialGeo.rotateX(-Math.PI / 2);
  disposablesGeo.push(dialGeo);
  const dialMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.24,
    metalness: 0.58,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposablesMat.push(dialMat);
  const dialMesh = new THREE.Mesh(dialGeo, dialMat);
  dialMesh.position.y = 0.001;
  dialMesh.receiveShadow = !isSoftwareGl;
  turntableGroup.add(dialMesh);

  const ringGeo = new THREE.RingGeometry(3.38, 3.46, 64);
  ringGeo.rotateX(-Math.PI / 2);
  disposablesGeo.push(ringGeo);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfee500,
    emissive: 0xfee500,
    emissiveIntensity: 1.25,
    roughness: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposablesMat.push(ringMat);
  const plinthRing = new THREE.Mesh(ringGeo, ringMat);
  plinthRing.position.y = 0.002;
  turntableGroup.add(plinthRing);

  // Studio Showroom Vertical Light Halo Arc behind plinth for unmistakable car silhouette contrast
  const haloArcGeo = new THREE.TorusGeometry(4.2, 0.032, 12, 64, Math.PI * 0.92);
  disposablesGeo.push(haloArcGeo);
  const haloArcMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfee500,
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });
  disposablesMat.push(haloArcMat);
  const haloArc = new THREE.Mesh(haloArcGeo, haloArcMat);
  haloArc.position.set(-2.3, 0.25, -2.5);
  haloArc.rotation.y = Math.PI * 0.24;
  haloArc.rotation.z = Math.PI * 0.04;
  turntableGroup.add(haloArc);

  // Subtle curved studio backdrop screen behind arc for depth separation
  const cycGeo = new THREE.CylinderGeometry(8.5, 8.5, 5.2, 32, 1, true, Math.PI * 0.72, Math.PI * 0.68);
  disposablesGeo.push(cycGeo);
  const cycMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e2b,
    roughness: 0.88,
    metalness: 0.08,
    side: THREE.BackSide,
  });
  disposablesMat.push(cycMat);
  const cycWall = new THREE.Mesh(cycGeo, cycMat);
  cycWall.position.y = 2.5;
  turntableGroup.add(cycWall);

  // ==========================================================
  // 3. AI DISPATCH RADAR PULSE RINGS
  // ==========================================================
  const radarGroup = new THREE.Group();
  radarGroup.position.y = 0.008;
  radarGroup.visible = false;
  group.add(radarGroup);

  const radarGeo = new THREE.RingGeometry(2.6, 2.75, 64);
  radarGeo.rotateX(-Math.PI / 2);
  disposablesGeo.push(radarGeo);
  const radarRingMat = new THREE.MeshBasicMaterial({
    color: 0xfee500,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposablesMat.push(radarRingMat);
  const radarMesh = new THREE.Mesh(radarGeo, radarRingMat);
  radarGroup.add(radarMesh);

  // ==========================================================
  // 4. INSTANCED SEOUL SKYLINE TOWERS & STREET LAMPS
  // ==========================================================
  const buildingCount = 44;
  const facadeTex = createBuildingFacadeTexture(maxAnisotropy);
  disposablesTex.push(facadeTex);

  const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
  disposablesGeo.push(buildingGeo);
  const buildingMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    emissiveMap: facadeTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.35,
    roughness: 0.55,
    metalness: 0.35,
  });
  disposablesMat.push(buildingMat);

  const cityBuildings = new THREE.InstancedMesh(
    buildingGeo,
    buildingMat,
    buildingCount
  );
  cityBuildings.frustumCulled = false;

  interface BuildingSlot {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
  }
  const buildingSlots: BuildingSlot[] = [];

  for (let i = 0; i < buildingCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const rowIdx = Math.floor(i / 2);
    const z = -66 + rowIdx * 6.4 + ((i * 19) % 3);
    const x = side * (11.5 + ((i * 7) % 10));
    const w = 4.2 + ((i * 13) % 4);
    const d = 4.2 + ((i * 11) % 4);
    const h = 9 + ((i * 23) % 24);
    buildingSlots.push({ x, z, w, h, d });

    _dummy.position.set(x, h / 2 - 0.05, z);
    _dummy.scale.set(w, h, d);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    cityBuildings.setMatrixAt(i, _dummy.matrix);
  }
  cityBuildings.instanceMatrix.needsUpdate = true;
  cityBuildings.computeBoundingSphere();
  group.add(cityBuildings);

  // Street Light Poles (InstancedMesh)
  const lampCount = 24;
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.085, 4.8, 10);
  const bulbGeo = new THREE.BoxGeometry(0.55, 0.08, 0.22);
  disposablesGeo.push(poleGeo, bulbGeo);

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.32,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff7ed,
    emissive: 0xfde68a,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  disposablesMat.push(poleMat, bulbMat);

  const streetLightPoles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
  const streetLightBulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCount);
  streetLightPoles.frustumCulled = false;
  streetLightBulbs.frustumCulled = false;

  const lampSlots: Array<{ x: number; z: number; side: number }> = [];
  for (let i = 0; i < lampCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = -66 + Math.floor(i / 2) * 12;
    const x = side * 5.65;
    lampSlots.push({ x, z, side });

    _dummy.position.set(x, 2.4, z);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    streetLightPoles.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(x - side * 0.32, 4.78, z);
    _dummy.updateMatrix();
    streetLightBulbs.setMatrixAt(i, _dummy.matrix);
  }
  streetLightPoles.instanceMatrix.needsUpdate = true;
  streetLightBulbs.instanceMatrix.needsUpdate = true;
  streetLightPoles.computeBoundingSphere();
  streetLightBulbs.computeBoundingSphere();
  group.add(streetLightPoles);
  group.add(streetLightBulbs);

  const updateInstancesForZShift = () => {
    for (let i = 0; i < buildingCount; i++) {
      const s = buildingSlots[i];
      _dummy.position.set(s.x, s.h / 2 - 0.05, s.z);
      _dummy.scale.set(s.w, s.h, s.d);
      _dummy.updateMatrix();
      cityBuildings.setMatrixAt(i, _dummy.matrix);
    }
    cityBuildings.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < lampCount; i++) {
      const l = lampSlots[i];
      _dummy.position.set(l.x, 2.4, l.z);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      streetLightPoles.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(l.x - l.side * 0.32, 4.78, l.z);
      _dummy.updateMatrix();
      streetLightBulbs.setMatrixAt(i, _dummy.matrix);
    }
    streetLightPoles.instanceMatrix.needsUpdate = true;
    streetLightBulbs.instanceMatrix.needsUpdate = true;
  };

  return {
    group,
    roadTexture: roadTex,
    turntableGroup,
    cityBuildings,
    streetLightPoles,
    streetLightBulbs,
    radarGroup,
    radarRingMat,
    setMode: (mode: SceneEnvironmentMode, scene: THREE.Scene) => {
      if (mode === 'studio') {
        const bg = new THREE.Color(0x131620);
        scene.background = bg;
        scene.fog = new THREE.FogExp2(0x131620, 0.022);
        turntableGroup.visible = true;
        cityBuildings.visible = false;
        streetLightPoles.visible = false;
        streetLightBulbs.visible = false;
        roadMesh.visible = false;
        groundMat.color.setHex(0x10131c);
      } else if (mode === 'seoul-night') {
        const bg = new THREE.Color(0x0b0f19);
        scene.background = bg;
        scene.fog = new THREE.FogExp2(0x0b0f19, 0.017);
        turntableGroup.visible = false;
        cityBuildings.visible = true;
        streetLightPoles.visible = true;
        streetLightBulbs.visible = true;
        roadMesh.visible = true;
        buildingMat.emissiveIntensity = 0.68;
        bulbMat.emissiveIntensity = 2.1;
        groundMat.color.setHex(0x0e121c);
      } else {
        // Daylight Gangnam
        const bg = new THREE.Color(0xc7d7ec);
        scene.background = bg;
        scene.fog = new THREE.FogExp2(0xc7d7ec, 0.013);
        turntableGroup.visible = false;
        cityBuildings.visible = true;
        streetLightPoles.visible = true;
        streetLightBulbs.visible = true;
        roadMesh.visible = true;
        buildingMat.emissiveIntensity = 0.05;
        bulbMat.emissiveIntensity = 0.15;
        groundMat.color.setHex(0x4b5563);
      }
    },
    updateMotion: (
      dt: number,
      isDriving: boolean,
      dispatchActive: boolean,
      elapsed: number
    ) => {
      if (isDriving) {
        const speed = 13.5; // m/s (~48 km/h urban cruise)
        // Scroll road texture cleanly backwards (-Z)
        roadTex.offset.y -= (speed * dt) / 11.4;

        // Scroll buildings & street lamps backward and wrap seamlessly
        for (let i = 0; i < buildingCount; i++) {
          buildingSlots[i].z -= speed * dt;
          if (buildingSlots[i].z < -72) buildingSlots[i].z += 144;
        }
        for (let i = 0; i < lampCount; i++) {
          lampSlots[i].z -= speed * dt;
          if (lampSlots[i].z < -72) lampSlots[i].z += 144;
        }
        updateInstancesForZShift();
      }

      if (dispatchActive) {
        radarGroup.visible = true;
        const cycle = (elapsed * 0.85) % 1;
        const scale = 0.85 + cycle * 0.95;
        radarGroup.scale.set(scale, 1, scale);
        radarRingMat.opacity = Math.max(0, (1 - cycle) * 0.78);
      } else {
        radarGroup.visible = false;
      }
    },
    dispose: () => {
      disposablesGeo.forEach((g) => g.dispose());
      disposablesMat.forEach((m) => m.dispose());
      disposablesTex.forEach((t) => t.dispose());
    },
  };
}
