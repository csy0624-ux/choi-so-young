import { useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Layers,
  MapPin,
  ShieldCheck,
  Star,
  Ticket,
  X,
} from 'lucide-react';
import { TAXI_LINEUP, TaxiModelType } from '../types/taxi';
import { ModalViewType } from './TopBar';

interface KakaoInfoModalsProps {
  activeModal: ModalViewType;
  onCloseModal: () => void;
  onOpenCoupon: () => void;
  selectedModel: TaxiModelType;
  onSelectModel: (model: TaxiModelType) => void;
}

export default function KakaoInfoModals({
  activeModal,
  onCloseModal,
  onOpenCoupon,
  selectedModel,
  onSelectModel,
}: KakaoInfoModalsProps) {
  const [origin, setOrigin] = useState('강남역 2번 출구');
  const [destination, setDestination] = useState('판교역 1번 출구');
  const [monthlyRides, setMonthlyRides] = useState(5);

  const welcomeCoupon = 3000;
  const pointsEarned = monthlyRides * 1000;
  const bookingDiscount = Math.floor(monthlyRides * 500);
  const totalSavings = welcomeCoupon + pointsEarned + bookingDiscount;
  const currentSpec = TAXI_LINEUP[selectedModel];

  return (
    <>

      {/* Modal Overlay */}
      {activeModal !== 'none' && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={onCloseModal}
        >
          {/* 1. COUPON MODAL */}
          {activeModal === 'coupon' && (
            <div
              className="bg-white text-slate-900 rounded-2xl max-w-sm w-full p-6 text-center shadow-2xl relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={onCloseModal}
                aria-label="닫기"
                className="absolute right-4 top-4 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Ticket className="w-7 h-7" />
              </div>

              <h3 className="text-xl font-extrabold text-slate-900">
                웰컴 3,000원 쿠폰 지급 완료
              </h3>
              <p className="text-slate-600 text-xs mt-2 leading-relaxed">
                카카오T 앱 첫 결제 시 자동으로 3,000원이 즉시 차감 적용됩니다.
              </p>

              <div className="my-5 bg-slate-100 border border-dashed border-amber-400 p-4 rounded-xl">
                <div className="text-xs text-slate-500">발급된 쿠폰 번호</div>
                <div className="text-xl font-display-num font-black text-slate-900 tracking-wider mt-1">
                  KAKAOT-3000-WELC
                </div>
              </div>

              <button
                type="button"
                onClick={onCloseModal}
                className="w-full bg-[#FEE500] hover:bg-[#e5ce00] text-[#191919] font-extrabold text-sm py-3 rounded-xl transition-colors cursor-pointer"
              >
                3D 쇼케이스로 돌아가기
              </button>
            </div>
          )}

          {/* 2. FARE & MONTHLY BENEFIT CALCULATOR MODAL */}
          {activeModal === 'calculator' && (
            <div
              className="bg-[#181b24] text-white border border-white/15 rounded-2xl max-w-2xl w-full p-6 shadow-2xl relative max-h-[88vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    실시간 예상 요금 및 월간 혜택 계산기
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    출발지·도착지 예상 요금과 월 탑승 횟수별 적립 혜택을 확인하세요.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseModal}
                  aria-label="닫기"
                  className="text-slate-400 hover:text-white p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5">
                {/* Left: Route & Model Fare */}
                <div className="space-y-4">
                  <div className="space-y-2.5">
                    <label className="block text-xs font-semibold text-slate-300">
                      경로 설정
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-emerald-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={origin}
                        onChange={(e) => setOrigin(e.target.value)}
                        className="w-full bg-[#10131a] border border-white/15 rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#FEE500]"
                      />
                    </div>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-rose-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                        className="w-full bg-[#10131a] border border-white/15 rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#FEE500]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(['standard', 'venti', 'black'] as TaxiModelType[]).map(
                      (id) => {
                        const spec = TAXI_LINEUP[id];
                        const active = selectedModel === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onSelectModel(id)}
                            className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#252a38] border-[#FEE500]'
                                : 'bg-[#11141c] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="text-xs font-semibold text-slate-200">
                              {spec.name}
                            </div>
                            <div className="text-sm font-display-num font-extrabold text-[#FEE500] mt-1">
                              ₩{spec.baseFare.toLocaleString()}
                            </div>
                          </button>
                        );
                      }
                    )}
                  </div>

                  <div className="bg-emerald-950/50 border border-emerald-500/35 rounded-xl p-3 flex items-center justify-between text-xs">
                    <span className="text-emerald-200">
                      첫 탑승 웰컴 쿠폰 적용가
                    </span>
                    <span className="font-display-num font-black text-emerald-400 text-base">
                      ₩{currentSpec.discountedFare.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Right: Monthly Benefit Calculator */}
                <div className="bg-[#11141c] border border-white/10 rounded-xl p-4 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-300">
                        월간 탑승 횟수
                      </span>
                      <span className="text-lg font-display-num font-black text-[#FEE500]">
                        {monthlyRides} 회
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={20}
                      value={monthlyRides}
                      onChange={(e) => setMonthlyRides(Number(e.target.value))}
                      className="kakao-slider w-full"
                    />
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between text-slate-300">
                      <span>첫 탑승 웰컴 쿠폰</span>
                      <span className="font-display-num font-bold text-emerald-400">
                        ₩3,000
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>심야 · 퇴근길 포인트 적립</span>
                      <span className="font-display-num font-bold text-[#FEE500]">
                        {pointsEarned.toLocaleString()} P
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>사전 예약 5% 할인</span>
                      <span className="font-display-num font-bold text-sky-400">
                        ₩{bookingDiscount.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 text-center">
                    <div className="text-[11px] text-slate-400">
                      이번 달 예상 총 혜택액
                    </div>
                    <div className="text-3xl font-display-num font-black text-[#FEE500] mt-0.5">
                      ₩{totalSavings.toLocaleString()}
                    </div>
                    <button
                      type="button"
                      onClick={onOpenCoupon}
                      className="w-full mt-3 bg-[#FEE500] hover:bg-[#e5ce00] text-[#191919] font-extrabold text-xs py-2.5 rounded-lg transition-colors cursor-pointer"
                    >
                      혜택 패키지 즉시 받기
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. SPECS, ADVANTAGES & REVIEWS MODAL */}
          {activeModal === 'specs' && (
            <div
              className="bg-[#181b24] text-white border border-white/15 rounded-2xl max-w-3xl w-full p-6 shadow-2xl relative max-h-[88vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    카카오T 3D 차량 제원 및 핵심 서비스
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {currentSpec.name} · {currentSpec.vehicleInspiration}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseModal}
                  aria-label="닫기"
                  className="text-slate-400 hover:text-white p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Current Vehicle Dimensions & Key KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
                <div className="bg-[#11141c] border border-white/10 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">전장 · 전폭</div>
                  <div className="text-sm font-display-num font-extrabold text-white mt-1">
                    {currentSpec.dimensions.length} × {currentSpec.dimensions.width}
                  </div>
                </div>
                <div className="bg-[#11141c] border border-white/10 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">월간 사용자 (MAU)</div>
                  <div className="text-lg font-display-num font-black text-[#FEE500] mt-0.5">
                    +15% 성장
                  </div>
                </div>
                <div className="bg-[#11141c] border border-white/10 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">예약 호출 이용률</div>
                  <div className="text-lg font-display-num font-black text-[#FEE500] mt-0.5">
                    +20% 상승
                  </div>
                </div>
                <div className="bg-[#11141c] border border-white/10 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">예약 만족도</div>
                  <div className="text-lg font-display-num font-black text-emerald-400 mt-0.5">
                    4.9 / 5.0
                  </div>
                </div>
              </div>

              {/* 4 Core Advantages */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                <div className="bg-[#11141c] border border-white/10 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-[#FEE500] text-xs font-bold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>01. 승차 거부 없는 AI 스마트 배차</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    전국 평균 12초 이내, 배차 성공률 98.4%로 심야와 우천 시에도 가장 가까운 차량을 즉시 연결합니다.
                  </p>
                </div>
                <div className="bg-[#11141c] border border-white/10 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-[#FEE500] text-xs font-bold">
                    <CalendarCheck className="w-4 h-4" />
                    <span>02. 피크타임 불안 제로 100% 사전 예약</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    공항 이동과 이른 아침 일정에도 원하는 시간에 맞춰 차량이 미리 대기합니다.
                  </p>
                </div>
                <div className="bg-[#11141c] border border-white/10 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>03. 1초 안심 위치 공유</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    가족과 지인의 카카오톡으로 탑승 차량 번호와 실시간 이동 경로를 즉시 공유합니다.
                  </p>
                </div>
                <div className="bg-[#11141c] border border-white/10 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-sky-400 text-xs font-bold">
                    <Layers className="w-4 h-4" />
                    <span>04. 상황별 맞춤 라인업</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    {currentSpec.capacity} — 일반택시, 대형 벤티, 의전 블랙까지 목적에 맞게 선택하세요.
                  </p>
                </div>
              </div>

              {/* Real User Reviews */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    quote:
                      '이른 아침 비행기라 예약 호출해두니 기사님이 10분 먼저 도착해 대기해 주셨어요.',
                    author: '최OO · 20대 대학생',
                  },
                  {
                    quote:
                      '늦은 밤 귀가할 때 부모님 카톡으로 1초 안심 위치 공유를 보낼 수 있어 안심됩니다.',
                    author: '김OO · 20대 직장인',
                  },
                  {
                    quote:
                      '짐이 많아 벤티를 불렀는데 넓고 자동 결제라 내릴 때 카드 찾을 필요 없이 편했습니다.',
                    author: '박OO · 30대 패밀리',
                  },
                ].map((rev) => (
                  <div
                    key={rev.author}
                    className="bg-[#11141c] border border-white/10 rounded-xl p-3.5"
                  >
                    <div className="flex items-center gap-0.5 text-amber-400 mb-2">
                      <Star className="w-3 h-3 fill-current" />
                      <Star className="w-3 h-3 fill-current" />
                      <Star className="w-3 h-3 fill-current" />
                      <Star className="w-3 h-3 fill-current" />
                      <Star className="w-3 h-3 fill-current" />
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      "{rev.quote}"
                    </p>
                    <div className="text-[11px] font-semibold text-slate-400 mt-2">
                      {rev.author}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
