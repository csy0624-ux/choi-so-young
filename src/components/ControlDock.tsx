import { useState } from 'react';
import {
  Camera,
  CarFront,
  ChevronDown,
  ChevronUp,
  Layers,
  Navigation,
  Play,
  RotateCw,
  Square,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  DispatchStatus,
  PAINT_FINISHES,
  PaintFinishId,
  SceneEnvironmentMode,
  TAXI_LINEUP,
  TaxiModelType,
} from '../types/taxi';

type DockTab = 'lineup' | 'finish' | 'stage';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  modelType: TaxiModelType;
  onSelectModel: (model: TaxiModelType) => void;
  paintId: PaintFinishId;
  onSelectPaint: (paint: PaintFinishId) => void;
  environmentMode: SceneEnvironmentMode;
  onSelectEnvironment: (mode: SceneEnvironmentMode) => void;
  explodeFactor: number;
  onChangeExplode: (val: number) => void;
  isDriving: boolean;
  onToggleDriving: () => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  activeCameraPreset: CameraPresetId;
  onSelectCameraPreset: (preset: CameraPresetId) => void;
  dispatchStatus: DispatchStatus;
  onTriggerDispatch: () => void;
}

export default function ControlDock({
  collapsed,
  onToggleCollapse,
  modelType,
  onSelectModel,
  paintId,
  onSelectPaint,
  environmentMode,
  onSelectEnvironment,
  explodeFactor,
  onChangeExplode,
  isDriving,
  onToggleDriving,
  autoRotate,
  onToggleAutoRotate,
  activeCameraPreset,
  onSelectCameraPreset,
  dispatchStatus,
  onTriggerDispatch,
}: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('lineup');
  const currentSpec = TAXI_LINEUP[modelType];

  const dispatchLabel =
    dispatchStatus === 'idle'
      ? `할인 적용 ₩${currentSpec.discountedFare.toLocaleString()} 호출`
      : dispatchStatus === 'searching'
        ? 'AI 최적 차량 탐색 중...'
        : dispatchStatus === 'dispatched'
          ? `배차 완료 · ${currentSpec.etaText}`
          : '차량 도착 완료 · 초기화';

  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(920px,94vw)] transition-transform duration-300 ease-out ${
        collapsed ? 'translate-y-[calc(100%-24px)]' : 'translate-y-0'
      }`}
    >
      {/* Collapse / Expand Handle */}
      <div className="flex justify-center mb-1.5">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="bg-[#181b24]/95 hover:bg-[#222736] text-slate-300 hover:text-white border border-white/15 px-3.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-[#FEE500]" />
              <span>컨트롤 열기 (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-[#FEE500]" />
              <span>컨트롤 접기 (H)</span>
            </>
          )}
        </button>
      </div>

      {/* Main Unified Dock */}
      <div className="bg-[#161922]/95 border border-white/12 rounded-2xl shadow-2xl p-2.5 sm:p-3 text-white">
        {/* Top Row: Tabs + Dispatch Action */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
          {/* Dock Tabs */}
          <div className="flex items-center gap-1 bg-[#0f1118] p-1 rounded-lg border border-white/8">
            <button
              type="button"
              onClick={() => setActiveTab('lineup')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'lineup'
                  ? 'bg-[#252a38] text-[#FEE500]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CarFront className="w-3.5 h-3.5" />
              <span>차종</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('finish')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'finish'
                  ? 'bg-[#252a38] text-[#FEE500]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>도장 · 분해</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stage')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'stage'
                  ? 'bg-[#252a38] text-[#FEE500]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>뷰 · 주행</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onTriggerDispatch}
            className={`ml-auto px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              dispatchStatus === 'idle'
                ? 'bg-[#FEE500] hover:bg-[#e5ce00] text-[#191919]'
                : dispatchStatus === 'searching'
                  ? 'bg-amber-400 text-[#191919]'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span className="font-display-num">{dispatchLabel}</span>
          </button>
        </div>

        {/* Bottom Row: Active Tab Controls */}
        <div className="pt-2.5">
          {activeTab === 'lineup' && (
            <div className="grid grid-cols-3 gap-2">
              {(['standard', 'venti', 'black'] as TaxiModelType[]).map((id) => {
                const spec = TAXI_LINEUP[id];
                const selected = modelType === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectModel(id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#232836] border-[#FEE500]'
                        : 'bg-[#11141c] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <span
                      className={`text-xs sm:text-sm font-extrabold whitespace-nowrap ${
                        selected ? 'text-[#FEE500]' : 'text-white'
                      }`}
                    >
                      {spec.name}
                    </span>
                    <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                      <span className="hidden sm:inline text-[11px] font-display-num text-slate-500 line-through">
                        ₩{spec.baseFare.toLocaleString()}
                      </span>
                      <span className="text-xs sm:text-sm font-display-num font-extrabold text-[#3ce085]">
                        ₩{spec.discountedFare.toLocaleString()}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'finish' && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              {/* Paint Swatches */}
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-300 whitespace-nowrap shrink-0">
                  외장 컬러
                </span>
                <div className="flex items-center gap-2">
                  {(Object.keys(PAINT_FINISHES) as PaintFinishId[]).map(
                    (id) => {
                      const finish = PAINT_FINISHES[id];
                      const active = paintId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectPaint(id)}
                          title={finish.label}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'border-[#FEE500] bg-[#252a38] text-white'
                              : 'border-white/10 bg-[#11141c] text-slate-400 hover:text-white'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-white/25 shrink-0"
                            style={{ backgroundColor: finish.hex }}
                          />
                          <span className="hidden md:inline">{finish.label}</span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Exploded View Slider */}
              <div className="flex items-center gap-3 flex-1 max-w-sm">
                <span className="text-xs font-semibold text-slate-300 whitespace-nowrap shrink-0">
                  구조 분해
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(explodeFactor * 100)}
                  onChange={(e) =>
                    onChangeExplode(Number(e.target.value) / 100)
                  }
                  className="kakao-slider flex-1"
                  aria-label="3D 차량 구조 분해 슬라이더"
                />
                <span className="text-sm font-display-num font-extrabold text-[#FEE500] w-11 text-right shrink-0">
                  {Math.round(explodeFactor * 100)}%
                </span>
              </div>
            </div>
          )}

          {activeTab === 'stage' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Camera Presets */}
              <div className="flex items-center gap-1.5">
                {CAMERA_PRESETS.map((preset) => {
                  const active = activeCameraPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectCameraPreset(preset.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#FEE500] text-[#191919]'
                          : 'bg-[#11141c] text-slate-300 border border-white/10 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Stage Environment + Driving + Auto Rotate */}
              <div className="flex items-center gap-2 ml-auto">
                <div className="flex items-center gap-1 bg-[#11141c] p-1 rounded-lg border border-white/10">
                  {(
                    [
                      { id: 'studio', label: '쇼룸' },
                      { id: 'seoul-night', label: '심야 서울' },
                      { id: 'daylight', label: '낮 도심' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectEnvironment(m.id)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        environmentMode === m.id
                          ? 'bg-[#252a38] text-[#FEE500]'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onToggleDriving}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    isDriving
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-[#11141c] border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {isDriving ? (
                    <Square className="w-3 h-3 fill-current" />
                  ) : (
                    <Play className="w-3 h-3 fill-current" />
                  )}
                  <span>{isDriving ? '주행 정지' : '도로 주행'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAutoRotate}
                  title="자동 회전"
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                    autoRotate
                      ? 'bg-[#FEE500]/15 border-[#FEE500] text-[#FEE500]'
                      : 'bg-[#11141c] border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">회전</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
