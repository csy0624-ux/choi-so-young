import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { buildEnvironment, EnvironmentRig } from '../three/buildEnvironment';
import { buildTaxiModel, BuiltTaxiRig } from '../three/buildTaxiModel';
import { createTaxiMaterials, TaxiMaterialLibrary } from '../three/materials';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  DispatchStatus,
  HotspotPartId,
  PAINT_FINISHES,
  PaintFinishId,
  SceneEnvironmentMode,
  TaxiModelType,
} from '../types/taxi';

interface TaxiViewportProps {
  modelType: TaxiModelType;
  paintId: PaintFinishId;
  environmentMode: SceneEnvironmentMode;
  explodeFactor: number;
  isDriving: boolean;
  autoRotate: boolean;
  dispatchStatus: DispatchStatus;
  activeCameraPreset: CameraPresetId;
  cameraTriggerNonce: number;
  onSelectHotspot: (partId: HotspotPartId) => void;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _camTargetPos = new THREE.Vector3(3.85, 1.52, 4.05);
const _camTargetLook = new THREE.Vector3(0, 0.72, 0);
const _pointerNdc = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export default function TaxiViewport({
  modelType,
  paintId,
  environmentMode,
  explodeFactor,
  isDriving,
  autoRotate,
  dispatchStatus,
  activeCameraPreset,
  cameraTriggerNonce,
  onSelectHotspot,
}: TaxiViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Mutable state bridge so React prop updates never recreate the WebGL context
  const stateRef = useRef({
    modelType,
    paintId,
    environmentMode,
    explodeFactor,
    isDriving,
    autoRotate,
    dispatchStatus,
    activeCameraPreset,
    onSelectHotspot,
  });
  stateRef.current = {
    modelType,
    paintId,
    environmentMode,
    explodeFactor,
    isDriving,
    autoRotate,
    dispatchStatus,
    activeCameraPreset,
    onSelectHotspot,
  };

  const sceneApiRef = useRef<{
    rebuildTaxi: (nextModel: TaxiModelType, nextPaint: PaintFinishId) => void;
    updatePaint: (nextPaint: PaintFinishId) => void;
    updateEnvMode: (nextMode: SceneEnvironmentMode) => void;
    updateLedStatus: (status: DispatchStatus) => void;
    triggerCameraPreset: (presetId: CameraPresetId) => void;
    kickRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(
      8,
      renderer.capabilities.getMaxAnisotropy() || 1
    );

    const scene = new THREE.Scene();

    // Mandatory studio environment map on every device, enhanced with overhead automotive softbox strips
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const lightStripMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const stripGeo = new THREE.PlaneGeometry(9.0, 0.72);
    const strip1 = new THREE.Mesh(stripGeo, lightStripMat);
    strip1.position.set(0, 4.6, 0);
    strip1.rotation.x = Math.PI / 2;
    roomEnv.add(strip1);
    const strip2 = new THREE.Mesh(stripGeo, lightStripMat);
    strip2.position.set(3.9, 3.3, 0);
    strip2.rotation.y = -Math.PI / 2;
    strip2.rotation.x = 0.28;
    roomEnv.add(strip2);
    const strip3 = new THREE.Mesh(stripGeo, lightStripMat);
    strip3.position.set(-3.9, 3.3, 0);
    strip3.rotation.y = Math.PI / 2;
    strip3.rotation.x = 0.28;
    roomEnv.add(strip3);
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.035);
    scene.environment = envTarget.texture;
    stripGeo.dispose();
    lightStripMat.dispose();
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 180);
    camera.position.set(3.85, 1.52, 4.05);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.72, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.6;
    controls.maxDistance = 12.5;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.enablePan = false;
    controls.update();

    // Three-point Studio & Urban Lighting Rig (same intensities across GPU & SwiftShader)
    const hemiLight = new THREE.HemisphereLight(0xe0ecff, 0x1e293b, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff9eb, 2.65);
    keyLight.position.set(6.5, 9.5, 6.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 1.75);
    rimLight.position.set(-6.0, 4.5, -6.5);
    scene.add(rimLight);

    // Studio softbox highlights (skipped on software WebGL)
    let softboxTop: THREE.RectAreaLight | null = null;
    let softboxSide: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      softboxTop = new THREE.RectAreaLight(0xffffff, 2.5, 6.8, 2.2);
      softboxTop.position.set(0, 5.2, 0.2);
      softboxTop.lookAt(0, 0.7, 0);
      scene.add(softboxTop);

