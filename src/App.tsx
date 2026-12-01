import { useCallback, useEffect, useRef, useState } from 'react';
import ControlDock from './components/ControlDock';
import KakaoInfoModals from './components/KakaoInfoModals';
import TaxiDetailPanel from './components/TaxiDetailPanel';
import TaxiViewport from './components/TaxiViewport';
import TopBar, { ModalViewType } from './components/TopBar';
import {
  CameraPresetId,
  DispatchStatus,
  HotspotPartId,
  PaintFinishId,
  SceneEnvironmentMode,
  TAXI_LINEUP,
  TaxiModelType,
} from './types/taxi';

export default function App() {
  const [modelType, setModelType] = useState<TaxiModelType>('standard');
  const [paintId, setPaintId] = useState<PaintFinishId>('pearl-white');
  const [environmentMode, setEnvironmentMode] =
    useState<SceneEnvironmentMode>('studio');
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [isDriving, setIsDriving] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [activeCameraPreset, setActiveCameraPreset] =
    useState<CameraPresetId>('hero');
  const [cameraTriggerNonce, setCameraTriggerNonce] = useState(0);

  const [dispatchStatus, setDispatchStatus] = useState<DispatchStatus>('idle');
  const dispatchTimerRef = useRef<number | null>(null);

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activeModal, setActiveModal] = useState<ModalViewType>('none');
  const [selectedHotspot, setSelectedHotspot] = useState<HotspotPartId | null>(
    null
  );

  // Keyboard shortcut 'H' for Cinema / Zen Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setActiveModal('none');
        setSelectedHotspot(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      if (dispatchTimerRef.current !== null) {
        window.clearTimeout(dispatchTimerRef.current);
      }
    };
  }, []);

  const handleSelectModel = useCallback((nextModel: TaxiModelType) => {
    setModelType(nextModel);
    setPaintId(TAXI_LINEUP[nextModel].defaultPaint);
  }, []);

  const handleSelectCameraPreset = useCallback((preset: CameraPresetId) => {
    setActiveCameraPreset(preset);
    setCameraTriggerNonce((n) => n + 1);
  }, []);

  const handleToggleDriving = useCallback(() => {
    setIsDriving((prev) => {
      const next = !prev;
      if (next && environmentMode === 'studio') {
        setEnvironmentMode('seoul-night');
      }
      return next;
    });
  }, [environmentMode]);

  const handleSelectEnvironment = useCallback((mode: SceneEnvironmentMode) => {
    setEnvironmentMode(mode);
    if (mode === 'studio') {
      setIsDriving(false);
    }
  }, []);

  const handleTriggerDispatch = useCallback(() => {
    if (dispatchTimerRef.current !== null) {
      window.clearTimeout(dispatchTimerRef.current);
      dispatchTimerRef.current = null;
    }

    if (dispatchStatus === 'idle') {
      setDispatchStatus('searching');
      dispatchTimerRef.current = window.setTimeout(() => {
        setDispatchStatus('dispatched');
        dispatchTimerRef.current = window.setTimeout(() => {
          setDispatchStatus('arrived');
        }, 4500);
      }, 1800);
    } else {
      setDispatchStatus('idle');
    }
  }, [dispatchStatus]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#12141a]">
      <TopBar
        zenMode={dockCollapsed}
        onToggleZenMode={() => setDockCollapsed((prev) => !prev)}
        onOpenModal={setActiveModal}
      />

      {/* Unobstructed Full-Viewport 3D Scene */}
      <div className="w-full h-full pt-14">
        <TaxiViewport
          modelType={modelType}
          paintId={paintId}
          environmentMode={environmentMode}
          explodeFactor={explodeFactor}
          isDriving={isDriving}
          autoRotate={autoRotate}
          dispatchStatus={dispatchStatus}
          activeCameraPreset={activeCameraPreset}
          cameraTriggerNonce={cameraTriggerNonce}
          onSelectHotspot={setSelectedHotspot}
        />
      </div>

      {/* Minimal Top-Left Vehicle Name, Numeric Fare & At-a-Glance Discount */}
      {!dockCollapsed && activeModal === 'none' && (
        <div
          className={`fixed top-18 left-5 sm:left-7 z-20 pointer-events-none border-l-4 border-[#FEE500] pl-3.5 ${
            environmentMode === 'daylight' ? 'text-slate-900' : 'text-white'
          }`}
        >
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-none">
              카카오T{' '}
              <span
                className={
                  environmentMode === 'daylight'
                    ? 'text-amber-600'
                    : 'text-[#FEE500]'
                }
              >
                {TAXI_LINEUP[modelType].name}
              </span>
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#34d17a] text-[#04140a] whitespace-nowrap">
              첫 탑승 ₩3,000 할인
            </span>
          </div>
          <div className="flex items-baseline gap-2.5 mt-1.5">
            <span
              className={`font-display-num text-3xl sm:text-4xl font-black leading-none ${
                environmentMode === 'daylight'
                  ? 'text-slate-900'
                  : 'text-[#FEE500]'
              }`}
            >
              ₩{TAXI_LINEUP[modelType].discountedFare.toLocaleString()}
            </span>
            <span
              className={`font-display-num text-sm font-bold line-through ${
                environmentMode === 'daylight'
                  ? 'text-slate-500'
                  : 'text-slate-400'
              }`}
            >
              ₩{TAXI_LINEUP[modelType].baseFare.toLocaleString()}
            </span>
            <span
              className={`font-display-num text-xs font-semibold ${
                environmentMode === 'daylight'
                  ? 'text-slate-600'
                  : 'text-slate-300'
              }`}
            >
              · {TAXI_LINEUP[modelType].etaText}
            </span>
          </div>
        </div>
      )}

      {/* Prominent Right-Side Taxi Details & Interactive 3D Part Specs */}
      {!dockCollapsed && activeModal === 'none' && (
        <TaxiDetailPanel
          modelType={modelType}
          selectedHotspot={selectedHotspot}
          onSelectHotspot={setSelectedHotspot}
          onFocusCamera={handleSelectCameraPreset}
          onOpenFullSpecs={() => setActiveModal('specs')}
          dispatchStatus={dispatchStatus}
          onTriggerDispatch={handleTriggerDispatch}
          isDaylight={environmentMode === 'daylight'}
        />
      )}

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        modelType={modelType}
        onSelectModel={handleSelectModel}
        paintId={paintId}
        onSelectPaint={setPaintId}
        environmentMode={environmentMode}
        onSelectEnvironment={handleSelectEnvironment}
        explodeFactor={explodeFactor}
        onChangeExplode={setExplodeFactor}
        isDriving={isDriving}
        onToggleDriving={handleToggleDriving}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate((prev) => !prev)}
        activeCameraPreset={activeCameraPreset}
        onSelectCameraPreset={handleSelectCameraPreset}
        dispatchStatus={dispatchStatus}
        onTriggerDispatch={handleTriggerDispatch}
      />

      {/* Interactive Modals */}
      <KakaoInfoModals
        activeModal={activeModal}
        onCloseModal={() => setActiveModal('none')}
        onOpenCoupon={() => setActiveModal('coupon')}
        selectedModel={modelType}
        onSelectModel={handleSelectModel}
      />
    </main>
  );
}
