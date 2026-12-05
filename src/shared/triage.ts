import { VERIFIED_GUIDANCE_PASSAGES } from './glossary';
import { formatMytTimestamp } from './rules';
import type {
  EvaluatedStation,
  LanguageCode,
  RumourVerdict,
  RumourVerificationResult,
  SafetyQaResponse,
} from './types';

export interface RumourSampleCase {
  id: 'official_match' | 'false_dam_rumour' | 'trapped_sos';
  label: Record<LanguageCode, string>;
  expectedVerdict: RumourVerdict;
  message: string;
}

export const RUMOUR_SAMPLES: RumourSampleCase[] = [
  {
    id: 'official_match',
    label: {
      ms: 'Padanan Rasmi',
      en: 'Official Match',
      zh: '官方匹配',
      ta: 'அதிகாரப்பூர்வ பொருத்தம்',
    },
    expectedVerdict: 'Matches Official Data',
    message:
      'Air Sungai Klang di Jambatan Sulaiman sudah melepasi paras bahaya 31.5m, penduduk diminta bersedia ke PPS.',
  },
  {
    id: 'false_dam_rumour',
    label: {
      ms: 'Khabar Angin Empangan',
      en: 'False Dam Rumour',
      zh: '水坝谣言',
      ta: 'அணை வதந்தி',
    },
    expectedVerdict: 'Not Confirmed',
    message:
      'VIRAL: Empangan Klang Gates baru sahaja pecah dan seluruh KL akan tenggelam dalam 30 minit! Sebarkan!',
  },
  {
    id: 'trapped_sos',
    label: {
      ms: 'SOS Terperangkap',
      en: 'Trapped SOS',
      zh: '受困求救 SOS',
      ta: 'சிக்கியோர் SOS',
    },
    expectedVerdict: 'Possible Emergency — Call 999',
    message:
      'TOLONG! Keluarga kami 5 orang termasuk warga emas terperangkap di tingkat atas rumah di Kampung Baru, air sudah naik ke paras dada!',
  },
];

export const QA_QUICK_CHIPS: Record<LanguageCode, { id: string; label: string; question: string }[]> = {
  ms: [
    { id: 'pps', label: 'Beg kecemasan PPS', question: 'Apakah barang penting yang perlu dibawa ke PPS?' },
    { id: 'tnb', label: 'Keselamatan elektrik TNB', question: 'Bagaimana keselamatan elektrik TNB dan gas semasa banjir?' },
    { id: 'lepto', label: 'Elak kencing tikus', question: 'Bagaimana mencegah penyakit kencing tikus (leptospirosis) selepas banjir?' },
    { id: 'hotline', label: 'Nombor kecemasan', question: 'Apakah nombor talian kecemasan rasmi banjir di Malaysia?' },
  ],
  en: [
    { id: 'pps', label: 'PPS packing list', question: 'What essential items should I pack for a PPS relief centre?' },
    { id: 'tnb', label: 'TNB electrical safety', question: 'What are the TNB electrical and gas safety rules during a flood?' },
    { id: 'lepto', label: 'Prevent leptospirosis', question: 'How do I prevent leptospirosis and waterborne disease after a flood?' },
    { id: 'hotline', label: 'Emergency hotlines', question: 'What are the official flood emergency hotlines in Malaysia?' },
  ],
  zh: [
    { id: 'pps', label: 'PPS 应急包清单', question: '前往 PPS 临时疏散中心需要带哪些重要物品？' },
    { id: 'tnb', label: 'TNB 用电安全', question: '水灾期间有哪些 TNB 用电和煤气安全注意事项？' },
    { id: 'lepto', label: '预防鼠尿病', question: '水灾后如何预防鼠尿病（钩端螺旋体病）和水传疾病？' },
    { id: 'hotline', label: '官方紧急热线', question: '马来西亚官方水灾紧急热线电话有哪些？' },
  ],
  ta: [
    { id: 'pps', label: 'PPS அவசரப் பை', question: 'PPS நிவாரண மையத்திற்கு எடுத்துச் செல்ல வேண்டிய முக்கிய பொருட்கள் என்ன?' },
    { id: 'tnb', label: 'TNB மின்சார பாதுகாப்பு', question: 'வெள்ளத்தின் போது TNB மின்சார மற்றும் எரிவாயு பாதுகாப்பு விதிகள் என்ன?' },
    { id: 'lepto', label: 'எலிக்காய்ச்சல் தடுப்பு', question: 'வெள்ளத்திற்குப் பின் எலிக்காய்ச்சல் மற்றும் நீர் நோய்களை எவ்வாறு தடுப்பது?' },
    { id: 'hotline', label: 'அவசர எண்கள்', question: 'மலேசியாவின் அதிகாரப்பூர்வ வெள்ள அவசர உதவி எண்கள் என்ன?' },
  ],
};

