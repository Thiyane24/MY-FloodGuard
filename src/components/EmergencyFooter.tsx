import { Phone } from 'lucide-react';
import type { UiStrings } from '../shared/glossary';

interface EmergencyFooterProps {
  ui: UiStrings;
}

export function EmergencyFooter({ ui }: EmergencyFooterProps) {
  return (
    <footer className="mt-10 bg-white border-t border-[#CBD5E1]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1 text-xs text-slate-600">
          <p className="font-semibold text-[#0F172A]">{ui.footerAttribution}</p>
          <p>{ui.footerDisclaimer}</p>
          <p className="text-[11px] text-slate-500">
            {ui.portalsLabel}:{' '}
            <a
              href="https://publicinfobanjir.water.gov.my"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-slate-900"
            >
              JPS Public Infobanjir
            </a>
            {' · '}
            <a
              href="https://portalbencana.nadma.gov.my"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-slate-900"
            >
              NADMA Portal Bencana
            </a>
            {' · '}
            <span>TNB CareLine 15454</span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="tel:999"
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#B91C1C] hover:bg-red-800 text-white text-sm font-bold transition-colors whitespace-nowrap tabular-nums"
          >
            <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>MERS 999</span>
          </a>
          <a
            href="tel:991"
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold transition-colors whitespace-nowrap tabular-nums"
          >
            <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>APM 991</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
