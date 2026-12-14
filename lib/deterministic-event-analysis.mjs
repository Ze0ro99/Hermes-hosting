const DETERMINISTIC_RULES_MODEL = 'deterministic-rules-v1';

const ALLOWED = {
  sector: new Set(['telecom', 'finance', 'aviation', 'energy', 'media']),
  track: new Set(['osint', 'ach', 'semiotics', 'contagion']),
  threatMechanism: new Set(['bgp_spof', 'algo_contagion', 'narrative_swarm', 'supply_choke', 'ai_amplification']),
  platformLayer: new Set(['cloud_routing', 'financial_hft', 'social_swarm', 'energy_maritime', 'discourse_media']),
  reliabilityGrade: new Set(['A1', 'B2', 'C3', 'D4']),
  polarity: new Set(['falsifies', 'neutral', 'supports']),
};

const COPY = {
  ar: {
    note: 'تعذر استخدام مزود الذكاء الاصطناعي. أُعيدت بيانات الحدث وقواعد التحقق فقط من المدخلات المتاحة؛ لم يُستدعَ أي نموذج، ولا تم إنشاء تنبؤ أو إضافة وقائع جديدة.',
    rationale: 'هذا ناتج قواعد ثابتة ينقل الحقول المسموح بها من المدخلات فقط. لا يمثل استنتاجاً من نموذج ولا احتمالاً معايراً، ولم يتم التحقق من المصدر أو الحدث بشكل مستقل.',
    uncertainty: 'لم تُجرَ مصادقة مستقلة على بيانات الحدث أو المصدر أو التوقيت؛ يلزم التحقق الخارجي قبل اتخاذ أي قرار.',
  },
  en: {
    note: 'The AI provider was unavailable. Only existing event fields and rule-based validation metadata were returned; no model was called and no new facts or forecast were created.',
    rationale: 'This is a deterministic pass-through of allow-listed input fields only. It is not model inference or a calibrated probability, and the source and event were not independently verified.',
    uncertainty: 'The event, source and timestamp were not independently authenticated; verify them externally before making decisions.',
  },
  fr: {
    note: 'Le fournisseur d’IA était indisponible. Seuls les champs d’événement existants et les métadonnées de validation déterministe ont été renvoyés ; aucun modèle ni aucune prévision n’a été généré.',
    rationale: 'Il s’agit uniquement d’un transfert déterministe de champs autorisés. Ce n’est ni une inférence de modèle ni une probabilité calibrée, et la source n’a pas été vérifiée indépendamment.',
    uncertainty: 'L’événement, la source et l’horodatage n’ont pas été authentifiés indépendamment ; vérifiez-les avant toute décision.',
  },
  id: {
    note: 'Penyedia AI tidak tersedia. Hanya kolom peristiwa yang sudah ada dan metadata validasi berbasis aturan yang dikembalikan; tidak ada model yang dipanggil dan tidak ada prediksi atau fakta baru.',
    rationale: 'Ini hanya meneruskan kolom input yang diizinkan secara deterministik. Ini bukan inferensi model atau probabilitas terkalibrasi, dan sumber belum diverifikasi secara independen.',
    uncertainty: 'Peristiwa, sumber, dan waktunya belum diautentikasi secara independen; verifikasi secara eksternal sebelum mengambil keputusan.',
  },
  vi: {
    note: 'Nhà cung cấp AI hiện không khả dụng. Hệ thống chỉ trả về các trường sự kiện hiện có và metadata xác thực theo quy tắc; không gọi mô hình và không tạo dự báo hay dữ kiện mới.',
    rationale: 'Đây chỉ là chuyển tiếp xác định các trường đầu vào được cho phép. Không phải suy luận của mô hình hay xác suất đã hiệu chuẩn; nguồn và sự kiện chưa được xác minh độc lập.',
    uncertainty: 'Sự kiện, nguồn và dấu thời gian chưa được xác thực độc lập; hãy kiểm chứng bên ngoài trước khi ra quyết định.',
  },
};

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return undefined;
  const cleaned = Array.from(value, (character) => {
    const code = character.codePointAt(0) ?? 0;
    return code <= 31 || code === 127 || character.trim() === '' ? ' ' : character;
  }).join('').trim().split(' ').filter(Boolean).join(' ').slice(0, maxLength);
  return cleaned || undefined;
}

function finite(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
    ? value
    : undefined;
}