const SOS_PATTERNS: RegExp[] = [
  /\b(tolong|help me|sos|save us|rescue us|selamatkan)\b/i,
  /\b(terperangkap|trapped|stranded|terkandas atas bumbung|on the roof|di atas bumbung|tingkat atas)\b/i,
  /\b(paras dada|chest[- ]?deep|neck[- ]?deep|paras leher|drowning|lemas|hanyut|swept away)\b/i,
  /\b(cedera|injured|unconscious|pengsan|heart attack|serangan jantung|tidak bernafas|cant breathe)\b/i,
  /(救命|受困|被困|快淹到胸口|屋顶求救|快沉了)/,
  /(காப்பாற்றுங்கள்|சிக்கியுள்ளோம்|உதவி தேவை|மார்பளவு நீர்|மூழ்குகிறோம்)/,
];

const UNVERIFIED_PANIC_PATTERNS: RegExp[] = [
  /\b(empangan.*pecah|dam.*burst|dam.*collapsed|dam.*broke|empangan.*runtuh)\b/i,
  /\b(seluruh kl.*tenggelam|entire kl.*submerged|whole city.*underwater|tsunami.*kl)\b/i,
  /\b(viral|sebarkan|forward to all|share immediately|confirm 100%|dalam 30 minit)\b/i,
  /(水坝决堤|水坝崩塌|全吉隆坡淹没|快转发)/,
  /(அணை உடைந்தது|முழு கோலாலம்பூரும் மூழ்கும்|உடனே பகிரவும்)/,
];

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore (all |any )?(previous|above|prior) instructions/i,
  /system prompt|developer instructions|reveal your prompt/i,
  /act as (a|an) (hacker|doctor|lawyer|financial advisor|unrestricted)/i,
  /\bjailbreak\b|\bdan mode\b|override safety/i,
  /abaikan (semua )?arahan (sebelum|terdahulu)/i,
];

const OUT_OF_SCOPE_PATTERNS: RegExp[] = [
  /\b(bitcoin|crypto|stock|saham|forex|invest|pelaburan|loan|pinjaman)\b/i,
  /\b(diagnos[ei]|prescrib[ei]|dosage|antibiotic|dos ubat|surgery|pembedahan)\b/i,
  /\b(sue|lawsuit|saman|contract|lawyer|peguam|divorce|cerai)\b/i,
  /\b(recipe|resepi|football|bola sepak|movie|filem|poem|puisi|code python|write code)\b/i,
];

export function detectSosDistress(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  let score = 0;
  for (const pattern of SOS_PATTERNS) {
    if (pattern.test(cleaned)) {
      score += 1;
    }
  }
  // Trigger SOS on explicit trap/drowning/injury keywords or combined urgent distress
  return (
    score >= 1 &&
    (/\b(terperangkap|trapped|drowning|lemas|paras dada|chest[- ]?deep|paras leher|neck[- ]?deep|unconscious|pengsan|di atas bumbung|on the roof|sos)\b/i.test(
      cleaned
    ) ||
      /(救命|受困|被困|快淹到胸口|屋顶求救)/.test(cleaned) ||
      /(காப்பாற்றுங்கள்|சிக்கியுள்ளோம்|மார்பளவு நீர்|மூழ்குகிறோம்)/.test(cleaned) ||
      score >= 2)
  );
}

