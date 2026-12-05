import { Phone, ShieldAlert } from 'lucide-react';
import type { UiStrings } from '../shared/glossary';

interface EmergencyTopBarProps {
  ui: UiStrings;
  highlighted?: boolean;
}

export function EmergencyTopBar({ ui, highlighted = false }: EmergencyTopBarProps) {
  return (
    <div
      role="region"
      data-demo-target="emergency-bar"
      aria-label="Emergency hotlines and prototype notice"
      className={`sticky top-0 z-50 w-full bg-[#0F172A] text-slate-100 border-b border-slate-700 transition-shadow ${
        highlighted ? 'ring-2 ring-inset ring-white/40' : ''
      }`}
    >
      <div className="mx-auto max-w-[1280px] px-3 sm:px-6 h-12 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <p className="text-[11px] sm:text-xs text-slate-200 truncate">
            <span className="hidden md:inline">{ui.disclaimerFull}</span>
            <span className="md:hidden">{ui.disclaimerShort}</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <a
            href="tel:999"
            aria-label="Call MERS 999 emergency line"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-md bg-[#B91C1C] hover:bg-red-800 text-white text-xs font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 tabular-nums"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>MERS 999</span>
          </a>
          <a
            href="tel:991"
            aria-label="Call APM 991 Civil Defence emergency line"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-md bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 tabular-nums"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>APM 991</span>
          </a>
        </div>
      </div>
    </div>
  );
}