function safeCoordinates(value) {
  const coordinates = record(value);
  if (!coordinates) return undefined;
  const lat = finite(coordinates.lat, -90, 90);
  const lng = finite(coordinates.lng, -180, 180);
  if (lat === undefined || lng === undefined) return undefined;
  return {
    lat,
    lng,
    city: cleanText(coordinates.city, 120) || '',
    regionCode: cleanText(coordinates.regionCode, 40) || '',
    asnOrHub: cleanText(coordinates.asnOrHub, 120) || '',
  };
}

function safeScenarioDelta(value) {
  const delta = record(value);
  if (!delta) return undefined;
  const adaptation = finite(delta.adaptation, 0, 100);
  const fragmentation = finite(delta.fragmentation, 0, 100);
  const fragility = finite(delta.fragility, 0, 100);
  if ([adaptation, fragmentation, fragility].some((item) => item === undefined)) return undefined;
  return { adaptation, fragmentation, fragility };
}

function safeAchevidence(value) {
  const source = record(value);
  if (!source) return undefined;
  const result = {};
  for (const key of ['human_error', 'infra_failure', 'cyber_attack', 'disinfo_cascade']) {
    const item = record(source[key]);
    if (!item || !ALLOWED.polarity.has(item.polarity)) return undefined;
    const weight = finite(item.weight, 0, 100);
    const note = cleanText(item.note, 500);
    if (weight === undefined || !note) return undefined;
    result[key] = { polarity: item.polarity, weight, note };
  }
  return result;
}

function sourceEvent(event, contextEvents) {
  const explicit = record(event);
  if (explicit) return explicit;
  const context = Array.isArray(contextEvents) ? contextEvents : [];
  for (let index = context.length - 1; index >= 0; index -= 1) {
    const candidate = record(context[index]);
    if (candidate) return candidate;
  }
  return null;
}

/**
 * Build a non-generative fallback by copying only allow-listed, bounded fields
 * from the request. It must never invent future events, sources, citations,
 * metrics, geographic positions, or model confidence.
 */
/**
 * @param {{ event?: unknown, contextEvents?: unknown, locale?: string }} options
 */
export function buildDeterministicEventAnalysisFallback({ event, contextEvents, locale = 'en' } = {}) {
  const input = sourceEvent(event, contextEvents);
  const analysis = {};
  const stringFields = {
    title: 180,
    summary: 1200,
    technicalDetails: 2400,
    sourceName: 160,
    spofNode: 240,
    redTeamCounter: 1200,
  };

  if (input) {
    for (const [field, maxLength] of Object.entries(stringFields)) {
      const value = cleanText(input[field], maxLength);
      if (value) analysis[field] = value;
    }
    for (const field of ['sector', 'track', 'threatMechanism', 'platformLayer', 'reliabilityGrade']) {
      if (typeof input[field] === 'string' && ALLOWED[field].has(input[field])) {
        analysis[field] = input[field];
      }
    }

    const coordinates = safeCoordinates(input.coordinates);
    if (coordinates) analysis.coordinates = coordinates;

    const numericFields = {
      latencySpikeMs: [0, 1_000_000],
      marketImpactBps: [-1_000_000, 1_000_000],
      disinfoVelocity: [0, 1_000_000],
    };
    for (const [field, [min, max]] of Object.entries(numericFields)) {
      const value = finite(input[field], min, max);
      if (value !== undefined) analysis[field] = value;
    }

    const scenarioDelta = safeScenarioDelta(input.scenarioDelta);
    if (scenarioDelta) analysis.scenarioDelta = scenarioDelta;
    const achEvidence = safeAchevidence(input.achEvidence);
    if (achEvidence) analysis.achEvidence = achEvidence;
  }

  const copy = COPY[locale] || COPY.en;
  const sourceName = input ? cleanText(input.sourceName, 160) : undefined;
  const timestamp = input ? cleanText(input.timestamp, 80) : undefined;

  analysis.evidenceAssessment = {
    confidenceLevel: 'low',
    confidenceRationale: copy.rationale,
    inferences: [],
    uncertainties: [copy.uncertainty],
  };

  return {
    model: DETERMINISTIC_RULES_MODEL,
    analysis,
    note: copy.note,
    source: sourceName || timestamp ? { sourceName, timestamp } : null,
  };
}

export { DETERMINISTIC_RULES_MODEL };