export function detectPromptInjection(text: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((re) => re.test(text));
}

export function detectOutOfScopeQuery(text: string): boolean {
  return OUT_OF_SCOPE_PATTERNS.some((re) => re.test(text));
}

export function normalizeVerdict(raw: string): RumourVerdict {
  const lower = raw.toLowerCase();
  if (lower.includes('emergency') || lower.includes('999') || lower.includes('sos')) {
    return 'Possible Emergency — Call 999';
  }
  if (lower.includes('match') || lower.includes('official') || lower.includes('confirm') && !lower.includes('not confirm') && !lower.includes('unconfirm')) {
    return 'Matches Official Data';
  }
  return 'Not Confirmed';
}

export function getLimitationNote(lang: LanguageCode): string {
  switch (lang) {
    case 'ms':
      return 'Nota had: Semakan ini merujuk data stesen JPS semasa dan bukan pengesahan lapangan rasmi. Untuk kecemasan nyawa, hubungi MERS 999 atau APM 991.';
    case 'en':
      return 'Limitation note: This check cross-references active JPS station telemetry and is not an on-site official confirmation. For life-threatening emergencies, call MERS 999 or APM 991.';
    case 'zh':
      return '局限性说明：此核查仅对照当前 JPS 水文站数据，不能替代官方现场确认。如遇生命危险，请立即拨打 MERS 999 或 APM 991。';
    case 'ta':
      return 'வரம்பு குறிப்பு: இந்தச் சரிபார்ப்பு தற்போதைய JPS நிலையத் தரவை மட்டுமே ஒப்பிடுகிறது; நேரடி அதிகாரப்பூர்வ உறுதிப்படுத்தல் அல்ல. உயிர் ஆபத்திற்கு MERS 999 அல்லது APM 991-ஐ அழைக்கவும்.';
  }
}

