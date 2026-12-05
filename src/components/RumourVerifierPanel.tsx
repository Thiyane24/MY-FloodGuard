import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Phone,
  Send,
  ShieldCheck,
  Siren,
  X,
} from 'lucide-react';
import type { UiStrings } from '../shared/glossary';
import { QA_QUICK_CHIPS, RUMOUR_SAMPLES } from '../shared/triage';
import type {
  DataMode,
  LanguageCode,
  ReplayStageKey,
  RumourVerdict,
  RumourVerificationResult,
  SafetyQaResponse,
} from '../shared/types';

import type { DemoSpotlightTarget } from '../shared/demoTimeline';

export interface RumourVerifierHandle {
  runSampleCase: (
    sampleId: 'official_match' | 'false_dam_rumour' | 'trapped_sos',
    overrideLang?: LanguageCode,
    signal?: AbortSignal
  ) => Promise<void>;
  focusPanel: () => void;
}

interface RumourVerifierPanelProps {
  mode: DataMode;
  stationId: string;
  stage: ReplayStageKey;
  lang: LanguageCode;
  spotlight?: DemoSpotlightTarget;
  ui: UiStrings;
}

const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function getVerdictStyle(verdict: RumourVerdict) {
  switch (verdict) {
    case 'Matches Official Data':
      return {
        badge: 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/30',
        border: 'border-[#15803D]/30',
        Icon: CheckCircle2,
      };
    case 'Possible Emergency — Call 999':
      return {
        badge: 'bg-[#B91C1C]/12 text-[#B91C1C] border-[#B91C1C]/35',
        border: 'border-[#B91C1C]/40',
        Icon: Siren,
      };
    case 'Not Confirmed':
    default:
      return {
        badge: 'bg-[#B45309]/10 text-[#B45309] border-[#B45309]/30',
        border: 'border-[#B45309]/30',
        Icon: AlertTriangle,
      };
  }
}

export const RumourVerifierPanel = forwardRef<
  RumourVerifierHandle,
  RumourVerifierPanelProps
