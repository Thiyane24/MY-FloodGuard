import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, X } from 'lucide-react';
import type { UiStrings } from '../shared/glossary';

interface QrCodeModalProps {
  open: boolean;
  deepLink: string;
  stationName: string;
  severityLabel: string;
  onClose: () => void;
  ui: UiStrings;
}

export function QrCodeModal({
  open,
  deepLink,
  stationName,
  severityLabel,
  onClose,
  ui,
}: QrCodeModalProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toDataURL(deepLink, {
      width: 260,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, deepLink, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(deepLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-[#CBD5E1] rounded-lg p-6 space-y-5 shadow-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="qr-modal-title"
              className="text-lg font-bold text-slate-900 leading-snug"
            >
              {ui.qrTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {ui.qrSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={ui.closeLabel}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-900 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col items-center justify-center py-4 px-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-3">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR code for ${stationName} (${severityLabel})`}
              width={220}
              height={220}
              className="w-[220px] h-[220px] rounded-md bg-white p-2 border border-slate-200"
            />
          ) : (
            <div className="w-[220px] h-[220px] rounded-md bg-slate-100 animate-pulse" />
          )}
          <div className="text-center">
            <p className="text-sm font-semibold text-slate-900">{stationName}</p>
            <p className="text-xs text-slate-600 mt-0.5">{severityLabel}</p>
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="font-mono text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 break-all select-all">
            {deepLink}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{ui.linkCopied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{ui.copyLink}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors cursor-pointer"
            >
              {ui.closeLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