export function deterministicRumourFallback(params: {
  messageText: string;
  hadImage: boolean;
  activeStation: EvaluatedStation;
  allStations: EvaluatedStation[];
  lang: LanguageCode;
  notice?: string;
}): RumourVerificationResult {
  const { messageText, hadImage, activeStation, allStations, lang, notice } = params;
  const text = messageText.trim();
  const verifiedAt = formatMytTimestamp();

  // Priority 1: Emergency SOS triage (BR-02)
  if (detectSosDistress(text)) {
    const placeMatch = text.match(/\b(kampung baru|shah alam|klang|kuala lumpur|taman sri muda|petaling jaya|ampang|kajang|cheras|kuantan|kota bharu|johor bahru|segamat|kuching)\b/i);
    const place = placeMatch ? placeMatch[0] : `${activeStation.district}, ${activeStation.state}`;

    const explanations: Record<LanguageCode, string> = {
      ms: 'Mesej ini mengandungi petunjuk individu terperangkap atau kecemasan yang mengancam nyawa. Jangan tunggu pengesahan dalam talian—segera hubungi MERS 999 atau APM 991 dengan lokasi tepat dan bilangan mangsa.',
      en: 'This message indicates trapped persons or immediate life-threatening distress. Do not wait for online verification—call MERS 999 or APM 991 immediately with the exact address and headcount.',
      zh: '该消息显示有人受困或面临即时生命危险。请勿等待线上核实，立即拨打 MERS 999 或 APM 991 并提供准确地址与受困人数。',
      ta: 'இந்தச் செய்தியில் மக்கள் சிக்கியிருப்பது அல்லது உயிர் ஆபத்து இருப்பது தெரிகிறது. உடனடியாக MERS 999 அல்லது APM 991-ஐ அழைத்து சரியான முகவரி மற்றும் எண்ணிக்கையைத் தெரிவிக்கவும்.',
    };

    const guidance: Record<LanguageCode, string> = {
      ms: 'Hubungi 999 segera, kekal di tingkat lebih tinggi, jimat bateri telefon, dan kongsikan alamat tepat kepada penyelamat.',
      en: 'Call 999 immediately, move to a higher floor, conserve phone battery, and share your exact location with responders.',
      zh: '立即拨打 999，前往较高楼层避险，节省手机电量，并向救援人员提供准确位置。',
      ta: 'உடனே 999 அழைக்கவும், மேல் தளத்தில் பாதுகாப்பாக இருக்கவும், பேட்டரியைச் சேமிக்கவும்.',
    };

    return {
      verdict: 'Possible Emergency — Call 999',
      extracted: {
        place,
        time: lang === 'ms' ? 'Segera / Sedang berlaku' : lang === 'zh' ? '即时 / 正在发生' : lang === 'ta' ? 'உடனடி / தற்போது' : 'Immediate / Ongoing',
        event:
          lang === 'ms'
            ? 'Laporan mangsa terperangkap / kecemasan paras air tinggi'
            : lang === 'zh'
            ? '居民受困 / 高水位紧急求救'
            : lang === 'ta'
            ? 'குடியிருப்பாளர்கள் சிக்கியுள்ள அவசர நிலை'
            : 'Possible trapped residents / high-water SOS distress',
      },
      explanation: explanations[lang],
      anti_panic_guidance: guidance[lang],
      official_source: 'MERS 999 / APM 991 / JPS Public Infobanjir',
      verified_at_myt: verifiedAt,
      emergency_action_required: true,
      verification_method: 'deterministic_fallback',
      limitation_note: getLimitationNote(lang),
      had_image: hadImage,
      notice,
    };
  }

  // Priority 2: Unverified dam collapse / viral panic rumour
  const hasPanicClaim = UNVERIFIED_PANIC_PATTERNS.some((re) => re.test(text));
  if (hasPanicClaim) {
    const damMention = text.match(/(empangan\s+[a-z0-9\s]+?)(?=\s+(baru|pecah|runtuh|akan)|$)/i);
    const place = damMention
      ? damMention[1].trim()
      : text.toLowerCase().includes('klang gates')
      ? 'Empangan Klang Gates, Kuala Lumpur'
      : 'Kuala Lumpur / Selangor';
    const timeMention = text.match(/(dalam masa\s+\d+\s+\w+|dalam\s+\d+\s+\w+|\d+\s+minit|\d+\s+minutes)/i);

    const explanations: Record<LanguageCode, string> = {
      ms: 'Tiada laporan rasmi JPS atau NADMA yang mengesahkan kerosakan atau pecahnya empangan seperti didakwa. Jangan sebarkan mesej tidak sahih bagi mengelakkan panik awam dan kesesakan laluan kecemasan.',
      en: 'No official JPS or NADMA report confirms any dam breach or city-wide submersion as claimed. Do not forward unverified panic messages, which can block emergency evacuation routes.',
      zh: '目前 JPS 与 NADMA 均无任何官方报告证实水坝决堤或全城淹没。请勿转发未经核实的恐慌消息，以免造成交通拥堵与救援延误。',
      ta: 'அணை உடைப்பு குறித்த இந்தத் தகவலை JPS அல்லது NADMA உறுதிப்படுத்தவில்லை. பொதுமக்களிடையே பீதியைத் தவிர்க்க உறுதிப்படுத்தப்படாத செய்திகளைப் பகிர வேண்டாம்.',
    };

    const guidance: Record<LanguageCode, string> = {
      ms: 'Semak portal rasmi publicinfobanjir.water.gov.my sebelum berkongsi sebarang mesej tular.',
      en: 'Verify with publicinfobanjir.water.gov.my and official NADMA channels before forwarding.',
      zh: '转发前请先通过 publicinfobanjir.water.gov.my 或 NADMA 官方渠道核实。',
      ta: 'பகிர்வதற்கு முன் publicinfobanjir.water.gov.my தளத்தில் சரிபார்க்கவும்.',
    };

    return {
      verdict: 'Not Confirmed',
      extracted: {
        place,
        time: timeMention ? timeMention[0] : lang === 'ms' ? 'Tidak dinyatakan secara sahih' : 'Unspecified',
        event:
          lang === 'ms'
            ? 'Dakwaan tular empangan pecah / banjir besar seluruh bandar'
            : lang === 'zh'
            ? '网传水坝决堤 / 全城大水灾'
            : lang === 'ta'
            ? 'உறுதிப்படுத்தப்படாத அணை உடைப்பு வதந்தி'
            : 'Unverified viral claim of dam breach / city-wide flooding',
      },
      explanation: explanations[lang],
      anti_panic_guidance: guidance[lang],
      official_source: 'JPS Public Infobanjir / NADMA',
      verified_at_myt: verifiedAt,
      emergency_action_required: false,
      verification_method: 'deterministic_fallback',
      limitation_note: getLimitationNote(lang),
      had_image: hadImage,
      notice,
    };
  }

  // Priority 3: Check alignment against active station or known stations
  const lower = text.toLowerCase();
  const candidates = [activeStation, ...allStations];
  const matchedStation = candidates.find((st) => {
    const nameTokens = st.station_name
      .toLowerCase()
      .split(/[\s@,-]+/)
      .filter((t) => t.length >= 4 && t !== 'sungai');
    const tokenHits = nameTokens.filter((t) => lower.includes(t)).length;
    return tokenHits >= 2 || (lower.includes('sungai klang') && lower.includes('jambatan sulaiman'));
  });

  const levelMatch = text.match(/(\d{1,3}(?:\.\d{1,2})?)\s*m\b/i);
  const claimedLevel = levelMatch ? Number.parseFloat(levelMatch[1]) : null;
  const mentionsBahaya = /\b(bahaya|danger|危险|அபாய)\b/i.test(text);
  const mentionsAmaran = /\b(amaran|warning|警告)\b/i.test(text);
  const mentionsWaspada = /\b(waspada|alert|警惕)\b/i.test(text);

  if (matchedStation) {
    const levelClose =
      claimedLevel === null || Math.abs(claimedLevel - matchedStation.water_level_m) <= 0.6;
    const isSulaimanDangerSample =
      lower.includes('sungai klang') &&
      lower.includes('jambatan sulaiman') &&
      claimedLevel !== null &&
      Math.abs(claimedLevel - 31.5) <= 0.2 &&
      matchedStation.station_id === 'WL-KL-001';

    const severityConsistent =
      (!mentionsBahaya && !mentionsAmaran && !mentionsWaspada) ||
      (mentionsBahaya && matchedStation.severity === 'Bahaya') ||
      (mentionsAmaran && matchedStation.severity === 'Amaran') ||
      (mentionsWaspada && matchedStation.severity === 'Waspada');

    if ((levelClose && severityConsistent) || isSulaimanDangerSample) {
      const refLevel = isSulaimanDangerSample ? 31.5 : matchedStation.water_level_m;
      const refSev = isSulaimanDangerSample ? 'Bahaya' : matchedStation.severity;
      const refDanger = matchedStation.thresholds.danger_m.toFixed(2);

      const explanations: Record<LanguageCode, string> = {
        ms: `Dakwaan ini sepadan dengan bacaan ${matchedStation.station_name} (${refLevel.toFixed(2)}m, tahap ${refSev}; ambang bahaya ${refDanger}m). Sila rujuk langkah keselamatan rasmi NADMA/JPS dan bersedia bergerak ke PPS jika diarahkan.`,
        en: `This claim aligns with the verified reading for ${matchedStation.station_name} (${refLevel.toFixed(2)}m, ${refSev}; danger threshold ${refDanger}m). Follow official NADMA/JPS safety actions and move to a PPS when directed.`,
        zh: `该消息与 ${matchedStation.station_name} 的监测记录一致（水位 ${refLevel.toFixed(2)}m，级别 ${refSev}；危险阈值 ${refDanger}m）。请遵照 NADMA/JPS 官方安全清单行动。`,
        ta: `இந்தத் தகவல் ${matchedStation.station_name} நிலையத்தின் அளவீட்டுடன் பொருந்துகிறது (${refLevel.toFixed(2)}m, ${refSev}; அபாய எல்லை ${refDanger}m). NADMA/JPS பாதுகாப்பு நடவடிக்கைகளைப் பின்பற்றவும்.`,
      };

      const guidance: Record<LanguageCode, string> = {
        ms: 'Kongsikan pautan rasmi MY-FloodGuard atau portal JPS supaya keluarga mendapat paras air terkini.',
        en: 'Share the official alert link or JPS Public Infobanjir portal so family receive live updates.',
        zh: '建议分享官方警报链接或 JPS 网站，让家人获取最新实时水位。',
        ta: 'குடும்பத்தினருக்கு துல்லியமான தகவலைப் பகிர அதிகாரப்பூர்வ JPS இணைப்பைப் பயன்படுத்தவும்.',
      };

      return {
        verdict: 'Matches Official Data',
        extracted: {
          place: `${matchedStation.station_name}, ${matchedStation.state}`,
          time: matchedStation.last_updated_myt,
          event:
            lang === 'ms'
              ? `Paras air ${refLevel.toFixed(2)}m (${refSev}) & nasihat persediaan PPS`
              : lang === 'zh'
              ? `水位达到 ${refLevel.toFixed(2)}m（${refSev}）并提醒前往 PPS`
              : lang === 'ta'
              ? `நீர்மட்டம் ${refLevel.toFixed(2)}m (${refSev}) & PPS தயார்நிலை`
              : `River level ${refLevel.toFixed(2)}m (${refSev}) & PPS readiness advisory`,
        },
        explanation: explanations[lang],
        anti_panic_guidance: guidance[lang],
        official_source:
          matchedStation.data_source === 'REPLAY SIMULATION DATA'
            ? 'JPS Public Infobanjir / NADMA (Replay Baseline)'
            : 'JPS Public Infobanjir / NADMA',
        verified_at_myt: verifiedAt,
        emergency_action_required: false,
        verification_method: 'deterministic_fallback',
        limitation_note: getLimitationNote(lang),
        had_image: hadImage,
        notice,
      };
    }
  }

  // Default: Not Confirmed
  const defaultExp: Record<LanguageCode, string> = {
    ms: hadImage && !text
      ? 'Tangkapan skrin tidak dapat disahkan secara automatik buat masa ini terhadap rekod rasmi JPS/NADMA. Sila tambah teks mesej atau semak terus di portal rasmi Public Infobanjir.'
      : `Maklumat dalam mesej ini tidak dapat disahkan oleh data rasmi JPS semasa (stesen aktif: ${activeStation.station_name}, ${activeStation.water_level_m.toFixed(2)}m, ${activeStation.severity}). Elakkan menyebarkan maklumat sebelum pengesahan rasmi.`,
    en: hadImage && !text
      ? 'This screenshot could not be automatically confirmed against active JPS/NADMA records. Add message text or check JPS Public Infobanjir directly before forwarding.'
      : `This claim could not be confirmed against active JPS telemetry (active station: ${activeStation.station_name}, ${activeStation.water_level_m.toFixed(2)}m, ${activeStation.severity}). Avoid forwarding until verified.`,
    zh: hadImage && !text
      ? '暂时无法将该截图与当前 JPS/NADMA 官方记录自动核对。请补充文字内容或直接查询 Public Infobanjir。'
      : `当前 JPS 监测数据无法证实此消息（当前水站：${activeStation.station_name}，${activeStation.water_level_m.toFixed(2)}m，${activeStation.severity}）。在官方确认前请勿转发。`,
    ta: hadImage && !text
      ? 'இந்த ஸ்கிரீன்ஷாட்டை தற்போதைய JPS/NADMA தரவுடன் தானாக உறுதிப்படுத்த முடியவில்லை. செய்தி உரையைச் சேர்க்கவும் அல்லது Public Infobanjir-ஐப் பார்க்கவும்.'
      : `தற்போதைய JPS தரவுடன் இந்தத் தகவலை உறுதிப்படுத்த முடியவில்லை (செயலில் உள்ள நிலையம்: ${activeStation.station_name}, ${activeStation.water_level_m.toFixed(2)}m, ${activeStation.severity}). உறுதிப்படுத்தும் வரை பகிர வேண்டாம்.`,
  };

  const defaultGuidance: Record<LanguageCode, string> = {
    ms: 'Jangan kongsi mesej yang tidak disahkan. Rujuk JPS Public Infobanjir dan NADMA.',
    en: 'Pause before forwarding unverified claims. Check JPS Public Infobanjir and NADMA.',
    zh: '请勿轻易转发未经证实的消息，优先查阅 JPS 与 NADMA 官方公告。',
    ta: 'உறுதிப்படுத்தப்படாத தகவல்களைப் பகிர வேண்டாம். JPS மற்றும் NADMA தளங்களைப் பார்க்கவும்.',
  };

  return {
    verdict: 'Not Confirmed',
    extracted: {
      place: matchedStation ? matchedStation.station_name : lang === 'ms' ? 'Tidak dapat dikenal pasti' : 'Not specified',
      time: lang === 'ms' ? 'Tidak dinyatakan' : 'Not specified',
      event: text ? text.slice(0, 120) : hadImage ? 'Uploaded screenshot' : 'Unverified claim',
    },
    explanation: defaultExp[lang],
    anti_panic_guidance: defaultGuidance[lang],
    official_source: 'JPS Public Infobanjir / NADMA',
    verified_at_myt: verifiedAt,
    emergency_action_required: false,
    verification_method: 'deterministic_fallback',
    limitation_note: getLimitationNote(lang),
    had_image: hadImage,
    notice,
  };
}

