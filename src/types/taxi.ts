export type TaxiModelType = 'standard' | 'venti' | 'black';

export type PaintFinishId =
  | 'pearl-white'
  | 'metallic-silver'
  | 'kakao-yellow'
  | 'kakao-blue'
  | 'obsidian-black';

export type SceneEnvironmentMode = 'studio' | 'seoul-night' | 'daylight';

export type CameraPresetId = 'hero' | 'front' | 'side' | 'rear' | 'top' | 'roof';

export type DispatchStatus = 'idle' | 'searching' | 'dispatched' | 'arrived';

export type HotspotPartId =
  | 'roof-ai'
  | 'cabin-safety'
  | 'front-grille'
  | 'wheels-chassis'
  | 'trunk-plate';

export interface TaxiLineupSpec {
  id: TaxiModelType;
  name: string;
  subtitle: string;
  overview: string;
  baseFare: number;
  discountedFare: number;
  etaText: string;
  vehicleInspiration: string;
  capacity: string;
  highlight: string;
  servicePoints: string[];
  defaultPaint: PaintFinishId;
  dimensions: {
    length: string;
    width: string;
    height: string;
  };
}

export interface PaintFinishSpec {
  id: PaintFinishId;
  label: string;
  hex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

export interface CameraPresetSpec {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface HotspotInfo {
  id: HotspotPartId;
  shortLabel: string;
  title: string;
  category: string;
  summary: string;
  metricLabel: string;
  metricValue: string;
  cameraPreset: CameraPresetId;
}

export const TAXI_LINEUP: Record<TaxiModelType, TaxiLineupSpec> = {
  standard: {
    id: 'standard',
    name: '일반택시',
    subtitle: 'Kakao T 블루 · 시그니처 리버리 세단',
    overview:
      '도심 출퇴근과 일상 이동에 가장 많이 이용되는 카카오T 대표 중형 세단 택시입니다. 승차 거부 없는 AI 즉시 배차와 자동결제를 기본 제공합니다.',
    baseFare: 16800,
    discountedFare: 13800,
    etaText: '3분 내 도착',
    vehicleInspiration: 'K5 · 쏘나타 중형 패스트백 세단',
    capacity: '최대 4인 탑승 · 캐리어 2개',
    highlight: '승차 거부 없는 전국 평균 12초 AI 즉시 배차',
    servicePoints: [
      '목적지 미표시 강제 배차로 단거리도 빠른 수락',
      '앱 등록 카드로 하차 시 터치 없이 논스톱 자동결제',
      '탑승 즉시 가족·지인에게 1초 안심 위치 공유',
    ],
    defaultPaint: 'pearl-white',
    dimensions: { length: '4,905 mm', width: '1,860 mm', height: '1,445 mm' },
  },
  venti: {
    id: 'venti',
    name: '벤티',
    subtitle: 'Kakao T Venti · 대형 프리미엄 MPV',
    overview:
      '넓은 레그룸과 높은 전고를 갖춘 대형 다목적 리무진 택시입니다. 가족·동료 단체 이동이나 대형 수하물이 많은 공항·골프 일정에 최적화되어 있습니다.',
    baseFare: 21500,
    discountedFare: 18500,
    etaText: '4분 내 도착',
    vehicleInspiration: '스타리아 · 카니발 대형 리무진 밴',
    capacity: '최대 6인 탑승 · 대형 캐리어 5개',
    highlight: '여유로운 3열 실내 공간과 공항·단체 이동 특화',
    servicePoints: [
      '전동 슬라이딩 도어 및 넉넉한 트렁크 적재 공간',
      '공항 픽업·골프장·장거리 사전 예약 호출 지원',
      '쾌적한 실내 공기질 케어 및 무료 충전 포트 제공',
    ],
    defaultPaint: 'kakao-blue',
    dimensions: { length: '5,155 mm', width: '1,995 mm', height: '1,880 mm' },
  },
  black: {
    id: 'black',
    name: '블랙',
    subtitle: 'Kakao T Black · 플래그십 모범·의전 세단',
    overview:
      '고급 대형 세단과 전문 서비스 교육을 이수한 전담 기사가 결합된 프리미엄 의전 택시입니다. 비즈니스 미팅과 VIP 손님 맞이 등 품격 있는 이동을 지원합니다.',
    baseFare: 32000,
    discountedFare: 29000,
    etaText: '5분 내 도착',
    vehicleInspiration: 'G90 · K9 롱휠베이스 의전 세단',
    capacity: '최대 4인 VIP 의전 · 정숙 주행',
    highlight: '전문 기사 서비스 및 100% 시간 지정 사전 예약',
    servicePoints: [
      '엄선된 모범 무사고 기사 배정 및 정숙·안전 운전',
      '원하는 시간·장소에 10분 전 미리 대기하는 확정 예약',
      '뒷좌석 VIP 전용 암레스트·프리미엄 인테리어 제공',
    ],
    defaultPaint: 'obsidian-black',
    dimensions: { length: '5,275 mm', width: '1,930 mm', height: '1,490 mm' },
  },
};

export const PAINT_FINISHES: Record<PaintFinishId, PaintFinishSpec> = {
  'pearl-white': {
    id: 'pearl-white',
    label: '스노우 펄 화이트',
    hex: '#F4F6F9',
    metalness: 0.25,
    roughness: 0.16,
    clearcoat: 1.0,
  },
  'metallic-silver': {
    id: 'metallic-silver',
    label: '스틸 실버',
    hex: '#CBD3DE',
    metalness: 0.78,
    roughness: 0.2,
    clearcoat: 1.0,
  },
  'kakao-yellow': {
    id: 'kakao-yellow',
    label: '카카오 옐로우',
    hex: '#FEE500',
    metalness: 0.32,
    roughness: 0.18,
    clearcoat: 1.0,
  },
  'kakao-blue': {
    id: 'kakao-blue',
    label: '미드나잇 블루',
    hex: '#192E4D',
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 1.0,
  },
  'obsidian-black': {
    id: 'obsidian-black',
    label: '옵시디언 블랙',
    hex: '#111318',
    metalness: 0.84,
    roughness: 0.12,
    clearcoat: 1.0,
  },
};

export const CAMERA_PRESETS: CameraPresetSpec[] = [
  { id: 'hero', label: '기본 3/4', position: [3.85, 1.52, 4.05], target: [0, 0.72, 0] },
  { id: 'front', label: '정면', position: [0.0, 1.15, 4.75], target: [0, 0.68, 0] },
  { id: 'side', label: '측면', position: [5.15, 1.12, 0.0], target: [0, 0.68, 0] },
  { id: 'rear', label: '후면', position: [0.0, 1.22, -4.85], target: [0, 0.68, 0] },
  { id: 'top', label: '상단', position: [0.0, 5.6, 1.4], target: [0, 0.35, 0] },
  { id: 'roof', label: '루프·실내', position: [2.05, 1.98, 1.88], target: [0, 1.15, 0.05] },
];

export const HOTSPOT_INFO: Record<HotspotPartId, HotspotInfo> = {
  'roof-ai': {
    id: 'roof-ai',
    shortLabel: '루프 빈차등',
    title: '카카오T 루프 갓등 & 빈차·예약 LED',
    category: '핵심 기술 01',
    summary:
      '차량 지붕 위 카카오T 시그니처 갓등에 빈차·배차중·예약 상태 LED와 AI 배차 비콘이 통합되어 멀리서도 즉시 식별됩니다.',
    metricLabel: '평균 배차 완료',
    metricValue: '12초 이내 · 98.4%',
    cameraPreset: 'roof',
  },
  'cabin-safety': {
    id: 'cabin-safety',
    shortLabel: '인테리어·안심',
    title: '카카오내비 캐빈 & 1초 안심 위치 공유',
    category: '안심 서비스 02',
    summary:
      '넓은 레그룸의 프리미엄 시트와 카카오내비 센터 디스플레이가 탑재되며, 탑승 즉시 가족·지인에게 실시간 위치가 공유됩니다.',
    metricLabel: '예약 이용 만족도',
    metricValue: '4.9 / 5.0',
    cameraPreset: 'hero',
  },
  'front-grille': {
    id: 'front-grille',
    shortLabel: '전면부·LED',
    title: '커브드 LED 헤드램프 & 캐스케이딩 그릴',
    category: '외관 디자인 03',
    summary:
      '차체 곡선을 따라 감싸는 프로젝션 LED 헤드램프, 주간주행등(DRL), 크롬 헥사고날 그릴과 영업용 번호판이 입체적으로 설계되었습니다.',
    metricLabel: '야간 시인성',
    metricValue: 'Full-LED 어댑티브',
    cameraPreset: 'front',
  },
  'wheels-chassis': {
    id: 'wheels-chassis',
    shortLabel: '휠·서스펜션',
    title: '10스포크 머신드 알로이 휠 & 멀티링크',
    category: '승차감 설계 04',
    summary:
      '도심 요철과 장거리 공항 이동에서도 흔들림을 억제하는 멀티링크 서스펜션과 정교한 10스포크 알로이 휠·브레이크 시스템입니다.',
    metricLabel: '결제 방식',
    metricValue: '하차 시 자동결제',
    cameraPreset: 'side',
  },
  'trunk-plate': {
    id: 'trunk-plate',
    shortLabel: '리버리·후면',
    title: '카카오T 리버리 데칼 & 호라이즌 테일램프',
    category: '브랜드 시그니처 05',
    summary:
      '측면 대각선 옐로우 스트라이프와 손 흔드는 라이언 데칼, 후면 일체형 LED 테일램프와 영업용 번호판이 조화를 이룹니다.',
    metricLabel: '첫 탑승 혜택',
    metricValue: '₩3,000 즉시 할인',
    cameraPreset: 'hero',
  },
};
