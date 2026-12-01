import { Ticket } from 'lucide-react';

export type ModalViewType = 'none' | 'calculator' | 'specs' | 'coupon';

interface TopBarProps {
  zenMode: boolean;
  onToggleZenMode: () => void;
  onOpenModal: (modal: ModalViewType) => void;
}

export default function TopBar({
  zenMode,
  onToggleZenMode,
  onOpenModal,
}: TopBarProps) {
  return (
    <header className="fixed top-0 left-0 right-0 z-30 h-14 bg-[#141720]/95 border-b border-white/10 px-4 sm:px-8 flex items-center justify-between gap-8">
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onOpenModal('none');
        }}
        className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2"
      >
        <span className="inline-flex w-7 h-7 rounded-lg bg-[#FEE500] text-[#191919] items-center justify-center font-black text-sm">
          T
        </span>
        <span>
          카카오<span className="text-[#FEE500]">T</span>
        </span>
      </a>

      <nav
        aria-label="주요 메뉴"
        className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
      >
        <button
          type="button"
          onClick={() => onOpenModal('specs')}
          className="hover:text-[#FEE500] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          서비스 · 제원
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('calculator')}
          className="hover:text-[#FEE500] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          요금 · 혜택 계산기
        </button>
        <button
          type="button"
          onClick={onToggleZenMode}
          className="hover:text-[#FEE500] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {zenMode ? '컨트롤 보이기 (H)' : '화면 집중 모드 (H)'}
        </button>
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={() => onOpenModal('coupon')}
          className="bg-[#FEE500] hover:bg-[#e5ce00] text-[#191919] font-bold text-xs sm:text-sm px-4 py-2 rounded-lg transition-transform active:scale-95 whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
        >
          <Ticket className="w-4 h-4" />
          <span>3,000원 쿠폰받기</span>
        </button>
      </div>
    </header>
  );
}