      softboxSide = new THREE.RectAreaLight(0xfef3c7, 1.5, 5.2, 1.6);
      softboxSide.position.set(-4.5, 2.0, 2.8);
      softboxSide.lookAt(0, 0.8, 0);
      scene.add(softboxSide);
    }

    // Build Environment
    const envRig: EnvironmentRig = buildEnvironment(maxAnisotropy, isSoftwareGl);
    scene.add(envRig.group);
    envRig.setMode(stateRef.current.environmentMode, scene);

    // Build Initial Taxi Model
    let currentMaterials: TaxiMaterialLibrary = createTaxiMaterials(
      stateRef.current.paintId,
      isSoftwareGl
    );
    let taxiRig: BuiltTaxiRig = buildTaxiModel(
      stateRef.current.modelType,
      stateRef.current.paintId,
      currentMaterials,
      maxAnisotropy,
      isSoftwareGl
    );
    scene.add(taxiRig.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Transition & Motion State
    let currentExplode = stateRef.current.explodeFactor;
    let cameraAnimating = false;
    let wheelAngle = 0;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    const startTime = lastTime;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min((now - lastTime) / 1000, 0.08);
        lastTime = now;
        const elapsed = (now - startTime) / 1000;
        const s = stateRef.current;

        // 1. Exploded-view exponential damping
        const targetExplode = s.explodeFactor;
        const explodeDelta = Math.abs(targetExplode - currentExplode);
        if (explodeDelta > 0.0005) {
          currentExplode = THREE.MathUtils.damp(
            currentExplode,
            targetExplode,
            7.5,
            dt
          );
          taxiRig.explodableParts.forEach((part) => {
            part.group.position
              .copy(part.basePos)
              .addScaledVector(part.explodeOffset, currentExplode);
          });
        } else if (currentExplode !== targetExplode) {
          currentExplode = targetExplode;
          taxiRig.explodableParts.forEach((part) => {
            part.group.position
              .copy(part.basePos)
              .addScaledVector(part.explodeOffset, currentExplode);
          });
        }

        // 2. Smooth Camera Preset Interpolation (cancelled on arrival or user drag)
        if (cameraAnimating) {
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            _camTargetPos.x,
            6.2,
            dt
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            _camTargetPos.y,
            6.2,
            dt
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            _camTargetPos.z,
            6.2,
            dt
          );

          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            _camTargetLook.x,
            6.2,
            dt
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            _camTargetLook.y,
            6.2,
            dt
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            _camTargetLook.z,
            6.2,
            dt
          );

          if (
            camera.position.distanceTo(_camTargetPos) < 0.025 &&
            controls.target.distanceTo(_camTargetLook) < 0.015
          ) {
            camera.position.copy(_camTargetPos);
            controls.target.copy(_camTargetLook);
            cameraAnimating = false;
          }
        }

        // 3. Driving & Wheel Spin + Subtle Body Suspension Motion
        const dispatchActive =
          s.dispatchStatus === 'searching' || s.dispatchStatus === 'dispatched';
        if (s.isDriving) {
          wheelAngle += dt * 16.5;
          taxiRig.wheelSpinGroups.forEach((w) => {
            w.rotation.x = wheelAngle;
          });
          // Gentle suspension micro-oscillation
          taxiRig.root.position.y = Math.sin(elapsed * 9.5) * 0.005;
        } else {
          taxiRig.root.position.y = THREE.MathUtils.damp(
            taxiRig.root.position.y,
            0,
            8,
            dt
          );
        }

        // 4. Roof Beacon Glow during AI Dispatch
        if (s.dispatchStatus === 'searching') {
          taxiRig.roofBeaconMat.emissiveIntensity =
            1.4 + Math.sin(elapsed * 10) * 0.7;
        } else if (s.dispatchStatus === 'dispatched') {
          taxiRig.roofBeaconMat.emissiveIntensity = 1.9;
        } else {
          taxiRig.roofBeaconMat.emissiveIntensity = 1.15;
        }

        // 5. Environment Motion (Scrolling Seoul road & radar pulse)
        envRig.updateMotion(dt, s.isDriving, dispatchActive, elapsed);

        // 6. Auto-rotate turntable
        if (s.autoRotate && !isSoftwareGl && !cameraAnimating) {
          controls.autoRotate = true;
          controls.autoRotateSpeed = 1.4;
        } else {
          controls.autoRotate = false;
        }

        const controlsChanged = controls.update();
        renderer.render(scene, camera);

        const needsNextFrame =
          s.isDriving ||
          dispatchActive ||
          (s.autoRotate && !isSoftwareGl) ||
          cameraAnimating ||
          explodeDelta > 0.0005 ||
          controlsChanged;

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsNextFrame) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    // Cancel camera preset transition immediately when user grabs OrbitControls
    const handleControlsStart = () => {
      cameraAnimating = false;
    };
    const handleControlsChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    // Raycasting on layer 1 for clickable taxi parts
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const updatePointerNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;
      updatePointerNdc(e);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(taxiRig.hitboxMeshes, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // Ignore orbit drags
      updatePointerNdc(e);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(taxiRig.hitboxMeshes, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.hotspotId as
          | HotspotPartId
          | undefined;
        if (partId) {
          stateRef.current.onSelectHotspot(partId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // WebGL Context Loss Safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored
    );

    // Resize Handling
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Expose Imperative Scene Updaters for Prop Sync
    sceneApiRef.current = {
      rebuildTaxi: (nextModel, nextPaint) => {
        scene.remove(taxiRig.root);
        taxiRig.dispose();
        currentMaterials.dispose();

        currentMaterials = createTaxiMaterials(nextPaint, isSoftwareGl);
        taxiRig = buildTaxiModel(
          nextModel,
          nextPaint,
          currentMaterials,
          maxAnisotropy,
          isSoftwareGl
        );
        taxiRig.updateLedStatus(stateRef.current.dispatchStatus, maxAnisotropy);
        taxiRig.explodableParts.forEach((part) => {
          part.group.position
            .copy(part.basePos)
            .addScaledVector(part.explodeOffset, currentExplode);
        });
        scene.add(taxiRig.root);
        requestRender();
      },
      updatePaint: (nextPaint) => {
        const spec = PAINT_FINISHES[nextPaint];
        currentMaterials.bodyPaint.color.set(spec.hex);
        currentMaterials.bodyPaint.metalness = spec.metalness;
        currentMaterials.bodyPaint.roughness = spec.roughness;
        currentMaterials.bodyPaint.clearcoat = spec.clearcoat;
        taxiRig.updateLiveryPaint(
          stateRef.current.modelType,
          nextPaint,
          maxAnisotropy
        );
        requestRender();
      },
      updateEnvMode: (nextMode) => {
        envRig.setMode(nextMode, scene);
        if (nextMode === 'daylight') {
          keyLight.intensity = 2.6;
          hemiLight.intensity = 1.15;
          rimLight.intensity = 0.85;
        } else if (nextMode === 'seoul-night') {
          keyLight.intensity = 1.9;
          hemiLight.intensity = 0.6;
          rimLight.intensity = 1.55;
        } else {
          keyLight.intensity = 2.4;
          hemiLight.intensity = 0.75;
          rimLight.intensity = 1.35;
        }
        requestRender();
      },
      updateLedStatus: (status) => {
        taxiRig.updateLedStatus(status, maxAnisotropy);
        requestRender();
      },
      triggerCameraPreset: (presetId) => {
        const preset = CAMERA_PRESETS.find((c) => c.id === presetId);
        if (!preset) return;
        _camTargetPos.set(...preset.position);
        _camTargetLook.set(...preset.target);
        cameraAnimating = true;
        requestRender();
      },
      kickRender: () => {
        lastTime = performance.now();
        requestRender();
      },
    };

    // Initial render
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );
      controls.dispose();
      taxiRig.dispose();
      currentMaterials.dispose();
      envRig.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, []);

  // Sync Model Type
  const prevModelRef = useRef(modelType);
  useEffect(() => {
    if (prevModelRef.current !== modelType) {
      prevModelRef.current = modelType;
      sceneApiRef.current?.rebuildTaxi(modelType, paintId);
    }
  }, [modelType, paintId]);

  // Sync Paint Finish
  const prevPaintRef = useRef(paintId);
  useEffect(() => {
    if (prevPaintRef.current !== paintId) {
      prevPaintRef.current = paintId;
      sceneApiRef.current?.updatePaint(paintId);
    }
  }, [paintId]);

  // Sync Environment Mode
  const prevEnvRef = useRef(environmentMode);
  useEffect(() => {
    if (prevEnvRef.current !== environmentMode) {
      prevEnvRef.current = environmentMode;
      sceneApiRef.current?.updateEnvMode(environmentMode);
    }
  }, [environmentMode]);

  // Sync Dispatch Status LED Sign
  const prevDispatchRef = useRef(dispatchStatus);
  useEffect(() => {
    if (prevDispatchRef.current !== dispatchStatus) {
      prevDispatchRef.current = dispatchStatus;
      sceneApiRef.current?.updateLedStatus(dispatchStatus);
      sceneApiRef.current?.kickRender();
    }
  }, [dispatchStatus]);

  // Sync Explode, Driving, AutoRotate kicks
  useEffect(() => {
    sceneApiRef.current?.kickRender();
  }, [explodeFactor, isDriving, autoRotate]);

  // Sync Camera Presets
  const firstCameraMount = useRef(true);
  useEffect(() => {
    if (firstCameraMount.current) {
      firstCameraMount.current = false;
      return;
    }
    sceneApiRef.current?.triggerCameraPreset(activeCameraPreset);
  }, [activeCameraPreset, cameraTriggerNonce]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#12141a] text-white p-6 text-center">
          <div className="max-w-sm space-y-2">
            <h2 className="text-lg font-bold text-[#FEE500]">
              3D 그래픽 컨텍스트 복구 중
            </h2>
            <p className="text-sm text-slate-300">
              브라우저 WebGL 가속을 다시 연결하고 있습니다. 잠시만 기다려 주세요.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