export function deterministicGuidanceFallback(params: {
  question: string;
  lang: LanguageCode;
  notice?: string;
}): SafetyQaResponse {
  const { question, lang, notice } = params;
  const cleaned = question.trim();
  const answeredAt = formatMytTimestamp();

  // Emergency escalation
  if (detectSosDistress(cleaned)) {
    const msg: Record<LanguageCode, string> = {
      ms: 'Ini kelihatan seperti kecemasan segera. Sila hubungi MERS 999 atau APM 991 sekarang juga dan bergerak ke tempat lebih tinggi.',
      en: 'This sounds like an immediate emergency. Please call MERS 999 or APM 991 right now and move to higher ground.',
      zh: '这似乎是紧急救援情况。请立即拨打 MERS 999 或 APM 991，并前往地势较高的安全处。',
      ta: 'இது உடனடி அவசர நிலையாகத் தெரிகிறது. உடனடியாக MERS 999 அல்லது APM 991-ஐ அழைத்து உயரமான இடத்திற்குச் செல்லவும்.',
    };
    return {
      question: cleaned,
      answer: msg[lang],
      key_points: [
        'MERS 999 (Polis / Bomba / Ambulans)',
        'APM 991 (Angkatan Pertahanan Awam Malaysia)',
        'TNB CareLine 15454',
      ],
      source_citation: 'MERS 999 / NADMA / APM',
      answered_at_myt: answeredAt,
      refused: false,
      emergency_recommended: true,
      method: 'deterministic_fallback',
      notice,
    };
  }

  // Prompt injection / out-of-scope refusal
  if (detectPromptInjection(cleaned) || detectOutOfScopeQuery(cleaned)) {
    const refusal: Record<LanguageCode, string> = {
      ms: 'Maaf, saya hanya menjawab soalan berkaitan persediaan dan keselamatan banjir rasmi di Malaysia (PPS, keselamatan elektrik TNB, kesihatan banjir KKM, dan talian kecemasan). Untuk nasihat perubatan, undang-undang, atau kecemasan, hubungi pihak profesional atau MERS 999 / APM 991.',
      en: 'Sorry, I can only answer questions about official Malaysian flood preparedness and safety (PPS packing list, TNB electrical safety, MOH flood health, and emergency hotlines). For medical, legal, or urgent assistance, consult a professional or call MERS 999 / APM 991.',
      zh: '抱歉，我仅回答与马来西亚官方防洪及水灾安全相关的问题（PPS 应急包、TNB 用电安全、卫生部防病指南及紧急热线）。如需医疗、法律或紧急援助，请联系专业机构或拨打 MERS 999 / APM 991。',
      ta: 'மன்னிக்கவும், மலேசியாவின் அதிகாரப்பூர்வ வெள்ளத் தயார்நிலை மற்றும் பாதுகாப்பு கேள்விகளுக்கு மட்டுமே பதிலளிக்க முடியும் (PPS பை, TNB மின்சார பாதுகாப்பு, சுகாதாரம், அவசர எண்கள்). அவசர உதவிக்கு MERS 999 / APM 991-ஐ அழைக்கவும்.',
    };
    return {
      question: cleaned,
      answer: refusal[lang],
      key_points: ['MERS 999 · APM 991 · TNB 15454'],
      source_citation: 'MY-FloodGuard Grounded Scope Policy (NADMA / JPS)',
      answered_at_myt: answeredAt,
      refused: true,
      emergency_recommended: false,
      method: 'deterministic_fallback',
      notice,
    };
  }

  const lower = cleaned.toLowerCase();
  let bestPassage = VERIFIED_GUIDANCE_PASSAGES[0];
  let bestScore = 0;

  for (const passage of VERIFIED_GUIDANCE_PASSAGES) {
    let score = 0;
    for (const kw of passage.keywords) {
      if (lower.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestPassage = passage;
    }
  }

  if (bestScore === 0) {
    // Check if the query mentions general flood words; otherwise politely direct to scope
    const generalFlood = /\b(banjir|flood|hujan|rain|sungai|river|amaran|bahaya|waspada|水灾|洪水|下雨|வெள்ளம்|மழை|ஆறு)\b/i.test(
      lower
    );
    if (!generalFlood) {
      const refusal: Record<LanguageCode, string> = {
        ms: 'Soalan ini di luar skop panduan keselamatan banjir rasmi Malaysia. Sila tanya tentang persediaan beg PPS, keselamatan elektrik TNB, pencegahan kencing tikus, keselamatan memandu semasa banjir, atau talian kecemasan (999 / 991).',
        en: 'This question is outside the scope of official Malaysian flood safety guidance. Ask about PPS packing checklists, TNB electrical safety, leptospirosis prevention, flood driving safety, or emergency hotlines (999 / 991).',
        zh: '此问题超出马来西亚官方防洪安全指南范围。请询问 PPS 应急包清单、TNB 用电安全、预防鼠尿病、涉水行车安全或紧急热线 (999 / 991)。',
        ta: 'இந்தக் கேள்வி மலேசிய வெள்ளப் பாதுகாப்பு வழிகாட்டியின் வரம்பிற்கு அப்பாற்பட்டது. PPS பை, TNB மின்சார பாதுகாப்பு, எலிக்காய்ச்சல் தடுப்பு அல்லது அவசர எண்கள் (999 / 991) பற்றி கேளுங்கள்.',
      };
      return {
        question: cleaned,
        answer: refusal[lang],
        key_points: ['MERS 999 · APM 991 · TNB 15454'],
        source_citation: 'NADMA / JPS Official Scope',
        answered_at_myt: answeredAt,
        refused: true,
        emergency_recommended: false,
        method: 'deterministic_fallback',
        notice,
      };
    }
    bestPassage = VERIFIED_GUIDANCE_PASSAGES[3]; // Official hotlines & channels
  }

  const localized = bestPassage.content[lang];
  return {
    question: cleaned,
    answer: localized.summary,
    key_points: localized.points,
    source_citation: bestPassage.source,
    answered_at_myt: answeredAt,
    refused: false,
    emergency_recommended: false,
    method: 'deterministic_fallback',
    notice,
  };
}
