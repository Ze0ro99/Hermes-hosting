import type { AppLocale } from './types';

export const STUDIO_COPY: Record<AppLocale, {
  fallbackTitle: string;
  fallbackSummary: string;
  unverifiedLocation: string;
  unverifiedProjection: string;
  modelSource: string;
  forecastFailed: string;
  analysisFailed: string;
  scenarioDisclaimer: string;
}> = {
  en: {
    fallbackTitle: 'Projected infrastructure event',
    fallbackSummary: 'Model-generated scenario; not independently verified.',
    unverifiedLocation: 'Unverified location',
    unverifiedProjection: 'Unverified model projection',
    modelSource: 'Gemini model inference — unverified',
    forecastFailed: 'The scenario forecast could not be generated.',
    analysisFailed: 'Scenario analysis failed.',
    scenarioDisclaimer: 'Scenario inputs · manual assumptions only; no live oracle or network action',
  },
  ar: {
    fallbackTitle: 'حدث بنية تحتية متوقع',
    fallbackSummary: 'سيناريو مولّد بالنموذج ولم يتم التحقق منه بصورة مستقلة.',
    unverifiedLocation: 'موقع غير متحقق منه',
    unverifiedProjection: 'توقع نموذجي غير متحقق منه',
    modelSource: 'استدلال نموذج Gemini — غير متحقق منه',
    forecastFailed: 'تعذر إنشاء توقع السيناريو.',
    analysisFailed: 'فشل تحليل السيناريو.',
    scenarioDisclaimer: 'مدخلات السيناريو · افتراضات يدوية فقط؛ لا يوجد أوراكل مباشر أو إجراء على الشبكة',
  },
  fr: {
    fallbackTitle: 'Événement d’infrastructure projeté',
    fallbackSummary: 'Scénario généré par le modèle ; non vérifié indépendamment.',
    unverifiedLocation: 'Emplacement non vérifié',
    unverifiedProjection: 'Projection du modèle non vérifiée',
    modelSource: 'Inférence du modèle Gemini — non vérifiée',
    forecastFailed: 'Impossible de générer la prévision du scénario.',
    analysisFailed: 'Échec de l’analyse du scénario.',
    scenarioDisclaimer: 'Entrées du scénario · hypothèses manuelles uniquement ; aucun oracle en direct ni action réseau',
  },
  id: {
    fallbackTitle: 'Peristiwa infrastruktur yang diproyeksikan',
    fallbackSummary: 'Skenario dibuat oleh model; belum diverifikasi secara independen.',
    unverifiedLocation: 'Lokasi belum diverifikasi',
    unverifiedProjection: 'Proyeksi model belum diverifikasi',
    modelSource: 'Inferensi model Gemini — belum diverifikasi',
    forecastFailed: 'Prakiraan skenario tidak dapat dibuat.',
    analysisFailed: 'Analisis skenario gagal.',
    scenarioDisclaimer: 'Input skenario · hanya asumsi manual; tidak ada oracle langsung atau tindakan jaringan',
  },
  vi: {
    fallbackTitle: 'Sự kiện hạ tầng dự kiến',
    fallbackSummary: 'Kịch bản do mô hình tạo ra; chưa được xác minh độc lập.',
    unverifiedLocation: 'Vị trí chưa được xác minh',
    unverifiedProjection: 'Dự đoán của mô hình chưa được xác minh',
    modelSource: 'Suy luận từ mô hình Gemini — chưa xác minh',
    forecastFailed: 'Không thể tạo dự báo kịch bản.',
    analysisFailed: 'Phân tích kịch bản thất bại.',
    scenarioDisclaimer: 'Dữ liệu kịch bản · chỉ giả định thủ công; không có oracle trực tiếp hoặc thao tác mạng',
  },
};
