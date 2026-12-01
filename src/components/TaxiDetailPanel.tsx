import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Eye, Info } from 'lucide-react';
import {
  CameraPresetId,
  DispatchStatus,
  HOTSPOT_INFO,
  HotspotPartId,
  TAXI_LINEUP,
  TaxiModelType,
} from '../types/taxi';

interface TaxiDetailPanelProps {
  modelType: TaxiModelType;
  selectedHotspot: HotspotPartId | null;
  onSelectHotspot: (partId: HotspotPartId) => void;
  onFocusCamera: (preset: CameraPresetId) => void;
  onOpenFullSpecs: () => void;
  dispatchStatus: DispatchStatus;
  onTriggerDispatch: () => void;
  isDaylight: boolean;
}

const HOTSPOT_ORDER: HotspotPartId[] = [
  'roof-ai',
  'cabin-safety',
  'front-grille',
  'wheels-chassis',
  'trunk-plate',
];

interface SpringState {
  x: number;
  v: number;
  t: number;
  k: number;
  c: number;
}

function stepSpring(s: SpringState, dt: number) {
  const a = -s.k * (s.x - s.t) - s.c * s.v;
  s.v += a * dt;
  s.x += s.v * dt;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export default function TaxiDetailPanel({
  modelType,
  selectedHotspot,
  onSelectHotspot,
  onFocusCamera,
  onOpenFullSpecs,
  dispatchStatus,
  onTriggerDispatch,
  isDaylight,
}: TaxiDetailPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [useDiscountFare, setUseDiscountFare] = useState(true);

  useEffect(() => {
    if (selectedHotspot) {
      setExpanded(true);
    }
  }, [selectedHotspot]);

  const spec = TAXI_LINEUP[modelType];
  const activePartId: HotspotPartId = selectedHotspot ?? 'roof-ai';
  const activeHotspot = HOTSPOT_INFO[activePartId];
  const targetFare = useDiscountFare ? spec.discountedFare : spec.baseFare;

  // Refs for smooth Plan-Switch-inspired spring choreography
  const cardRef = useRef<HTMLElement | null>(null);
  const segRef = useRef<HTMLDivElement | null>(null);
  const btnDiscountRef = useRef<HTMLButtonElement | null>(null);
  const btnBaseRef = useRef<HTMLButtonElement | null>(null);
  const hlRef = useRef<HTMLSpanElement | null>(null);
  const saveBadgeRef = useRef<HTMLSpanElement | null>(null);
  const extraRowRef = useRef<HTMLLIElement | null>(null);
  const extraCheckRef = useRef<HTMLSpanElement | null>(null);
  const ctaRef = useRef<HTMLButtonElement | null>(null);
  const drumStripRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const sublineRef = useRef<HTMLDivElement | null>(null);

  // Rolling 5-digit display (e.g. 13,800)
  const digits = String(targetFare).padStart(5, '0').split('').map(Number);

  // Persistent spring states
  const springsRef = useRef<{
    hlL: SpringState;
    hlR: SpringState;
    save: SpringState;
    extra: SpringState;
    extraCk: SpringState;
    ctaW: SpringState;
    ctaPop: SpringState;
    digits: SpringState[];
    subY: SpringState;
    subOp: SpringState;
    firstInit: boolean;
  }>({
    hlL: { x: 4, v: 0, t: 4, k: 620, c: 36 },
    hlR: { x: 140, v: 0, t: 140, k: 190, c: 19 },
    save: { x: 1, v: 0, t: 1, k: 520, c: 16 },
    extra: { x: 1, v: 0, t: 1, k: 260, c: 24 },
    extraCk: { x: 1, v: 0, t: 1, k: 520, c: 16 },
    ctaW: { x: 1, v: 0, t: 1, k: 260, c: 24 },
    ctaPop: { x: 1, v: 0, t: 1, k: 520, c: 16 },
    digits: digits.map((d, i) => ({
      x: d,
      v: 0,
      t: d,
      k: 260,
      c: 22 + i * 2,
    })),
    subY: { x: 0, v: 0, t: 0, k: 420, c: 32 },
    subOp: { x: 1, v: 0, t: 1, k: 420, c: 32 },
    firstInit: true,
  });

  // Update spring targets whenever fare mode, model, or dispatch status changes
  useEffect(() => {
    const sp = springsRef.current;
    const targetBtn = useDiscountFare
      ? btnDiscountRef.current
      : btnBaseRef.current;
    if (targetBtn) {
      const l = targetBtn.offsetLeft;
      const r = l + targetBtn.offsetWidth;
      if (sp.firstInit) {
        sp.hlL.x = sp.hlL.t = l;
        sp.hlR.x = sp.hlR.t = r;
        sp.firstInit = false;
      } else {
        const movingRight = !useDiscountFare;
        sp.hlL.k = movingRight ? 190 : 620;
        sp.hlL.c = movingRight ? 19 : 36;
        sp.hlR.k = movingRight ? 620 : 190;
        sp.hlR.c = movingRight ? 36 : 19;
        sp.hlL.t = l;
        sp.hlR.t = r;
      }
    }

    sp.save.t = useDiscountFare ? 1 : 0;
    if (useDiscountFare) sp.save.x = Math.min(sp.save.x, 0.35);

    sp.extra.t = useDiscountFare ? 1 : 0;
    if (useDiscountFare) {
      sp.extraCk.x = 0.28;
      sp.extraCk.t = 1;
    } else {
      sp.extraCk.t = 0;
    }

    // Staggered digit drum targets
    const timers = digits.map((d, i) =>
      window.setTimeout(() => {
        sp.digits[i].t = d;
      }, i * 40)
    );

    // Subtle upward roll entrance on billing/spec subline
    sp.subY.x = 12;
    sp.subY.v = 0;
    sp.subY.t = 0;
    sp.subOp.x = 0.15;
    sp.subOp.v = 0;
    sp.subOp.t = 1;

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [useDiscountFare, modelType, expanded]);

  useEffect(() => {
    const sp = springsRef.current;
    if (dispatchStatus === 'searching') {
      sp.ctaPop.x = 0.94;
      sp.ctaW.t = 0;
    } else if (dispatchStatus === 'dispatched' || dispatchStatus === 'arrived') {
      sp.ctaPop.x = 0.92;
      sp.ctaW.t = 1;
    } else {
      sp.ctaW.t = 1;
    }
  }, [dispatchStatus]);

  // Single lightweight animation loop synced to this card
  useEffect(() => {
    if (!expanded) return;
    let rafId = 0;
    let last = performance.now();
    const DRUM_H = 42;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const sp = springsRef.current;

      const subSteps = 4;
      const subDt = dt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        stepSpring(sp.hlL, subDt);
        stepSpring(sp.hlR, subDt);
        stepSpring(sp.save, subDt);
        stepSpring(sp.extra, subDt);
        stepSpring(sp.extraCk, subDt);
        stepSpring(sp.ctaW, subDt);
        stepSpring(sp.ctaPop, subDt);
        stepSpring(sp.subY, subDt);
        stepSpring(sp.subOp, subDt);
        sp.digits.forEach((d) => stepSpring(d, subDt));
      }

      if (hlRef.current) {
        hlRef.current.style.transform = `translateX(${sp.hlL.x.toFixed(2)}px)`;
        hlRef.current.style.width = `${Math.max(40, sp.hlR.x - sp.hlL.x).toFixed(2)}px`;
      }
      if (saveBadgeRef.current) {
        const sv = Math.max(0, sp.save.x);
        saveBadgeRef.current.style.transform = `scale(${sv.toFixed(4)})`;
        saveBadgeRef.current.style.opacity = clamp(sv * 1.4, 0, 1).toFixed(3);
      }
      if (extraRowRef.current) {
        const ex = clamp(sp.extra.x, 0, 1.08);
        extraRowRef.current.style.height = `${(28 * ex).toFixed(2)}px`;
        extraRowRef.current.style.opacity = clamp(
          sp.extra.x * 1.6 - 0.4,
          0,
          1
        ).toFixed(3);
      }
      if (extraCheckRef.current) {
        extraCheckRef.current.style.transform = `scale(${Math.max(0, sp.extraCk.x).toFixed(4)})`;
      }
      if (sublineRef.current) {
        sublineRef.current.style.transform = `translateY(${sp.subY.x.toFixed(2)}px)`;
        sublineRef.current.style.opacity = clamp(sp.subOp.x, 0, 1).toFixed(3);
      }
      sp.digits.forEach((d, idx) => {
        const el = drumStripRefs.current[idx];
        if (el) {
          el.style.transform = `translateY(${(-d.x * DRUM_H).toFixed(2)}px)`;
        }
      });
      if (ctaRef.current && cardRef.current) {
        const fullW = cardRef.current.clientWidth - 28;
        const w = 44 + (fullW - 44) * clamp(sp.ctaW.x, 0, 1.03);
        ctaRef.current.style.width = `${Math.max(44, w).toFixed(2)}px`;
        ctaRef.current.style.transform = `scale(${sp.ctaPop.x.toFixed(4)})`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [expanded]);

  const surfaceClass = isDaylight
    ? 'bg-white/95 text-[#17181a] border-slate-200 shadow-xl'
    : 'bg-[#1c1d22]/95 text-white border-white/10 shadow-2xl';
  const segBgClass = isDaylight ? 'bg-black/[0.045]' : 'bg-white/[0.05]';
  const hlBgClass = isDaylight ? 'bg-white shadow-sm' : 'bg-white/[0.14]';
  const tileBgClass = isDaylight ? 'bg-black/[0.04]' : 'bg-white/[0.05]';
  const mutedClass = isDaylight ? 'text-[#6f6e68]' : 'text-[#9a9a9a]';
  const bodyTextClass = isDaylight ? 'text-[#3c3b37]' : 'text-white/80';

  if (!expanded) {
    return (
      <div className="fixed top-18 right-4 sm:right-6 z-20">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className={`px-3.5 py-2 rounded-full border text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${surfaceClass}`}
        >
          <Info className="w-4 h-4 text-[#FEE500]" />
          <span>₩3,000 할인 · 차량 상세</span>
          <ChevronDown className="w-3.5 h-3.5 opacity-70" />
        </button>
      </div>
    );
  }

  return (
    <aside
      ref={cardRef}
      aria-label="카카오T 차량 숫자 및 상세 설명"
      className={`fixed top-18 right-4 sm:right-6 z-20 w-[min(324px,92vw)] max-h-[calc(100vh-14.5rem)] overflow-y-auto rounded-[26px] border p-3.5 transition-colors ${surfaceClass}`}
    >
      {/* 1. Stretchy Spring Segmented Switch (할인 적용가 / 기본 요금) */}
      <div
        ref={segRef}
        role="radiogroup"
        aria-label="요금 기준 선택"
        className={`relative flex p-1 rounded-full ${segBgClass}`}
      >
        <span
          ref={hlRef}
          aria-hidden="true"
          className={`absolute left-0 top-1 h-8 rounded-full pointer-events-none ${hlBgClass}`}
        />
        <button
          ref={btnDiscountRef}
          type="button"
          role="radio"
          aria-checked={useDiscountFare}
          onClick={() => setUseDiscountFare(true)}
          className={`relative z-10 flex-1 h-8 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            useDiscountFare ? '' : mutedClass
          }`}
        >
          할인 적용가
        </button>
        <button
          ref={btnBaseRef}
          type="button"
          role="radio"
          aria-checked={!useDiscountFare}
          onClick={() => setUseDiscountFare(false)}
          className={`relative z-10 flex-1 h-8 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            !useDiscountFare ? '' : mutedClass
          }`}
        >
          기본 예상가
        </button>
      </div>

      {/* 2. Plan Title + Popping Discount Pill + Collapse Toggle */}
      <div className="px-1.5 pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-[17px] font-bold tracking-tight truncate">
              카카오T {spec.name}
            </h2>
            <span
              ref={saveBadgeRef}
              className="h-6 px-2.5 rounded-full text-[11px] font-bold leading-6 whitespace-nowrap origin-right bg-[#34d17a]/15 text-[#3ce085]"
            >
              ₩3,000 할인
            </span>
          </div>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            aria-label="상세 설명 접기"
            className={`p-1 rounded-full hover:bg-white/10 cursor-pointer shrink-0 ${mutedClass}`}
          >
            <ChevronUp className="w-4 h-4" />
          </button>
        </div>

        {/* 3. Rolling Digit Drum Fare Display (Plan Switch signature) */}
        <div className="flex items-start mt-2 font-display-num font-bold tracking-[-0.03em]">
          <span className="text-lg leading-[28px] mr-1 opacity-85">₩</span>
          <span className="inline-flex items-center h-[42px] text-[38px] leading-[42px]">
            {digits.map((_, i) => (
              <span key={i} className="inline-flex items-center">
                {i === 2 && (
                  <span className="w-[0.34em] text-center leading-[42px]">
                    ,
                  </span>
                )}
                <span
                  className="inline-block h-[42px] w-[0.6em] overflow-hidden"
                  style={{
                    WebkitMaskImage:
                      'linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%)',
                    maskImage:
                      'linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%)',
                  }}
                >
                  <span
                    ref={(el) => {
                      drumStripRefs.current[i] = el;
                    }}
                    className="block will-change-transform"
                  >
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <i
                        key={n}
                        className="block h-[42px] leading-[42px] not-italic text-center"
                      >
                        {n}
                      </i>
                    ))}
                  </span>
                </span>
              </span>
            ))}
          </span>
          <span className={`self-end mb-1.5 ml-1.5 text-xs font-medium tracking-normal ${mutedClass}`}>
            / 예상
          </span>
        </div>

        {/* Rolling Sub-explanation Line */}
        <div className="relative h-5 overflow-hidden mt-0.5">
          <div
            ref={sublineRef}
            className={`text-xs leading-5 whitespace-nowrap ${mutedClass}`}
          >
            {useDiscountFare
              ? `첫 탑승 쿠폰 적용 · ${spec.etaText} · ${spec.capacity}`
              : `강남→판교 기준 요금 · ${spec.etaText} · ${spec.capacity}`}
          </div>
        </div>

        {/* 4. Key Numeric Metrics Strip */}
        <div className="grid grid-cols-3 gap-1.5 mt-3">
          <div className={`rounded-[12px] px-2.5 py-2 ${tileBgClass}`}>
            <div className={`text-[10px] font-medium ${mutedClass}`}>평균 배차</div>
            <div className="text-sm font-display-num font-bold text-[#FEE500] mt-0.5">
              12초
            </div>
          </div>
          <div className={`rounded-[12px] px-2.5 py-2 ${tileBgClass}`}>
            <div className={`text-[10px] font-medium ${mutedClass}`}>성공률</div>
            <div className="text-sm font-display-num font-bold text-[#3ce085] mt-0.5">
              98.4%
            </div>
          </div>
          <div className={`rounded-[12px] px-2.5 py-2 ${tileBgClass}`}>
            <div className={`text-[10px] font-medium ${mutedClass}`}>전장</div>
            <div className="text-sm font-display-num font-bold mt-0.5">
              {spec.dimensions.length.replace(' mm', '')}
              <span className={`text-[10px] font-medium ml-0.5 ${mutedClass}`}>mm</span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Circular Checkmark Feature List (with spring-expanding extra row) */}
      <ul className="mt-3 mb-2.5 px-1.5 space-y-0.5">
        {spec.servicePoints.map((pt) => (
          <li
            key={pt}
            className={`flex items-center gap-2.5 min-h-[28px] text-[12.5px] leading-snug ${bodyTextClass}`}
          >
            <span
              className={`w-5 h-5 rounded-full grid place-items-center shrink-0 ${
                isDaylight ? 'bg-black/[0.07] text-[#17181a]' : 'bg-white/[0.09] text-white'
              }`}
            >
              <Check className="w-3 h-3 stroke-[2.8]" />
            </span>
            <span>{pt}</span>
          </li>
        ))}
        <li
          ref={extraRowRef}
          className={`flex items-center gap-2.5 h-7 overflow-hidden text-[12.5px] leading-snug ${bodyTextClass}`}
        >
          <span
            ref={extraCheckRef}
            className="w-5 h-5 rounded-full grid place-items-center shrink-0 bg-[#34d17a] text-[#04140a]"
          >
            <Check className="w-3 h-3 stroke-[2.8]" />
          </span>
          <span className="font-semibold text-[#3ce085]">
            첫 탑승 ₩3,000 웰컴 할인 즉시 적용
          </span>
        </li>
      </ul>

      {/* 6. Interactive 3D Part Breakdown Chips */}
      <div className={`rounded-[16px] p-2.5 mb-3 ${tileBgClass}`}>
        <div className="flex flex-wrap gap-1">
          {HOTSPOT_ORDER.map((id) => {
            const info = HOTSPOT_INFO[id];
            const active = activePartId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectHotspot(id)}
                className={`px-2 py-1 rounded-full text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#FEE500] text-[#191919]'
                    : isDaylight
                      ? 'bg-black/[0.05] text-[#5c5b56] hover:text-black'
                      : 'bg-white/[0.07] text-[#b4b4b4] hover:text-white'
                }`}
              >
                {info.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="mt-2 pt-2 border-t border-current/10">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold truncate">
              {activeHotspot.title}
            </span>
            <button
              type="button"
              onClick={() => onFocusCamera(activeHotspot.cameraPreset)}
              className={`text-[10px] font-semibold flex items-center gap-1 px-2 py-0.5 rounded-full cursor-pointer shrink-0 ${
                isDaylight
                  ? 'bg-black/[0.06] hover:bg-black/[0.12] text-[#17181a]'
                  : 'bg-white/[0.1] hover:bg-white/[0.18] text-white'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>보기</span>
            </button>
          </div>
          <p className={`text-[11px] leading-relaxed mt-1 ${mutedClass}`}>
            {activeHotspot.summary}
          </p>
          <div className="flex items-center justify-between mt-1.5 text-[11px]">
            <span className={mutedClass}>{activeHotspot.metricLabel}</span>
            <span className="font-display-num font-bold text-[#3ce085]">
              {activeHotspot.metricValue}
            </span>
          </div>
        </div>
      </div>

      {/* 7. Morphing Spring CTA Button (Idle Pill -> Spinner Circle -> Done Green Pill) */}
      <button
        ref={ctaRef}
        type="button"
        onClick={onTriggerDispatch}
        className={`relative block mx-auto h-11 rounded-full font-bold text-sm tracking-tight overflow-hidden cursor-pointer transition-colors ${
          dispatchStatus === 'dispatched' || dispatchStatus === 'arrived'
            ? 'bg-[#34d17a] text-[#04140a]'
            : 'bg-[#FEE500] hover:bg-[#f0d800] text-[#191919]'
        }`}
      >
        <span className="absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap">
          {dispatchStatus === 'searching' ? (
            <span
              className="w-5 h-5 rounded-full border-2 border-[#191919]/25 border-t-[#191919] animate-spin"
              aria-label="배차 탐색 중"
            />
          ) : dispatchStatus === 'dispatched' || dispatchStatus === 'arrived' ? (
            <>
              <Check className="w-4 h-4 stroke-[2.8]" />
              <span>배차 완료 · {spec.etaText}</span>
            </>
          ) : (
            <span>카카오T {spec.name} 호출하기</span>
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={onOpenFullSpecs}
        className={`w-full mt-2 text-center text-[11px] font-medium hover:underline cursor-pointer ${mutedClass}`}
      >
        전체 제원 · 월간 혜택 · 이용후기 보기
      </button>
    </aside>
  );
}