>(function RumourVerifierPanel({ mode, stationId, stage, lang, spotlight = null, ui }, ref) {
  const [activeTab, setActiveTab] = useState<'rumour' | 'qa'>('rumour');

  // Rumour verifier state
  const [messageText, setMessageText] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [rumourError, setRumourError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<RumourVerificationResult | null>(null);

  // Safety Q&A state
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [qaResult, setQaResult] = useState<SafetyQaResponse | null>(null);

  const panelRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const clearImage = useCallback(() => {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [imagePreview]);

  const attachFile = useCallback(
    (file: File | null) => {
      setRumourError(null);
      if (!file) return;
      if (!ALLOWED_MIMES.has(file.type)) {
        setRumourError('Unsupported image format. Please use PNG, JPG, or WEBP.');
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setRumourError('Image exceeds the 5MB upload limit.');
        return;
      }
      if (imagePreview && imagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview);
      }
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    },
    [imagePreview]
  );

  const submitVerify = useCallback(
    async (
      textOverride?: string,
      langOverride?: LanguageCode,
      skipImage = false,
      signal?: AbortSignal
    ) => {
      const textToSend = (textOverride ?? messageText).trim();
      const fileToSend = skipImage ? null : imageFile;
      const langToSend = langOverride ?? lang;

      if (!textToSend && !fileToSend) {
        setRumourError('Please paste a message or upload a screenshot image to verify.');
        return;
      }

      setRumourError(null);
      setVerifying(true);

      try {
        let response: Response;
        if (fileToSend) {
          const formData = new FormData();
          formData.append('message_text', textToSend);
          formData.append('image', fileToSend);
          formData.append('station_id', stationId);
          formData.append('mode', mode);
          formData.append('stage', stage);
          formData.append('lang', langToSend);
          response = await fetch('/api/rumour/verify', {
            method: 'POST',
            body: formData,
            signal,
          });
        } else {
          response = await fetch('/api/rumour/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message_text: textToSend,
              station_id: stationId,
              mode,
              stage,
              lang: langToSend,
            }),
            signal,
          });
        }

        if (signal?.aborted) return;
        const payload = await response.json();
        if (signal?.aborted) return;

        if (!response.ok) {
          setRumourError(
            typeof payload?.error === 'string'
              ? payload.error
              : 'Unable to verify right now. Check official JPS Public Infobanjir or call 999.'
          );
          return;
        }
        setResult(payload as RumourVerificationResult);
      } catch (err) {
        if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        setRumourError(
          'Connection issue while verifying. For emergencies, call MERS 999 or APM 991 immediately.'
        );
      } finally {
        setVerifying(false);
      }
    },
    [messageText, imageFile, lang, stationId, mode, stage]
  );

  useImperativeHandle(
    ref,
    () => ({
      focusPanel: () => {
        setActiveTab('rumour');
        panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
      runSampleCase: async (sampleId, overrideLang, signal) => {
        const sample = RUMOUR_SAMPLES.find((s) => s.id === sampleId);
        if (!sample || signal?.aborted) return;
        setActiveTab('rumour');
        clearImage();
        setMessageText(sample.message);
        await submitVerify(sample.message, overrideLang ?? lang, true, signal);
      },
    }),
    [clearImage, submitVerify, lang]
  );

  const handleRumourSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitVerify();
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    attachFile(file);
  };

  const submitQuestion = async (qOverride?: string) => {
    const q = (qOverride ?? question).trim();
    if (!q) {
      setQaError('Please enter a flood safety question.');
      return;
    }
    setQaError(null);
    setAsking(true);
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, lang }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setQaError(
          typeof payload?.error === 'string'
            ? payload.error
            : 'Unable to retrieve guidance right now.'
        );
        return;
      }
      setQaResult(payload as SafetyQaResponse);
    } catch {
      setQaError('Connection issue. For emergencies, call MERS 999 or APM 991.');
    } finally {
      setAsking(false);
    }
  };

  const handleQaSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQuestion();
  };

  const verdictStyle = result ? getVerdictStyle(result.verdict) : null;
  const VerdictIcon = verdictStyle?.Icon ?? ShieldCheck;
  const quickChips = QA_QUICK_CHIPS[lang];

  return (
    <aside
      ref={panelRef}
      id="rumour-verifier-panel"
      data-demo-target="rumour-panel"
      aria-label="AI Rumour Verifier and Official Safety Q&A"
      className={`bg-white border border-[#CBD5E1] rounded-lg overflow-hidden flex flex-col transition-shadow ${
        spotlight === 'rumour-panel' ? 'ring-2 ring-slate-900/20 border-slate-900' : ''
      }`}
    >
      {/* Crisp 1px Hairline-Divided Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Verification tools"
        className="grid grid-cols-2 bg-slate-100 border-b border-[#CBD5E1] divide-x divide-[#CBD5E1]"
      >
        <button
          role="tab"
          type="button"
          id="tab-rumour"
          aria-selected={activeTab === 'rumour'}
          aria-controls="panel-rumour"
          onClick={() => setActiveTab('rumour')}
          className={`min-h-[48px] inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 text-[11px] sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'rumour'
              ? 'bg-white text-[#0F172A]'
              : 'bg-slate-100/80 text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{ui.rumourTab}</span>
        </button>
        <button
          role="tab"
          type="button"
          id="tab-qa"
          aria-selected={activeTab === 'qa'}
          aria-controls="panel-qa"
          onClick={() => setActiveTab('qa')}
          className={`min-h-[48px] inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 text-[11px] sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'qa'
              ? 'bg-white text-[#0F172A]'
              : 'bg-slate-100/80 text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
          }`}
        >
          <BookOpenCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{ui.qaTab}</span>
        </button>
      </div>

      {/* TAB 1: Multimodal Rumour & Screenshot Verifier */}
      {activeTab === 'rumour' && (
        <div
          id="panel-rumour"
          role="tabpanel"
          aria-labelledby="tab-rumour"
          className="p-5 space-y-4"
        >
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 leading-snug">
              {ui.rumourTitle}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
              {ui.rumourSubtitle}
            </p>
          </div>

          {/* 3 One-Click Sample Test Chips */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-600">{ui.sampleLabel}</p>
            <div className="flex flex-wrap gap-1.5">
              {RUMOUR_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  disabled={verifying}
                  onClick={() => {
                    clearImage();
                    setMessageText(sample.message);
                    void submitVerify(sample.message, lang, true);
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 disabled:opacity-50 text-xs font-medium text-slate-800 transition-colors cursor-pointer"
                >
                  {sample.label[lang]}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleRumourSubmit} className="space-y-3" noValidate>
            <div>
              <label htmlFor="rumour-message-input" className="sr-only">
                {ui.rumourTitle}
              </label>
              <textarea
                id="rumour-message-input"
                rows={4}
                maxLength={4000}
                value={messageText}
                onChange={(e) => {
                  setMessageText(e.target.value);
                  if (rumourError) setRumourError(null);
                }}
                placeholder={ui.rumourPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed resize-y focus:border-slate-900"
              />
            </div>

            {/* Drag-and-drop Screenshot Uploader */}
            {!imagePreview ? (
              <label
                htmlFor="rumour-screenshot-input"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`flex items-center gap-3 px-3.5 py-3 min-h-[56px] rounded-lg border border-dashed cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-slate-900 bg-slate-100'
                    : 'border-slate-300 bg-slate-50/70 hover:bg-slate-100/70'
                }`}
              >
                <ImagePlus className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">
                    {ui.uploadPrompt}
                  </p>
                  <p className="text-[11px] text-slate-500">{ui.uploadHint}</p>
                </div>
                <input
                  ref={fileInputRef}
                  id="rumour-screenshot-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => attachFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>
            ) : (
              <div className="relative rounded-lg border border-slate-200 bg-slate-50 p-2 flex items-center gap-3">
                <img
                  src={imagePreview}
                  alt="Uploaded flood screenshot preview"
                  className="w-16 h-16 object-cover rounded border border-slate-200 shrink-0 bg-white"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 truncate">
                    {imageFile?.name ?? 'screenshot'}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {imageFile ? `${(imageFile.size / 1024).toFixed(0)} KB` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearImage}
                  aria-label="Remove uploaded screenshot"
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {rumourError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {rumourError}
              </p>
            )}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={verifying}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {verifying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>{ui.verifyingButton}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{ui.verifyButton}</span>
                  </>
                )}
              </button>
              {(messageText || imagePreview || result) && (
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => {
                    setMessageText('');
                    clearImage();
                    setResult(null);
                    setRumourError(null);
                  }}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors cursor-pointer"
                >
                  {ui.clearButton}
                </button>
              )}
            </div>
          </form>

          {/* Structured Verdict Output */}
          {result && verdictStyle && (
            <div
              data-testid="rumour-verdict-result"
              data-demo-target="rumour-verdict"
              aria-live="polite"
              className={`pt-4 border-t border-[#CBD5E1] space-y-3.5 rounded-lg transition-shadow ${
                spotlight === 'rumour-verdict'
                  ? 'ring-2 ring-slate-900/20 p-3 -mx-1 bg-slate-50/50'
                  : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  data-testid="rumour-verdict-badge"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold leading-tight ${verdictStyle.badge}`}
                >
                  <VerdictIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{result.verdict}</span>
                </span>
              </div>

              {/* Prominent Emergency 999 / 991 Escalation Card for SOS */}
              {result.emergency_action_required && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 space-y-2.5"
                >
                  <p className="text-xs sm:text-sm font-bold text-[#B91C1C]">
                    {ui.call999Urgent}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href="tel:999"
                      className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#B91C1C] hover:bg-red-800 text-white text-sm font-bold tabular-nums"
                    >
                      <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Call 999</span>
                    </a>
                    <a
                      href="tel:991"
                      className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-[#B91C1C] text-sm font-semibold tabular-nums"
                    >
                      <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>APM 991</span>
                    </a>
                  </div>
                </div>
              )}

              {/* Extracted Structured Fields: Place / Time / Event */}
              <dl className="divide-y divide-slate-100 border-y border-slate-100 text-xs">
                <div className="py-2 flex items-start justify-between gap-3">
                  <dt className="text-slate-500 font-medium shrink-0">{ui.placeLabel}</dt>
                  <dd className="text-slate-900 font-medium text-right break-words min-w-0">
                    {result.extracted.place}
                  </dd>
                </div>
                <div className="py-2 flex items-start justify-between gap-3">
                  <dt className="text-slate-500 font-medium shrink-0">{ui.timeLabel}</dt>
                  <dd className="text-slate-900 font-medium text-right break-words min-w-0">
                    {result.extracted.time}
                  </dd>
                </div>
                <div className="py-2 flex items-start justify-between gap-3">
                  <dt className="text-slate-500 font-medium shrink-0">{ui.eventLabel}</dt>
                  <dd className="text-slate-900 text-right break-words min-w-0">
                    {result.extracted.event}
                  </dd>
                </div>
              </dl>

              <div className="space-y-1.5">
                <p className="text-sm text-slate-900 leading-relaxed">
                  {result.explanation}
                </p>
                {result.anti_panic_guidance && (
                  <p className="text-xs font-medium text-slate-700 leading-relaxed">
                    {result.anti_panic_guidance}
                  </p>
                )}
              </div>

              {result.notice && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
                  {result.notice}
                </p>
              )}

              {/* Source, MYT Timestamp & Limitation Note */}
              <div className="text-[11px] text-slate-500 space-y-1 pt-2 border-t border-slate-100">
                <p>
                  <span className="font-semibold text-slate-700">{ui.officialSourceLabel}:</span>{' '}
                  {result.official_source}
                </p>
                <p className="font-mono tabular-nums">
                  <span className="font-sans font-semibold text-slate-700">{ui.verifiedAtLabel}:</span>{' '}
                  {result.verified_at_myt}
                </p>
                <p className="leading-relaxed text-slate-500 pt-0.5">
                  {result.limitation_note}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Grounded Malaysian Flood Safety Q&A */}
      {activeTab === 'qa' && (
        <div
          id="panel-qa"
          role="tabpanel"
          aria-labelledby="tab-qa"
          className="p-5 space-y-4"
        >
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 leading-snug">
              {ui.qaTitle}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
              {ui.qaSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {quickChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                disabled={asking}
                onClick={() => {
                  setQuestion(chip.question);
                  void submitQuestion(chip.question);
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 text-xs font-medium text-slate-800 transition-colors cursor-pointer"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleQaSubmit} className="space-y-2.5" noValidate>
            <label htmlFor="safety-qa-input" className="sr-only">
              {ui.qaTitle}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="safety-qa-input"
                type="text"
                maxLength={1000}
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  if (qaError) setQaError(null);
                }}
                placeholder={ui.qaPlaceholder}
                className="flex-1 min-h-[48px] px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900"
              />
              <button
                type="submit"
                disabled={asking}
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
              >
                {asking ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{asking ? ui.qaAskingButton : ui.qaAskButton}</span>
              </button>
            </div>
            {qaError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {qaError}
              </p>
            )}
          </form>

          {qaResult && (
            <div
              data-testid="safety-qa-result"
              aria-live="polite"
              className="pt-4 border-t border-slate-200 space-y-3"
            >
              {qaResult.emergency_recommended && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#B91C1C]">MERS 999 / APM 991</span>
                  <a
                    href="tel:999"
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#B91C1C] text-white text-xs font-bold tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Call 999</span>
                  </a>
                </div>
              )}

              <p className="text-sm text-slate-900 leading-relaxed font-medium">
                {qaResult.answer}
              </p>

              {qaResult.key_points.length > 0 && (
                <ul className="space-y-2 text-[13px] text-slate-700 leading-relaxed border-t border-slate-100 pt-2.5">
                  {qaResult.key_points.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="font-mono text-xs text-slate-400 mt-0.5 tabular-nums"
                      >
                        {idx + 1}.
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 space-y-0.5">
                <p>
                  <span className="font-semibold text-slate-700">{ui.officialSourceLabel}:</span>{' '}
                  {qaResult.source_citation}
                </p>
                <p className="font-mono tabular-nums">{qaResult.answered_at_myt}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
});
